"""
Contract parsing service using OCR and Gemini LLM for data extraction.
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
class ContractExtractionSchema(BaseModel):
    vendor: Optional[str] = None
    tax_id: Optional[str] = None
    billing_frequency: Optional[str] = None  # MONTHLY, QUARTERLY, HALF_YEARLY, YEARLY, ONE_TIME, CUSTOM
    billing_interval_months: Optional[int] = None  # For CUSTOM frequency
    amount: Optional[float] = None  # Total contract amount
    subscription_payment: Optional[float] = None  # Periodic payment amount
    additional_payments: Optional[float] = None  # One-time payment for additional services
    contract_term: Optional[str] = None
    department: Optional[str] = None
    tax_rate: Optional[float] = None
    tax_treatment: Optional[str] = None
    payment_terms: Optional[str] = None
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    vendor_address: Optional[str] = None
    contract_start_date: Optional[str] = None  # YYYY-MM-DD
    contract_end_date: Optional[str] = None  # YYYY-MM-DD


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
) -> Dict[str, Any]:
    """
    LLM structured extraction via Gemini for contracts.
    
    Args:
        text: OCR extracted text from contract
        api_key: Gemini API key
    """
    
    prompt = f"""
You are an expert in contract data extraction.
Your task is to return structured JSON according to the given schema.

### STRICT SCHEMA (Pydantic)
Return a single JSON object with the following fields:
ContractSchema = {{
    "vendor": Optional[str],  # Company/vendor name
    "tax_id": Optional[str],  # Tax identification number
    "billing_frequency": Optional[str],  # One of: MONTHLY, QUARTERLY, HALF_YEARLY, YEARLY, ONE_TIME, CUSTOM
    "billing_interval_months": Optional[int],  # For CUSTOM frequency, number of months between payments
    "amount": Optional[float],  # Total contract amount
    "subscription_payment": Optional[float],  # Periodic payment amount (recurring subscription payment)
    "additional_payments": Optional[float],  # One-time payment for additional services (added to first period)
    "contract_term": Optional[str],  # Contract term description
    "department": Optional[str],  # Department name
    "tax_rate": Optional[float],  # Tax rate percentage
    "tax_treatment": Optional[str],  # Tax treatment description
    "payment_terms": Optional[str],  # Payment terms (e.g., "Net 30", "Due on receipt")
    "contact_name": Optional[str],  # Contact person name
    "contact_email": Optional[str],  # Contact email
    "vendor_address": Optional[str],  # Vendor address
    "contract_start_date": Optional[str],  # YYYY-MM-DD format
    "contract_end_date": Optional[str],  # YYYY-MM-DD format
}}

### EXTRACTION RULES
1. Extract vendor name from header or prominent text.
2. Look for tax ID in various formats (EIN, VAT, etc.).
3. Identify billing frequency from terms (monthly, quarterly, semi-annual/half-yearly, annually, one-time, custom).
4. For CUSTOM frequency, extract the billing interval in months if specified.
5. Extract total contract amount (total value, price).
6. Extract subscription_payment - this is the periodic recurring payment amount for subscription services.
7. Extract additional_payments - this is a one-time payment for additional services that should be added to the first subscription period (may be 0).
8. Parse contract term description if available.
9. Identify department if mentioned.
10. Extract tax rate and treatment information.
11. Find payment terms (Net 30, Due on receipt, etc.).
12. Extract contact information (name, email).
13. Get vendor address if present.
14. Parse start and end dates in any format and convert to YYYY-MM-DD.

### INPUT TEXT
{text}

