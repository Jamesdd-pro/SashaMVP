"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { AlertTriangle, Eye, CheckCircle, DollarSign, Loader2 } from "lucide-react"
import Link from "next/link"
import { useState, useEffect } from "react"
import { getInvoices, type InvoiceResponse } from "@/lib/api"

function getConfidenceBadge(confidence: number) {
  if (confidence < 50) {
    return { label: "Critical", variant: "destructive" as const, color: "bg-destructive" }
  } else if (confidence < 65) {
    return { label: "Low", variant: "destructive" as const, color: "bg-destructive" }
  } else if (confidence < 80) {
    return { label: "Medium", variant: "secondary" as const, color: "bg-warning" }
  }
  return { label: "High", variant: "default" as const, color: "bg-success" }
}

export function LowConfidenceTable() {
  const [processingId, setProcessingId] = useState<number | null>(null)
  const [invoices, setInvoices] = useState<InvoiceResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const loadInvoices = async () => {
      try {
        setLoading(true)
        const selectedTenantId = localStorage.getItem("selectedTenantId")
        if (!selectedTenantId) {
          setError("Не выбран tenant")
          setLoading(false)
          return
        }

        const data = await getInvoices(Number(selectedTenantId))
        // Фильтруем только invoices с низким confidence (REVIEW и confidence < 80 или null)
        const lowConfidence = data.filter(
          (inv) =>
            inv.status === "REVIEW" &&
            (inv.classification_confidence === null || Number(inv.classification_confidence) < 0.8)
        )
        setInvoices(lowConfidence)
      } catch (err) {
        console.error("Error loading invoices:", err)
        setError(err instanceof Error ? err.message : "Ошибка при загрузке invoices")
      } finally {
        setLoading(false)
      }
    }

    loadInvoices()

    // Слушаем изменения tenant
    const handleTenantChange = () => {
      loadInvoices()
    }
    
    // Слушаем обновление инвойсов (после загрузки новых файлов)
    const handleInvoicesUpdated = () => {
      loadInvoices()
    }
    
    window.addEventListener("tenantChanged", handleTenantChange)
    window.addEventListener("storage", handleTenantChange)
    window.addEventListener("invoicesUpdated", handleInvoicesUpdated)

    return () => {
      window.removeEventListener("tenantChanged", handleTenantChange)
      window.removeEventListener("storage", handleTenantChange)
      window.removeEventListener("invoicesUpdated", handleInvoicesUpdated)
    }
  }, [])

  const handleVerify = async (id: number) => {
    setProcessingId(id)
    try {
      const { updateInvoiceStatus } = await import("@/lib/api")
      await updateInvoiceStatus(id, "APPROVED")
      // Обновляем список после изменения
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (selectedTenantId) {
        const data = await getInvoices(Number(selectedTenantId))
        const lowConfidence = data.filter(
          (inv) =>
            inv.status === "REVIEW" &&
            (inv.classification_confidence === null || Number(inv.classification_confidence) < 0.8)
        )
        setInvoices(lowConfidence)
      }
      window.dispatchEvent(new CustomEvent("invoicesUpdated"))
      // Отправляем событие для обновления истории активности
      window.dispatchEvent(new CustomEvent("invoiceHistoryUpdated", { detail: { invoiceId: id } }))
    } catch (err) {
      console.error("Error verifying invoice:", err)
      alert(err instanceof Error ? err.message : "Ошибка при подтверждении инвойса")
    } finally {
      setProcessingId(null)
    }
  }

  const handleMarkPaid = async (id: number) => {
    setProcessingId(id)
    try {
      const { updateInvoiceStatus } = await import("@/lib/api")
      await updateInvoiceStatus(id, "PAID")
      // Обновляем список после изменения
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (selectedTenantId) {
        const data = await getInvoices(Number(selectedTenantId))
        const lowConfidence = data.filter(
          (inv) =>
            inv.status === "REVIEW" &&
            (inv.classification_confidence === null || Number(inv.classification_confidence) < 0.8)
        )
        setInvoices(lowConfidence)
      }
      window.dispatchEvent(new CustomEvent("invoicesUpdated"))
      // Отправляем событие для обновления истории активности
      window.dispatchEvent(new CustomEvent("invoiceHistoryUpdated", { detail: { invoiceId: id } }))
    } catch (err) {
      console.error("Error marking invoice as paid:", err)
      alert(err instanceof Error ? err.message : "Ошибка при отметке инвойса как оплаченного")
    } finally {
      setProcessingId(null)
    }
  }

  if (loading) {
    return (
      <Card className="overflow-hidden">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className="overflow-hidden">
        <div className="flex items-center justify-center py-12">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      </Card>
    )
  }

  if (invoices.length === 0) {
    return (
      <Card className="overflow-hidden">
        <div className="flex items-center justify-center py-12">
          <p className="text-sm text-muted-foreground">Нет invoices, требующих проверки</p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Supplier
              </th>
              <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Date
              </th>
              <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Total
              </th>
              <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Category
              </th>
              <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Confidence
              </th>
              <th className="px-6 py-4 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {invoices.map((invoice) => {
              const confidence = invoice.classification_confidence
                ? Math.round(Number(invoice.classification_confidence) * 100)
                : 0
              const confidenceBadge = getConfidenceBadge(confidence)
              const isProcessing = processingId === invoice.id

              return (
                <tr key={invoice.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded ${
                          confidence < 50 ? "bg-destructive/10" : "bg-warning/10"
                        }`}
                      >
                        <AlertTriangle
                          className={`h-4 w-4 ${confidence < 50 ? "text-destructive" : "text-warning"}`}
                        />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{invoice.supplier_name}</p>
                        <p className="text-xs text-muted-foreground">#{invoice.id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm text-muted-foreground">
                      {new Date(invoice.invoice_date).toLocaleDateString()}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm font-medium text-foreground">
                      {Number(invoice.total_amount).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      {invoice.currency}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm text-muted-foreground">{invoice.usali_categories_summary?.join(", ") || "—"}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full ${confidenceBadge.color}`}
                            style={{ width: `${confidence}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium text-foreground">{confidence}%</span>
                      </div>
                      <Badge variant={confidenceBadge.variant} className="text-xs">
                        {confidenceBadge.label}
                      </Badge>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/invoices/${invoice.id}/review`}>
                          <Eye className="h-4 w-4 mr-1.5" />
                          View
                        </Link>
                      </Button>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => handleVerify(invoice.id)}
                        disabled={isProcessing}
                      >
                        <CheckCircle className="h-4 w-4 mr-1.5" />
                        Verify
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleMarkPaid(invoice.id)}
                        disabled={isProcessing}
                      >
                        <DollarSign className="h-4 w-4 mr-1.5" />
                        Mark Paid
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between px-6 py-4 border-t border-border">
        <p className="text-sm text-muted-foreground">
          Showing {invoices.length} invoice{invoices.length !== 1 ? "s" : ""} requiring review
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled>
            Previous
          </Button>
          <Button variant="outline" size="sm" disabled>
            Next
          </Button>
        </div>
      </div>
    </Card>
  )
}
