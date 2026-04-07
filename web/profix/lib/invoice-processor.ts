export interface InvoiceData {
  vendor: {
    name: string
    confidence: number
  }
  invoiceNumber: {
    value: string
    confidence: number
  }
  amount: {
    value: number
    confidence: number
  }
  invoiceDate: {
    value: string
    confidence: number
  }
  dueDate: {
    value: string
    confidence: number
  }
  lineItems: Array<{
    description: string
    quantity?: number
    unitPrice?: number
    amount: number
  }>
  classification: {
    category: string
    subcategory: string
    glCode: string
    confidence: number
    reasoning: string
  }
  recommendations: string[]
}

export function calculateOverallConfidence(data: InvoiceData): number {
  const confidences = [
    data.vendor.confidence,
    data.invoiceNumber.confidence,
    data.amount.confidence,
    data.invoiceDate.confidence,
    data.dueDate.confidence,
    data.classification.confidence,
  ]

  return Math.round(confidences.reduce((sum, conf) => sum + conf, 0) / confidences.length)
}

export function getConfidenceLevel(confidence: number): "high" | "medium" | "low" {
  if (confidence >= 85) return "high"
  if (confidence >= 70) return "medium"
  return "low"
}

export function getStatusFromConfidence(confidence: number): "verified" | "pending" | "needs-review" {
  if (confidence >= 90) return "verified"
  if (confidence >= 70) return "pending"
  return "needs-review"
}

export async function extractOCRText(imageData: string): Promise<string> {
  // This would typically use an OCR service
  // For now, returning placeholder that will be replaced by AI SDK
  return "OCR text will be extracted by AI model"
}

export const USALI_CATEGORIES = {
  rooms: {
    name: "Rooms",
    glCodePrefix: "4000",
    subcategories: ["Guest Supplies", "Linens", "Amenities", "Room Maintenance"],
  },
  "food-beverage": {
    name: "Food & Beverage",
    glCodePrefix: "5000",
    subcategories: ["Food Costs", "Beverage Costs", "Kitchen Supplies", "Restaurant Supplies"],
  },
  housekeeping: {
    name: "Housekeeping",
    glCodePrefix: "6200",
    subcategories: ["Cleaning Supplies", "Laundry", "Guest Supplies", "Equipment"],
  },
  utilities: {
    name: "Utilities",
    glCodePrefix: "7100",
    subcategories: ["Electricity", "Water", "Gas", "Internet", "Phone"],
  },
  maintenance: {
    name: "Property Maintenance",
    glCodePrefix: "7200",
    subcategories: ["Repairs", "Maintenance Supplies", "Equipment", "Landscaping"],
  },
  admin: {
    name: "Administrative",
    glCodePrefix: "8100",
    subcategories: ["Office Supplies", "Software", "Professional Services", "Insurance"],
  },
  marketing: {
    name: "Marketing",
    glCodePrefix: "8200",
    subcategories: ["Advertising", "Digital Marketing", "Promotional Materials", "Events"],
  },
}

export function determineInvoiceStatus(confidence: number): "to_verify" | "verified" | "paid" {
  if (confidence < 0.8) {
    return "to_verify"
  }
  return "verified"
}

export function validateInvoiceData(data: any): { valid: boolean; errors: string[] } {
  const errors: string[] = []

  if (!data.supplier_name || data.supplier_name.trim() === "") {
    errors.push("Supplier name is required")
  }

  if (!data.invoice_date) {
    errors.push("Invoice date is required")
  }

  if (!data.total_amount || data.total_amount <= 0) {
    errors.push("Total amount must be greater than 0")
  }

  if (!data.usali_category) {
    errors.push("USALI category is required")
  }

  if (data.classification_confidence < 0 || data.classification_confidence > 1) {
    errors.push("Classification confidence must be between 0 and 1")
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}

export function formatInvoiceForDatabase(processedData: any) {
  return {
    supplier_name: processedData.supplier_name,
    invoice_date: processedData.invoice_date,
    total_amount: processedData.total_amount,
    vat_amount: processedData.vat_amount,
    currency: processedData.currency || "EUR",
    status: processedData.status,
    usali_category: processedData.usali_category,
    classification_confidence: processedData.classification_confidence,
    ai_reasoning_summary: processedData.ai_reasoning_summary,
    uploaded_by: processedData.uploaded_by,
  }
}