Again: **Return ONLY JSON. No markdown fences. No comments.**
"""

    try:
        client = GeminiClient(api_key)
        response_text = client.generate(prompt)
        
        cleaned_json = clean_json_markdown(response_text)
        parsed = json.loads(cleaned_json)
        
        return parsed
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse JSON from Gemini response: {e}")
        logger.error(f"Response text: {response_text[:500]}")
        return {"error": f"Failed to parse JSON: {str(e)}"}
    except Exception as e:
        logger.error(f"Error in structured_extract: {e}", exc_info=True)
        return {"error": str(e)}


def safe_decimal(value: Any, default: Decimal = Decimal("0")) -> Decimal:
    """Safely convert value to Decimal."""
    if value is None:
        return default
    try:
        if isinstance(value, Decimal):
            return value
        if isinstance(value, float):
            return Decimal(str(value))
        if isinstance(value, str):
            # Remove currency symbols and commas
            cleaned = value.replace("$", "").replace(",", "").strip()
            return Decimal(cleaned)
        return Decimal(str(value))
    except (InvalidOperation, ValueError, TypeError):
        logger.warning(f"Could not convert {value} to Decimal, using default {default}")
        return default


class ContractOCR:
    """OCR extraction for contracts using Tesseract."""
    
    def extract_from_pdf_bytes(self, pdf_bytes: bytes) -> str:
        """Extract text from PDF bytes."""
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp_file:
            tmp_file.write(pdf_bytes)
            tmp_path = tmp_file.name
        
        try:
            images = convert_from_path(tmp_path, dpi=300)
            pages_text = []
            for img in images:
                img_array = np.array(img)
                gray = cv2.cvtColor(img_array, cv2.COLOR_RGB2GRAY)
                text = pytesseract.image_to_string(gray, lang="eng")
                pages_text.append(text)
            return "\n\n".join(pages_text)
        finally:
            import os
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
    
    def extract_from_image_bytes(self, image_bytes: bytes) -> str:
        """Extract text from image bytes."""
        img = Image.open(io.BytesIO(image_bytes))
        img_array = np.array(img)
        if len(img_array.shape) == 3:
            gray = cv2.cvtColor(img_array, cv2.COLOR_RGB2GRAY)
        else:
            gray = img_array
        text = pytesseract.image_to_string(gray, lang="eng")
        return text


class ContractParserResult(BaseModel):
    success: bool
    vendor: Optional[str] = None
    tax_id: Optional[str] = None
    billing_frequency: Optional[str] = None
    billing_interval_months: Optional[int] = None
    amount: Optional[Decimal] = None
    subscription_payment: Optional[Decimal] = None
    additional_payments: Optional[Decimal] = None
    contract_term: Optional[str] = None
    department: Optional[str] = None
    tax_rate: Optional[Decimal] = None
    tax_treatment: Optional[str] = None
    payment_terms: Optional[str] = None
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    vendor_address: Optional[str] = None
    contract_start_date: Optional[date] = None
    contract_end_date: Optional[date] = None
    error: Optional[str] = None
    ocr_text: Optional[str] = None
    raw_extraction: Optional[Dict[str, Any]] = None
    confidence: Decimal = Decimal("0.0")


def parse_date(date_str: Optional[str]) -> Optional[date]:
    """Parse date string in various formats."""
    if not date_str:
        return None
    
    # Common date formats
    formats = [
        "%Y-%m-%d",
        "%m/%d/%Y",
        "%d/%m/%Y",
        "%Y/%m/%d",
        "%B %d, %Y",
        "%d %B %Y",
        "%b %d, %Y",
        "%d %b %Y",
    ]
    
    for fmt in formats:
        try:
            return datetime.strptime(date_str, fmt).date()
        except ValueError:
            continue
    
    return None


def calculate_number_of_periods(
    billing_frequency: str,
    start_date: date,
    end_date: date,
    billing_interval_months: Optional[int] = None,
) -> int:
    """
    Calculate number of billing periods between start and end date.
    
    Args:
        billing_frequency: MONTHLY, QUARTERLY, HALF_YEARLY, YEARLY, ONE_TIME, CUSTOM
        start_date: Contract start date
        end_date: Contract end date
        billing_interval_months: For CUSTOM frequency, number of months between payments
    
    Returns:
        Number of billing periods
    """
    if billing_frequency == "ONE_TIME":
        return 1
    
    # Determine months per period
    if billing_frequency == "MONTHLY":
        months_per_period = 1
    elif billing_frequency == "QUARTERLY":
        months_per_period = 3
    elif billing_frequency == "HALF_YEARLY":
        months_per_period = 6
    elif billing_frequency == "YEARLY":
        months_per_period = 12
    elif billing_frequency == "CUSTOM":
        months_per_period = billing_interval_months or 1
    else:
        months_per_period = 1  # Default to monthly
    
    if months_per_period == 0:
        months_per_period = 1
    
    # Count periods by iterating from start_date until we exceed end_date
    periods = 0
    current_year = start_date.year
    current_month = start_date.month
    
    def safe_date(year: int, month: int, day: int) -> date:
        """Create a date, handling invalid day by using last day of month."""
        try:
            return date(year, month, day)
        except ValueError:
            # If day doesn't exist in this month (e.g., Feb 31), use last day of month
            # Get last day by trying the last possible day
            for last_day in range(28, 32):
                try:
                    return date(year, month, last_day)
                except ValueError:
                    continue
            # Fallback (should never happen)
            return date(year, month, 28)
    
    while True:
        # Check if current period start date is within contract period
        period_start = safe_date(current_year, current_month, start_date.day)
        if period_start > end_date:
            break
        
        periods += 1
        
        # Move to next period
        current_month += months_per_period
        while current_month > 12:
            current_month -= 12
            current_year += 1
    
    return max(1, periods)


def parse_contract(
    file_bytes: bytes, 
    file_type: str = "pdf",
) -> ContractParserResult:
    """
    Parse contract from file bytes and extract structured data.
    
    Args:
        file_bytes: Raw bytes of the file
        file_type: Type of file - "pdf" or "image"
    
    Returns:
        ContractParserResult with extracted data
    """
    try:
        # Step 1: OCR extraction
        ocr = ContractOCR()
        
        if file_type.lower() == "pdf":
            ocr_text = ocr.extract_from_pdf_bytes(file_bytes)
        else:
            ocr_text = ocr.extract_from_image_bytes(file_bytes)
        
        logger.info(f"OCR extracted {len(ocr_text)} characters")
        
        if not ocr_text.strip():
            return ContractParserResult(
                success=False,
                error="OCR produced no text",
                confidence=Decimal("0.0"),
            )
        
        # Step 2: LLM structured extraction
        extracted_data = structured_extract(
            ocr_text, 
            settings.GEMINI_API_KEY, 
        )
        
        if "error" in extracted_data:
            return ContractParserResult(
                success=False,
                error=extracted_data.get("error"),
                ocr_text=ocr_text,
                raw_extraction=extracted_data,
                confidence=Decimal("0.0"),
            )
        
        # Step 3: Parse extracted data
        vendor = extracted_data.get("vendor")
        tax_id = extracted_data.get("tax_id")
        billing_frequency_str = extracted_data.get("billing_frequency", "MONTHLY").upper()
        billing_interval_months = extracted_data.get("billing_interval_months")
        amount = safe_decimal(extracted_data.get("amount"))
        subscription_payment = safe_decimal(extracted_data.get("subscription_payment"))
        additional_payments = safe_decimal(extracted_data.get("additional_payments"))
        contract_term = extracted_data.get("contract_term")
        department = extracted_data.get("department")
        tax_rate = safe_decimal(extracted_data.get("tax_rate"))
        tax_treatment = extracted_data.get("tax_treatment")
        payment_terms = extracted_data.get("payment_terms")
        contact_name = extracted_data.get("contact_name")
        contact_email = extracted_data.get("contact_email")
        vendor_address = extracted_data.get("vendor_address")
        contract_start_date = parse_date(extracted_data.get("contract_start_date"))
        contract_end_date = parse_date(extracted_data.get("contract_end_date"))
        
        # Validate billing frequency
        valid_frequencies = ["MONTHLY", "QUARTERLY", "HALF_YEARLY", "YEARLY", "ONE_TIME", "CUSTOM"]
        if billing_frequency_str not in valid_frequencies:
            billing_frequency_str = "MONTHLY"
        
        # Set default dates if missing
        start_date = contract_start_date or date.today()
        end_date = contract_end_date or date.today()
        
        # Step 4: Calculate confidence based on amount validation
        # Validate: amount = (subscription_payment * number_of_periods) + additional_payments
        confidence = Decimal("0.95")  # Default high confidence
        amounts_match = True
        
        if amount > Decimal("0") and subscription_payment > Decimal("0"):
            # Calculate number of periods
            num_periods = calculate_number_of_periods(
                billing_frequency_str,
                start_date,
                end_date,
                billing_interval_months,
            )
            
            # Calculate expected amount
            expected_amount = (subscription_payment * Decimal(num_periods)) + (additional_payments or Decimal("0"))
            
            # Allow for small rounding differences (up to 1%)
            difference = abs(amount - expected_amount)
            tolerance = max(amount, expected_amount) * Decimal("0.01")  # 1% tolerance
            
            if difference > tolerance:
                amounts_match = False
                # Calculate confidence based on how much they differ
                # The bigger the difference, the lower the confidence
                diff_percent = difference / amount if amount > 0 else Decimal("1")
                confidence = max(Decimal("0.1"), Decimal("1") - diff_percent)
                logger.warning(
                    f"Amount mismatch: contract={amount}, calculated={expected_amount}, "
                    f"periods={num_periods}, subscription={subscription_payment}, "
                    f"additional={additional_payments}, difference={difference}, confidence={confidence}"
                )
        elif amount <= Decimal("0"):
            # No amount extracted - lower confidence
            confidence = Decimal("0.5")
            logger.warning("No contract amount extracted")
        elif subscription_payment <= Decimal("0") and billing_frequency_str != "ONE_TIME":
            # No subscription payment but not one-time - lower confidence
            confidence = Decimal("0.7")
            logger.warning("No subscription payment extracted but billing frequency is not ONE_TIME")
        
        return ContractParserResult(
            success=True,
            vendor=vendor or "Unknown Vendor",
            tax_id=tax_id,
            billing_frequency=billing_frequency_str,
            billing_interval_months=billing_interval_months,
            amount=amount if amount > Decimal("0") else None,
            subscription_payment=subscription_payment if subscription_payment > Decimal("0") else None,
            additional_payments=additional_payments if additional_payments > Decimal("0") else None,
            contract_term=contract_term,
            department=department,
            tax_rate=tax_rate if tax_rate > Decimal("0") else None,
            tax_treatment=tax_treatment,
            payment_terms=payment_terms,
            contact_name=contact_name,
            contact_email=contact_email,
            vendor_address=vendor_address,
            contract_start_date=start_date,
            contract_end_date=end_date,
            ocr_text=ocr_text,
            raw_extraction=extracted_data,
            confidence=confidence,
        )
    except Exception as e:
        logger.error(f"Error in parse_contract: {e}", exc_info=True)
        return ContractParserResult(
            success=False,
            error=str(e),
            confidence=Decimal("0.0"),
        )

