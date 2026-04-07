import cv2
import pytesseract
from PIL import Image
from pdf2image import convert_from_path
import numpy as np
import tempfile
import re
import json
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from llama_index.llms.ollama import Ollama
from gemini_api_client import GeminiClient

# ---------- Pydantic schema ----------
class InvoiceItem(BaseModel):
	reference: Optional[str] = None
	description: Optional[str] = None
	quantity: Optional[float] = None
	unit: Optional[str] = None
	price: Optional[float] = None
	discount: Optional[float] = None
	total: Optional[float] = None
	tax: Optional[float] = None


class InvoiceSchema(BaseModel):
	vendor: Optional[str] = None
	invoice_number: Optional[str] = None
	date: Optional[str] = None
	total_amount: Optional[float] = None
	iban: Optional[str] = None
	items: List[InvoiceItem] = Field(default_factory=list)

def clean_json_markdown(text: str) -> str:
	"""
	Очищает ```json ... ``` или ``` ... ``` и возвращает чистый JSON.
	"""
	# Убираем форматирование ```json ... ```
	text = re.sub(r"^```json\s*", "", text.strip(), flags=re.IGNORECASE)
	text = re.sub(r"^```\s*", "", text.strip())
	text = re.sub(r"\s*```$", "", text.strip())
	return text.strip()


def structured_extract(text: str, api_key: str) -> Dict[str, Any]:
	"""LLM structured extraction via Gemini"""
	prompt = f"""
You are an expert in invoice data extraction and validation.
Your task is to return structured JSON according to the given schema.

### STRICT SCHEMA (Pydantic)
Return a single JSON object with the following fields:
InvoiceSchema = {{
"vendor": Optional[str],
"invoice_number": Optional[str],
"date": Optional[str], # YYYY-MM-DD
"total_amount": Optional[float],
"iban": Optional[str], # If multiple — return the main IBAN or first one
"items": [
{{
"reference": Optional[str],
"description": Optional[str],
"quantity": Optional[float],
"unit": Optional[str],
"price": Optional[float],
"discount": Optional[float],
"total": Optional[float],
"tax": Optional[float]
}}
]
}}

### EXTRACTION RULES
1. Extract vendor, invoice_number, date, IBAN, currency and total_amount from header/footer.
2. If multiple IBANs exist, pick the first valid one.
3. Each line item must have quantity, price, discount, total, tax when possible.
4. Recalculate totals if inconsistent:
   total = round(quantity * price * (1 - discount/100), 2)
5. If quantity/price missing but total exists, infer logically.
6. Use % patterns (23%, 6%) to identify tax rate.
7. Remove extraneous or corrupted numbers (ex: “1000 UN” → quantity 1).
8. Use invoice context to fix wrong values.

### INPUT TEXT
{text}

Again: **Return ONLY JSON. No markdown fences. No comments.**
"""

	try:
		client = GeminiClient(api_key)
		response = client.generate(prompt)
		cleaned = clean_json_markdown(response)

		# Gemini уже вернёт JSON, парсим
		return json.loads(cleaned)

	except Exception as e:
		return {"error": f"Gemini extraction failed: {e}", "raw": response if 'response' in locals() else None}

class InvoiceOCR:
	def __init__(self):
		pass

	def preprocess(self, img: np.ndarray) -> np.ndarray:
		"""Улучшает изображение перед OCR"""
		gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

		# Удаление шума
		denoised = cv2.fastNlMeansDenoising(gray, h=15)

		# Лёгкое выравнивание контраста
		clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
		enhanced = clahe.apply(denoised)

		# Бинаризация Otsu
		_, binary = cv2.threshold(enhanced, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

		return binary

	def extract_text_page(self, img: np.ndarray) -> str:
		"""OCR одной страницы"""
		processed = self.preprocess(img)

		text = pytesseract.image_to_string(
			processed,
			lang="por+eng",
			config=(
				"--psm 6 "
				"-c preserve_interword_spaces=1 "
				"-c tessedit_char_blacklist=[]{}<> "
			)
		)
		return self.clean_text(text)

	def clean_text(self, text: str) -> str:
		"""Удаление мусора, лишних пробелов и пустых строк"""
		# Убираем повторяющиеся пробелы
		text = re.sub(r"[ \t]+", " ", text)

		# Убираем мусорные символы
		text = re.sub(r"[^\S\r\n]+", " ", text)

		# Удаляем строки, где нет букв/цифр
		lines = [l.strip() for l in text.split("\n")]
		lines = [l for l in lines if len(l) > 1]

		# Убираем типичные OCR-лживые артефакты
		cleaned = []
		for line in lines:
			if re.match(r"^[\W_]+$", line):  # чистые символы
				continue
			cleaned.append(line)

		return "\n".join(cleaned)

	def extract(self, pdf_path: str) -> str:
		"""Полное извлечение текста без структурирования"""
		with tempfile.TemporaryDirectory() as tmpdir:
			images = convert_from_path(pdf_path, dpi=300, output_folder=tmpdir)

			pages_text = []

			for img in images:
				img_cv = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
				page_text = self.extract_text_page(img_cv)
				pages_text.append(page_text)

			return "\n\n".join(pages_text)


# ---------- Pipeline ----------
def extract_invoice(pdf_path: str) -> Dict[str, Any]:
	print(f"📄 Processing: {pdf_path}")
	parser = InvoiceOCR()
	text = parser.extract(pdf_path)

	data = structured_extract(text, "AIzaSyDxu9EOsIFxPAjLQyIrjUAAEWs-3bUqBB8")
	return {"method": "gemini_structured_extractor", "text": text, "data": data}


if __name__ == "__main__":
	pdf_file = "/Users/aleksandrmalasenko/projects/profix/serving/injection/domains/10.101.pdf"
	result = extract_invoice(pdf_file)
	print(json.dumps(result, indent=2, ensure_ascii=False))
