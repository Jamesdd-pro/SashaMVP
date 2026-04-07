"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Edit2, Save, X, Loader2 } from "lucide-react"
import { getInvoice, updateInvoice, InvoiceResponse } from "@/lib/api"

interface InvoiceDataProps {
  invoiceId: string
  isEditing: boolean
  setIsEditing: (value: boolean) => void
}

// Функция для округления денежных значений до 2 знаков после запятой
function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100
}

// Функция для округления процентных расчетов до 3 знаков после запятой
function roundPercentage(value: number): number {
  return Math.round(value * 1000) / 1000
}

function formatCurrency(amount: number, currency: string) {
  const roundedAmount = roundCurrency(amount)
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundedAmount)
}

function formatDate(dateString: string) {
  const date = new Date(dateString)
  return date.toISOString().split("T")[0]
}

export function InvoiceData({ invoiceId, isEditing, setIsEditing }: InvoiceDataProps) {
  const [invoice, setInvoice] = useState<InvoiceResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    vendor: "",
    amount: "",
    date: "",
    vat_amount: "",
    currency: "",
  })

  const calculateTotalAmount = () => {
    const amount = parseFloat(formData.amount) || 0
    const vatAmount = parseFloat(formData.vat_amount) || 0
    return roundCurrency(amount + vatAmount)
  }

  useEffect(() => {
    async function loadInvoice() {
      try {
        setLoading(true)
        setError(null)
        const data = await getInvoice(Number(invoiceId))
        setInvoice(data)
        // Вычисляем amount без НДС: total_amount - vat_amount
        const totalAmount = data.total_amount || 0
        const vatAmount = data.vat_amount || 0
        const amountWithoutVat = roundCurrency(totalAmount - vatAmount)
        setFormData({
          vendor: data.supplier_name || "",
          amount: amountWithoutVat.toFixed(2),
          date: formatDate(data.invoice_date),
          vat_amount: data.vat_amount ? roundCurrency(data.vat_amount).toFixed(2) : "",
          currency: data.currency || "EUR",
        })
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load invoice")
      } finally {
        setLoading(false)
      }
    }

    if (invoiceId) {
      loadInvoice()
    }
  }, [invoiceId])

  const handleSave = async () => {
    if (!invoice) return
    
    try {
      setSaving(true)
      setError(null)
      
      const amount = parseFloat(formData.amount) || 0
      const vatAmount = parseFloat(formData.vat_amount) || 0
      const totalAmount = roundCurrency(amount + vatAmount)
      const roundedVatAmount = formData.vat_amount ? roundCurrency(vatAmount) : null
      
      await updateInvoice(Number(invoiceId), {
        supplier_name: formData.vendor,
        invoice_date: formData.date,
        total_amount: totalAmount,
        vat_amount: roundedVatAmount,
        currency: formData.currency || invoice.currency,
      })
      
      // Перезагружаем invoice для получения обновленных данных
      const updatedInvoice = await getInvoice(Number(invoiceId))
      setInvoice(updatedInvoice)
      setIsEditing(false)
      
      // Отправляем событие для обновления истории
      window.dispatchEvent(new CustomEvent("invoiceHistoryUpdated", { detail: { invoiceId: Number(invoiceId) } }))
    } catch (err) {
      console.error("Error updating invoice:", err)
      setError(err instanceof Error ? err.message : "Ошибка при сохранении invoice")
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    if (invoice) {
      // Вычисляем amount без НДС: total_amount - vat_amount
      const totalAmount = invoice.total_amount || 0
      const vatAmount = invoice.vat_amount || 0
      const amountWithoutVat = roundCurrency(totalAmount - vatAmount)
      setFormData({
        vendor: invoice.supplier_name || "",
        amount: amountWithoutVat.toFixed(2),
        date: formatDate(invoice.invoice_date),
          vat_amount: invoice.vat_amount ? roundCurrency(invoice.vat_amount).toFixed(2) : "",
        currency: invoice.currency || "EUR",
      })
    }
    setIsEditing(false)
  }

  if (loading) {
    return (
      <Card className="p-4 border-border/50">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (error || !invoice) {
    return (
      <Card className="p-4 border-border/50">
        <div className="text-center py-8">
          <p className="text-destructive">{error || "Invoice not found"}</p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="p-4 border-border/50">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Extracted Data</h2>
          <p className="text-xs text-muted-foreground mt-1">OCR extracted invoice information</p>
        </div>
        {!isEditing ? (
          <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
            <Edit2 className="h-4 w-4 mr-2" />
            Edit
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleCancel}>
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Save
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="vendor">Vendor Name</Label>
            <Input
              id="vendor"
              value={formData.vendor}
              onChange={(e) => setFormData({ ...formData, vendor: e.target.value })}
              disabled={!isEditing}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">Amount</Label>
            <div className="flex items-center gap-2">
              <Input
                id="amount"
                type="number"
                step="0.01"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                disabled={!isEditing}
              />
              {isEditing ? (
                <Input
                  id="currency"
                  value={formData.currency}
                  onChange={(e) => setFormData({ ...formData, currency: e.target.value.toUpperCase() })}
                  className="w-20"
                  placeholder="EUR"
                />
              ) : (
                invoice.currency && (
                  <Badge variant="secondary" className="text-xs whitespace-nowrap">
                    {invoice.currency}
                  </Badge>
                )
              )}
            </div>
            {isEditing ? (
              <div className="space-y-2">
                <Label htmlFor="vat_amount">VAT Amount</Label>
                <Input
                  id="vat_amount"
                  type="number"
                  step="0.01"
                  value={formData.vat_amount}
                  onChange={(e) => setFormData({ ...formData, vat_amount: e.target.value })}
                />
              </div>
            ) : (
              invoice.vat_amount && (
                <p className="text-xs text-muted-foreground">
                  VAT: {formatCurrency(invoice.vat_amount, invoice.currency)}
                </p>
              )
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">Invoice Date</Label>
            <Input
              id="date"
              type="date"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              disabled={!isEditing}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="total">Total Amount</Label>
            <Input
              id="total"
              value={isEditing 
                ? formatCurrency(calculateTotalAmount(), formData.currency || invoice.currency)
                : formatCurrency(invoice.total_amount, invoice.currency)
              }
              disabled
              className="bg-muted"
            />
            {isEditing && (
              <p className="text-xs text-muted-foreground">
                Calculated: {formData.amount || "0.00"} + {formData.vat_amount || "0.00"} = {calculateTotalAmount().toFixed(2)}
              </p>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}
