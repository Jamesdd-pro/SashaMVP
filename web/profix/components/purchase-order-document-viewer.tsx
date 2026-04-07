"use client"

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FileText, Loader2, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { downloadPurchaseOrderFile, buildApiUrl, authenticatedFetch } from "@/lib/api"
import type { PurchaseOrderFileResponse } from "@/lib/api"

interface PurchaseOrderDocumentViewerProps {
  file: PurchaseOrderFileResponse | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PurchaseOrderDocumentViewer({
  file,
  open,
  onOpenChange,
}: PurchaseOrderDocumentViewerProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!file || !open) {
      setBlobUrl(null)
      setError(null)
      return
    }

    async function loadFile() {
      if (!file) return
      
      try {
        setLoading(true)
        setError(null)

        // Build full URL
        const fullUrl = file.file_url.startsWith("http")
          ? file.file_url
          : buildApiUrl(file.file_url)

        // Fetch file with authentication
        const response = await authenticatedFetch(fullUrl, {
          method: "GET",
        })

        if (!response.ok) {
          throw new Error(`Failed to load file: ${response.statusText}`)
        }

        // Get blob from response
        const blob = await response.blob()
        const url = URL.createObjectURL(blob)
        setBlobUrl(url)
      } catch (err) {
        console.error("Error loading file:", err)
        setError(err instanceof Error ? err.message : "Failed to load file")
      } finally {
        setLoading(false)
      }
    }

    loadFile()
  }, [file, open])

  // Cleanup blob URL when dialog closes or component unmounts
  useEffect(() => {
    return () => {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl)
      }
    }
  }, [blobUrl])

  useEffect(() => {
    if (!open) {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl)
        setBlobUrl(null)
      }
    }
  }, [open])

  // Determine file type
  const fileName = file?.source || file?.file_url.split("/").pop() || "file"
  const fileExtension = fileName.split(".").pop()?.toLowerCase() || ""
  const isPdf = fileExtension === "pdf" || file?.file_type?.includes("pdf")
  const isImage =
    ["jpg", "jpeg", "png", "gif", "webp"].includes(fileExtension) ||
    file?.file_type?.startsWith("image/")

  const handleDownload = async () => {
    if (!file) return
    try {
      await downloadPurchaseOrderFile(file.file_url, fileName)
    } catch (err) {
      console.error("Error downloading file:", err)
      alert("Failed to download file. Please try again.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        className="max-w-[98vw] w-[98vw] max-h-[98vh] h-[98vh] p-4 flex flex-col"
        showCloseButton={true}
      >
        <DialogHeader className="flex-shrink-0 pb-3 pr-10">
          <DialogTitle className="flex items-center justify-between gap-4 w-full">
            <span className="truncate flex-1 min-w-0">{fileName}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownload}
              className="gap-2 flex-shrink-0"
              type="button"
            >
              <Download className="h-4 w-4" />
              Download
            </Button>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden mt-2">
          {loading ? (
            <div className="w-full h-full bg-muted rounded-lg border border-border flex items-center justify-center">
              <div className="text-center">
                <Loader2 className="h-12 w-12 text-muted-foreground mx-auto mb-4 animate-spin" />
                <p className="text-sm text-muted-foreground">Loading document...</p>
              </div>
            </div>
          ) : error ? (
            <div className="w-full h-full bg-muted rounded-lg border border-border flex items-center justify-center">
              <div className="text-center">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-sm text-muted-foreground mb-2">{error}</p>
                <Button variant="outline" size="sm" onClick={handleDownload}>
                  <Download className="h-4 w-4 mr-2" />
                  Download file
                </Button>
              </div>
            </div>
          ) : blobUrl ? (
            <div className="w-full h-full bg-muted rounded-lg border border-border overflow-hidden">
              {isPdf ? (
                <iframe
                  src={blobUrl}
                  className="w-full h-full"
                  title={fileName}
                  style={{ border: "none" }}
                />
              ) : isImage ? (
                <div className="w-full h-full flex items-center justify-center p-4">
                  <img
                    src={blobUrl}
                    alt={fileName}
                    className="max-w-full max-h-full object-contain rounded"
                  />
                </div>
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <div className="text-center">
                    <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-sm text-muted-foreground mb-2">
                      Preview not available for this file type
                    </p>
                    <Button variant="outline" size="sm" onClick={handleDownload}>
                      <Download className="h-4 w-4 mr-2" />
                      Download file
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}



