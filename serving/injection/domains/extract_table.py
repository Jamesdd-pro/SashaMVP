import cv2
import pytesseract
from PIL import Image
from pdf2image import convert_from_path
import numpy as np
import tempfile
import re
import subprocess
import json


def extract_text_blocks(pdf_path):
	with tempfile.TemporaryDirectory() as tmpdir:
		images = convert_from_path(pdf_path, dpi=300, output_folder=tmpdir)
		all_words = []
		for img in images:
			img_cv = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
			gray = cv2.cvtColor(img_cv, cv2.COLOR_BGR2GRAY)
			gray = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]

			data = pytesseract.image_to_data(Image.fromarray(gray), lang="por+eng",
				output_type=pytesseract.Output.DICT)

			for i in range(len(data["text"])):
				word = data["text"][i].strip()
				if not word:
					continue
				all_words.append({
					"text": word,
					"x": data["left"][i],
					"y": data["top"][i],
					"w": data["width"][i],
					"h": data["height"][i],
					"y_center": data["top"][i] + data["height"][i] / 2
				})
		return all_words


def cluster_lines(words, y_threshold=10):
	lines = []
	current_line = []
	last_y = None

	# сортируем все слова по вертикали
	for w in sorted(words, key=lambda x: x["y_center"]):
		if last_y is None or abs(w["y_center"] - last_y) <= y_threshold:
			current_line.append(w)
		else:
			lines.append(current_line)
			current_line = [w]
		last_y = w["y_center"]
	if current_line:
		lines.append(current_line)

	# склеиваем тексты в пределах строки по X
	merged_lines = []
	for line in lines:
		sorted_by_x = sorted(line, key=lambda w: w["x"])
		merged_lines.append(" ".join([w["text"] for w in sorted_by_x]))

	return merged_lines

def detect_table_block(lines):
	table_lines = []
	in_block = False
	for i, line in enumerate(lines):
		nums = len(re.findall(r"\d+[.,]\d+", line))
		if nums >= 2:
			in_block = True
			table_lines.append(line)
		elif in_block:
			break
	return "\n".join(table_lines)


def parse_with_llm(text: str):
	"""Вызывает локальную LLM через Ollama для парсинга и чистит JSON."""
	prompt = f"""
Extract structured invoice data from the following text and return ONLY a valid JSON.
Format:
{{
  "vendor": "string",
  "invoice_number": "string",
  "date": "YYYY-MM-DD",
  "items": [
	{{
	  "reference": "string or number",
	  "description": "string",
	  "quantity": float,
	  "unit": "optional",
	  "price": float,
	  "discount": float,
	  "total": float,
	  "tax": float
	}}
  ]
}}
Do not include explanations, markdown, or comments — only valid JSON.
Text:
{text}
"""
	try:
		result = subprocess.run(
			["ollama", "run", "mistral:instruct", prompt],
			capture_output=True, text=True, timeout=90
		)
		raw_output = result.stdout.strip()

		# --- 1️⃣ Вырезаем JSON между ```json ... ``` или ``` ... ```
		json_match = re.search(r"```json\s*(.*?)\s*```", raw_output, re.DOTALL)
		if not json_match:
			json_match = re.search(r"```(.*?)```", raw_output, re.DOTALL)
		if json_match:
			raw_output = json_match.group(1).strip()

		# --- 2️⃣ Убираем комментарии и лишние символы
		raw_output = re.sub(r"//.*", "", raw_output)
		raw_output = raw_output.strip()

		# --- 3️⃣ Пробуем распарсить JSON
		return json.loads(raw_output)

	except Exception as e:
		return {
			"error": f"LLM parsing failed: {e}",
			"raw_output": result.stdout if 'result' in locals() else str(e)
		}

if __name__ == "__main__":
	pdf = "/Users/aleksandrmalasenko/projects/profix/serving/injection/domains/10.063.pdf"
	words = extract_text_blocks(pdf)
	lines = cluster_lines(words)
	block = detect_table_block(lines)
	print("📊 Extracted Table:\n", block)
