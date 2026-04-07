"""
Invoice parsing service using OCR and Gemini LLM for data extraction.
"""
import cv2
import pytesseract
from PIL import Image
from pdf2image import convert_from_path
import numpy as np
import tempfile
import re
import json
import io
from typing import List, Dict, Any, Optional
from decimal import Decimal, InvalidOperation
from datetime import date, datetime
from pydantic import BaseModel, Field
import requests

from serving.config import settings
from serving.logging_setup import get_logger

logger = get_logger()


# ---------- Pydantic schema for LLM extraction ----------
class InvoiceItemSchema(BaseModel):
    reference: Optional[str] = None
    description: Optional[str] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None
    price: Optional[float] = None
    discount: Optional[float] = None
    total: Optional[float] = None
    tax: Optional[float] = None


class InvoiceExtractionSchema(BaseModel):
    vendor: Optional[str] = None
    invoice_number: Optional[str] = None
    date: Optional[str] = None
    total_amount: Optional[float] = None
    iban: Optional[str] = None
    items: List[InvoiceItemSchema] = Field(default_factory=list)


class GeminiClient:
    """Client for Gemini API."""
    
    def __init__(self, api_key: str, model: str = "gemini-2.0-flash"):
        self.api_key = api_key
        self.model = model
        self.url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"

    def generate(self, text: str) -> str:
        payload = {
            "contents": [
                {
                    "parts": [
                        {"text": text}
                    ]
                }
            ]
        }

        headers = {
            "Content-Type": "application/json",
            "X-goog-api-key": self.api_key
        }

        r = requests.post(self.url, headers=headers, json=payload, timeout=180)
        r.raise_for_status()
        data = r.json()

        # Gemini always returns text chunks
        return data["candidates"][0]["content"]["parts"][0]["text"]


def clean_json_markdown(text: str) -> str:
    """
    Очищает ```json ... ``` или ``` ... ``` и возвращает чистый JSON.
    """
    text = re.sub(r"^```json\s*", "", text.strip(), flags=re.IGNORECASE)
    text = re.sub(r"^```\s*", "", text.strip())
    text = re.sub(r"\s*```$", "", text.strip())
    return text.strip()


def structured_extract(
    text: str, 
    api_key: str, 
    correction_history: str = "",
    usali_categories: List[Dict[str, Any]] = None,
    ai_context_prompt: str = "",
) -> Dict[str, Any]:
    """
    LLM structured extraction via Gemini.
    
    Args:
        text: OCR extracted text from invoice
        api_key: Gemini API key
        correction_history: Optional history of user corrections to learn from
        usali_categories: List of USALI categories for classification
        ai_context_prompt: Personalized AI context for the tenant (hotel)
    """
    # Build AI context section (personalized for tenant)
    ai_context_section = ""
    if ai_context_prompt and ai_context_prompt.strip():
        ai_context_section = ai_context_prompt
    
    # Build history section if available
    history_section = ""
    if correction_history and correction_history.strip():
        history_section = f"""
### LEARNING FROM USER CORRECTIONS
The following are manual corrections made by users on similar invoices.
Use this information to improve your extraction accuracy and avoid repeating mistakes:

{correction_history}

IMPORTANT: Apply lessons from these corrections to the current invoice extraction.
For example, if users consistently corrected a category assignment, use the corrected version.
"""

    # Build USALI categories section
    usali_section = ""
    usali_schema_field = ""
    usali_example = ""
    if usali_categories:
        # Группируем категории по category для более компактного представления
        categories_by_group: Dict[str, List[Dict[str, Any]]] = {}
        for cat in usali_categories:
            group = cat['category']
            if group not in categories_by_group:
                categories_by_group[group] = []
            categories_by_group[group].append(cat)
        
        # Формируем список категорий сгруппированно
        categories_lines = []
        for group, cats in categories_by_group.items():
            categories_lines.append(f"\n  [{group}]:")
            for cat in cats:
                categories_lines.append(f"    ID={cat['id']}: {cat['expense_name']}")
        categories_list = "\n".join(categories_lines)
        
        # Берём примеры ID для подсказки
        example_ids = [str(cat['id']) for cat in usali_categories[:3]]
        
        usali_section = f"""
### USALI CATEGORY MAPPING (REQUIRED!)
You MUST assign a usali_category_id to EACH line item from the categories below.
This is CRITICAL - do not leave usali_category_id empty or null if a matching category exists.

Available USALI Categories (grouped):
{categories_list}

CLASSIFICATION RULES:
1. Read the item description carefully
2. Find the BEST matching category from the list above
3. Return the exact numeric ID (e.g., {', '.join(example_ids)})
4. If truly no category matches, use null (but try hard to find a match!)
"""
        usali_schema_field = '"usali_category_id": int | null  // REQUIRED - ID from USALI categories above'
        usali_example = f'''
EXAMPLE OUTPUT for items:
"items": [
  {{
    "description": "Coffee beans",
    "quantity": 5,
    "price": 10.00,
    "total": 50.00,
    "usali_category_id": {example_ids[0] if example_ids else 1}  // <- THIS FIELD IS REQUIRED
  }}
]
'''

    prompt = f"""
You are an expert in invoice data extraction, validation, and USALI classification.
Your task is to return structured JSON according to the given schema.
{ai_context_section}{history_section}{usali_section}{usali_example}
### STRICT SCHEMA (Pydantic)
Return a single JSON object with the following fields:
InvoiceSchema = {{
"vendor": Optional[str],
"invoice_number": Optional[str],
"date": Optional[str], # YYYY-MM-DD
"total_amount": Optional[float],
"vat_amount": Optional[float], # Total VAT/IVA amount (look for "IVA", "Total IVA", "Valor IVA")
"iban": Optional[str], # If multiple — return the main IBAN or first one
"items": [
{{
"reference": Optional[str],
"description": Optional[str],
"quantity": Optional[float],
"unit": Optional[str],
"price": Optional[float],
"discount": Optional[float],  # discount percentage (e.g., 10 for 10%)
"total": Optional[float],
"tax": Optional[float],  # VAT/IVA rate as PERCENTAGE (e.g., 23 for 23% IVA, 6 for 6% IVA)
{usali_schema_field}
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
7. IMPORTANT: In Portuguese invoices, VAT is called "IVA" (Imposto sobre o Valor Acrescentado).
   Look for patterns like "IVA 23%", "Taxa IVA", "IVA incluído", "Total c/ IVA", "Valor IVA" etc.
   Extract the IVA PERCENTAGE as the "tax" field for each line item (e.g., tax=23 for "IVA 23%", tax=6 for "IVA 6%").
   The "tax" field must contain ONLY the percentage number, not the amount.
8. Remove extraneous or corrupted numbers (ex: "1000 UN" → quantity 1).
9. Use invoice context to fix wrong values.
10. For each line item, assign usali_category_id from the provided USALI categories list.

### INPUT TEXT
{text}

Again: **Return ONLY JSON. No markdown fences. No comments.**
"""

    try:
        client = GeminiClient(api_key)
        response = client.generate(prompt)
        logger.debug(f"Gemini raw response (first 500 chars): {response[:500] if response else 'empty'}")
        cleaned = clean_json_markdown(response)
        parsed = json.loads(cleaned)
        
        # Логируем items для отладки usali_category_id
        if "items" in parsed and parsed["items"]:
            for i, item in enumerate(parsed["items"][:3]):  # Первые 3 item'а
                usali_id = item.get("usali_category_id")
                desc = item.get("description", "")[:30]
                logger.info(f"Gemini item[{i}]: desc='{desc}', usali_category_id={usali_id}")
        
        return parsed

    except Exception as e:
        logger.error(f"Gemini extraction failed: {e}")
        return {"error": f"Gemini extraction failed: {e}", "raw": response if 'response' in locals() else None}


