"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Download, CheckCircle, X, Loader2, DollarSign } from "lucide-react"
import Link from "next/link"
import { getInvoice, downloadInvoiceFile, updateInvoiceStatus, InvoiceResponse } from "@/lib/api"

interface InvoiceDetailHeaderProps {
  invoiceId: string
}

function getStatusBadgeVariant(status: InvoiceResponse["status"]) {
  switch (status) {
    case "NEW":
      return "secondary"
    case "REVIEW":
      return "secondary"
    case "APPROVED":
      return "default"
    case "REJECTED":
      return "destructive"
    case "PAID":
      return "default"
    default:
      return "secondary"
  }
}

function getStatusLabel(status: InvoiceResponse["status"]) {
  switch (status) {
    case "NEW":
      return "Processing..."
    case "REVIEW":
      return "Needs Review"
    case "APPROVED":
      return "Approved"
    case "REJECTED":
      return "Rejected"
    case "PAID":
      return "Paid"
    default:
      return "Unknown"
  }
}

function formatDate(dateString: string) {
  const date = new Date(dateString)
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
}

export function InvoiceDetailHeader({ invoiceId }: InvoiceDetailHeaderProps) {
  const [invoice, setInvoice] = useState<InvoiceResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  useEffect(() => {
    async function loadInvoice() {
      try {
        setLoading(true)
        setError(null)
        const data = await getInvoice(Number(invoiceId))
        setInvoice(data)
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

  const handleDownload = async () => {
    if (!invoice?.files || invoice.files.length === 0) {
      alert("Файл не найден")
      return
    }

    try {
      setDownloading(true)
      const fileUrl = invoice.files[0].file_url
      const fileName = `invoice-${invoice.id}.${invoice.files[0].file_type.toLowerCase()}`
      await downloadInvoiceFile(fileUrl, fileName)
    } catch (err) {
      console.error("Error downloading file:", err)
      alert(err instanceof Error ? err.message : "Ошибка при скачивании файла")
    } finally {
      setDownloading(false)
    }
  }

  const handleStatusChange = async (newStatus: string) => {
    if (!invoice) return

    try {
      setUpdatingStatus(true)
      const updatedInvoice = await updateInvoiceStatus(Number(invoiceId), newStatus)
      setInvoice(updatedInvoice)
      // Отправляем событие для обновления других компонентов
      window.dispatchEvent(new CustomEvent("invoicesUpdated"))
      // Отправляем событие для обновления истории активности
      window.dispatchEvent(new CustomEvent("invoiceHistoryUpdated", { detail: { invoiceId: Number(invoiceId) } }))
    } catch (err) {
      console.error("Error updating invoice status:", err)
      alert(err instanceof Error ? err.message : "Ошибка при обновлении статуса")
    } finally {
      setUpdatingStatus(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/invoices">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Invoices
          </Link>
        </Button>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  if (error || !invoice) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/invoices">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Invoices
          </Link>
        </Button>
        <div className="text-center py-8">
          <p className="text-destructive">{error || "Invoice not found"}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/invoices">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Invoices
        </Link>
      </Button>

      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-semibold text-foreground">Invoice #{invoice.id}</h1>
            <Badge variant={getStatusBadgeVariant(invoice.status)}>{getStatusLabel(invoice.status)}</Badge>
          </div>
          <p className="text-muted-foreground">
            {invoice.supplier_name} • {formatDate(invoice.invoice_date)}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {invoice.files && invoice.files.length > 0 && (
            <Button variant="outline" onClick={handleDownload} disabled={downloading}>
              {downloading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Downloading...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </>
              )}
            </Button>
          )}
          {invoice.status === "REVIEW" && (
            <>
              <Button
                variant="destructive"
                onClick={() => handleStatusChange("REJECTED")}
                disabled={updatingStatus}
              >
                {updatingStatus ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <X className="h-4 w-4 mr-2" />
                    Reject
                  </>
                )}
              </Button>
              <Button
                onClick={() => handleStatusChange("APPROVED")}
                disabled={updatingStatus}
              >
                {updatingStatus ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Verify
                  </>
                )}
              </Button>
            </>
          )}
          {invoice.status === "APPROVED" && (
            <Button
              onClick={() => handleStatusChange("PAID")}
              disabled={updatingStatus}
            >
              {updatingStatus ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Updating...
                </>
              ) : (
                <>
                  <DollarSign className="h-4 w-4 mr-2" />
                  Mark as Paid
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
