"use client"

import { useEffect, useState, useRef } from "react"
import { Card } from "@/components/ui/card"
import { FileText, Loader2 } from "lucide-react"
import { getInvoice, InvoiceResponse, authenticatedFetch } from "@/lib/api"

interface InvoicePreviewProps {
  invoiceId: string
}

export function InvoicePreview({ invoiceId }: InvoicePreviewProps) {
  const [invoice, setInvoice] = useState<InvoiceResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [loadingFile, setLoadingFile] = useState(false)
  const blobUrlRef = useRef<string | null>(null)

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

  useEffect(() => {
    async function loadFileAsBlob() {
      if (!invoice?.files || invoice.files.length === 0) {
        // Освобождаем предыдущий blob URL
        if (blobUrlRef.current) {
          URL.revokeObjectURL(blobUrlRef.current)
          blobUrlRef.current = null
        }
        setBlobUrl(null)
        return
      }

      const fileUrl = invoice.files[0].file_url
      const { buildApiUrl } = await import("@/lib/api")
      const fullUrl = fileUrl.startsWith("http") ? fileUrl : buildApiUrl(fileUrl)

      try {
        setLoadingFile(true)
        // Загружаем файл через fetch с токеном авторизации
        const response = await authenticatedFetch(fullUrl, {
          method: "GET",
        })

        if (!response.ok) {
          throw new Error(`Failed to load file: ${response.statusText}`)
        }

        // Освобождаем предыдущий blob URL перед созданием нового
        if (blobUrlRef.current) {
          URL.revokeObjectURL(blobUrlRef.current)
        }

        // Создаем blob из ответа
        const blob = await response.blob()
        const url = URL.createObjectURL(blob)
        blobUrlRef.current = url
        setBlobUrl(url)
      } catch (err) {
        console.error("Error loading file:", err)
        setError(err instanceof Error ? err.message : "Failed to load file")
      } finally {
        setLoadingFile(false)
      }
    }

    if (invoice) {
      loadFileAsBlob()
    }

    // Cleanup: освобождаем blob URL при размонтировании или изменении invoice
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }
    }
  }, [invoice])

  const isPdf = invoice?.files?.[0]?.file_type === "PDF"
  const isImage = invoice?.files?.[0]?.file_type && ["PNG", "JPG", "JPEG"].includes(invoice.files[0].file_type)

  if (loading || loadingFile) {
    return (
      <Card className="p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-foreground">Invoice Preview</h2>
          <p className="text-sm text-muted-foreground mt-1">Original scanned document</p>
        </div>
        <div className="aspect-[8.5/11] bg-muted rounded-lg border border-border flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (error || !invoice) {
    return (
      <Card className="p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-foreground">Invoice Preview</h2>
          <p className="text-sm text-muted-foreground mt-1">Original scanned document</p>
        </div>
        <div className="aspect-[8.5/11] bg-muted rounded-lg border border-border flex items-center justify-center">
          <div className="text-center">
            <p className="text-sm text-destructive">{error || "Invoice not found"}</p>
          </div>
        </div>
      </Card>
    )
  }

  if (!invoice.files || invoice.files.length === 0) {
    return (
      <Card className="p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-foreground">Invoice Preview</h2>
          <p className="text-sm text-muted-foreground mt-1">Original scanned document</p>
        </div>
        <div className="aspect-[8.5/11] bg-muted rounded-lg border border-border flex items-center justify-center">
          <div className="text-center">
            <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">No file available</p>
          </div>
        </div>
      </Card>
    )
  }

  if (!blobUrl) {
    return (
      <Card className="p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-foreground">Invoice Preview</h2>
          <p className="text-sm text-muted-foreground mt-1">Original scanned document</p>
        </div>
        <div className="aspect-[8.5/11] bg-muted rounded-lg border border-border flex items-center justify-center">
          <div className="text-center">
            <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">Loading file...</p>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <Card className="p-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">Invoice Preview</h2>
        <p className="text-sm text-muted-foreground mt-1">Original scanned document</p>
      </div>

      <div className="aspect-[8.5/11] bg-muted rounded-lg border border-border overflow-hidden">
        {isPdf ? (
          <iframe
            src={blobUrl}
            className="w-full h-full"
            title="Invoice PDF Preview"
            style={{ border: "none" }}
          />
        ) : isImage ? (
          <img src={blobUrl} alt="Invoice" className="w-full h-full object-contain" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-center">
              <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <p className="text-sm text-muted-foreground">Preview not available</p>
              <a
                href={blobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline mt-2 inline-block"
                download
              >
                Download file
              </a>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