class InvoiceOCR:
    """OCR processor for invoice PDFs and images."""
    
    def __init__(self):
        pass

    def preprocess(self, img: np.ndarray) -> np.ndarray:
        """Улучшает изображение перед OCR."""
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
        """OCR одной страницы."""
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
        """Удаление мусора, лишних пробелов и пустых строк."""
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

    def extract_from_pdf_path(self, pdf_path: str) -> str:
        """Полное извлечение текста из PDF по пути к файлу."""
        with tempfile.TemporaryDirectory() as tmpdir:
            images = convert_from_path(pdf_path, dpi=300, output_folder=tmpdir)

            pages_text = []

            for img in images:
                img_cv = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
                page_text = self.extract_text_page(img_cv)
                pages_text.append(page_text)

            return "\n\n".join(pages_text)

    def extract_from_pdf_bytes(self, pdf_bytes: bytes) -> str:
        """Извлечение текста из PDF из байтов."""
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=True) as tmp_file:
            tmp_file.write(pdf_bytes)
            tmp_file.flush()
            return self.extract_from_pdf_path(tmp_file.name)

    def extract_from_image_bytes(self, image_bytes: bytes) -> str:
        """Извлечение текста из изображения из байтов."""
        # Конвертируем байты в numpy array
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if img is None:
            raise ValueError("Failed to decode image")
        
        return self.extract_text_page(img)


class InvoiceParserResult(BaseModel):
    """Result of invoice parsing."""
    success: bool = True
    vendor: Optional[str] = None
    invoice_number: Optional[str] = None
    invoice_date: Optional[date] = None
    total_amount: Optional[Decimal] = None
    vat_amount: Optional[Decimal] = None  # Total VAT/IVA amount
    items: List[Dict[str, Any]] = Field(default_factory=list)
    items_total: Optional[Decimal] = None
    totals_match: bool = True
    confidence: Decimal = Decimal("0.95")  # Default high confidence
    ocr_text: Optional[str] = None
    raw_extraction: Optional[Dict[str, Any]] = None
    error: Optional[str] = None


def safe_decimal(value: Any, default: Decimal = Decimal("0")) -> Decimal:
    """Safely convert value to Decimal."""
    if value is None:
        return default
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError):
        return default


