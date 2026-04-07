"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Upload } from "lucide-react"
import { UploadInvoiceDialog } from "@/components/upload-invoice-dialog"

export function InvoiceListHeader() {
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)

  return (
    <>
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-3xl font-semibold text-foreground mb-2">Invoices</h1>
        <p className="text-muted-foreground">
          Data foundation for all financial analysis - upload, verify, and classify invoices with AI-powered extraction
        </p>
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={() => setUploadDialogOpen(true)}>
          <Upload className="h-4 w-4 mr-2" />
          Upload Invoice
        </Button>
      </div>
    </div>
      <UploadInvoiceDialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen} />
    </>
  )
}