def parse_date(date_str: Optional[str]) -> Optional[date]:
    """Parse date string in various formats."""
    if not date_str:
        return None
    
    formats = [
        "%Y-%m-%d",
        "%d/%m/%Y",
        "%d-%m-%Y",
        "%m/%d/%Y",
        "%Y/%m/%d",
    ]
    
    for fmt in formats:
        try:
            return datetime.strptime(date_str, fmt).date()
        except ValueError:
            continue
    
    return None


def parse_invoice(
    file_bytes: bytes, 
    file_type: str = "pdf",
    correction_history: str = "",
    usali_categories: List[Dict[str, Any]] = None,
    ai_context_prompt: str = "",
) -> InvoiceParserResult:
    """
    Parse invoice from file bytes and extract structured data.
    
    Args:
        file_bytes: Raw bytes of the file
        file_type: Type of file - "pdf" or "image"
        correction_history: History of user corrections for learning
        usali_categories: List of USALI categories for classification
        ai_context_prompt: Personalized AI context for the tenant
    
    Returns:
        InvoiceParserResult with extracted data
    """
    try:
        # Step 1: OCR extraction
        ocr = InvoiceOCR()
        
        if file_type.lower() == "pdf":
            ocr_text = ocr.extract_from_pdf_bytes(file_bytes)
        else:
            ocr_text = ocr.extract_from_image_bytes(file_bytes)
        
        logger.info(f"OCR extracted {len(ocr_text)} characters")
        
        if ai_context_prompt:
            logger.info(f"Using personalized AI context ({len(ai_context_prompt)} chars)")
        
        if correction_history:
            logger.info(f"Using correction history ({len(correction_history)} chars) for improved extraction")
        
        if usali_categories:
            logger.info(f"Using {len(usali_categories)} USALI categories for classification")
        
        if not ocr_text.strip():
            return InvoiceParserResult(
                success=False,
                error="OCR produced no text",
                confidence=Decimal("0.0"),
            )
        
        # Step 2: LLM structured extraction with AI context, correction history and USALI categories
        extracted_data = structured_extract(
            ocr_text, 
            settings.GEMINI_API_KEY, 
            correction_history,
            usali_categories,
            ai_context_prompt,
        )
        
        if "error" in extracted_data:
            return InvoiceParserResult(
                success=False,
                error=extracted_data.get("error"),
                ocr_text=ocr_text,
                raw_extraction=extracted_data,
                confidence=Decimal("0.0"),
            )
        
        # Step 3: Parse extracted data
        vendor = extracted_data.get("vendor")
        invoice_number = extracted_data.get("invoice_number")
        invoice_date = parse_date(extracted_data.get("date"))
        total_amount = safe_decimal(extracted_data.get("total_amount"))
        vat_amount = safe_decimal(extracted_data.get("vat_amount"))
        
        # Parse items
        items = extracted_data.get("items", [])
        parsed_items = []
        items_total = Decimal("0")
        
        for item in items:
            item_total = safe_decimal(item.get("total"))
            items_total += item_total
            
            parsed_items.append({
                "reference": item.get("reference"),
                "description": item.get("description") or "Unknown item",
                "quantity": safe_decimal(item.get("quantity"), Decimal("1")),
                "unit": item.get("unit"),
                "price": safe_decimal(item.get("price")),
                "discount": safe_decimal(item.get("discount")),
                "total": item_total,
                "tax": safe_decimal(item.get("tax")),
                "usali_category_id": item.get("usali_category_id"),  # USALI категория от Gemini
            })
        
        # Step 4: Calculate confidence based on totals matching
        # Allow for small rounding differences (up to 1%)
        totals_match = True
        confidence = Decimal("0.95")  # Default high confidence
        
        if total_amount > 0 and items_total > 0:
            difference = abs(total_amount - items_total)
            tolerance = max(total_amount, items_total) * Decimal("0.01")  # 1% tolerance
            
            if difference > tolerance:
                totals_match = False
                # Calculate confidence based on how much they differ
                # The bigger the difference, the lower the confidence
                diff_percent = difference / total_amount if total_amount > 0 else Decimal("1")
                confidence = max(Decimal("0.1"), Decimal("1") - diff_percent)
                logger.warning(
                    f"Total amount mismatch: invoice={total_amount}, items_sum={items_total}, "
                    f"difference={difference}, confidence={confidence}"
                )
        elif not parsed_items:
            # No items extracted - lower confidence
            confidence = Decimal("0.5")
            logger.warning("No items extracted from invoice")
        
        return InvoiceParserResult(
            success=True,
            vendor=vendor,
            invoice_number=invoice_number,
            invoice_date=invoice_date,
            total_amount=total_amount if total_amount > 0 else None,
            vat_amount=vat_amount if vat_amount > 0 else None,
            items=parsed_items,
            items_total=items_total if items_total > 0 else None,
            totals_match=totals_match,
            confidence=confidence,
            ocr_text=ocr_text,
            raw_extraction=extracted_data,
        )
        
    except Exception as e:
        logger.error(f"Invoice parsing failed: {e}", exc_info=True)
        return InvoiceParserResult(
            success=False,
            error=str(e),
            confidence=Decimal("0.0"),
        )

