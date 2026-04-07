"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Upload, FileText, Loader2, CheckCircle, AlertCircle } from "lucide-react"
import { useRouter } from "next/navigation"
import { authenticatedFetch } from "@/lib/api"

interface UploadInvoiceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function UploadInvoiceDialog({ open, onOpenChange }: UploadInvoiceDialogProps) {
  const [files, setFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [complete, setComplete] = useState(false)
  const [processingStep, setProcessingStep] = useState<string>("")
  const [invoiceStatus, setInvoiceStatus] = useState<"to_verify" | "verified" | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const router = useRouter()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFiles = Array.from(e.target.files)
      // Добавляем новые файлы к существующим
      setFiles((prevFiles) => [...prevFiles, ...selectedFiles])
      // Сбрасываем input, чтобы можно было выбрать те же файлы снова
      e.target.value = ""
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const droppedFiles = Array.from(e.dataTransfer.files)
    if (droppedFiles.length > 0) {
      // Добавляем новые файлы к существующим
      setFiles((prevFiles) => [...prevFiles, ...droppedFiles])
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  // Сброс состояния при закрытии модалки
  useEffect(() => {
    if (!open) {
      setFiles([])
      setIsDragging(false)
      setUploading(false)
      setProcessing(false)
      setComplete(false)
      setProcessingStep("")
    }
  }, [open])

  const handleUpload = async () => {
    if (files.length === 0) return

    setUploading(true)
    setProcessing(true)

    try {
      setProcessingStep(`Загрузка ${files.length} файл(ов) в хранилище...`)

      // Получаем tenant_id из localStorage
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (!selectedTenantId) {
        throw new Error("Не выбран tenant. Пожалуйста, выберите tenant перед загрузкой файла.")
      }

      const formData = new FormData()
      // Добавляем все файлы
      files.forEach((file) => {
        formData.append("files", file)
      })

      // Добавляем tenant_id как query параметр
      const { buildApiUrl } = await import("@/lib/api")
      const uploadUrl = new URL(buildApiUrl("/api/invoices/upload"), window.location.origin)
      uploadUrl.searchParams.append("tenant_id", selectedTenantId)

      // Используем authenticatedFetch для автоматического обновления токена при истечении
      const response = await authenticatedFetch(uploadUrl.toString(), {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: "Ошибка при загрузке файла" }))
        throw new Error(errorData.detail || "Failed to upload invoice")
      }

      const result = await response.json()
      console.log("[v0] Invoice uploaded:", result)

      setProcessingStep(`${files.length} файл(ов) успешно загружен(ы) и сохранен(ы) в базе данных`)

      setProcessing(false)
      setComplete(true)

      // Отправляем событие для обновления таблицы инвойсов
      window.dispatchEvent(new CustomEvent("invoicesUpdated"))

      setTimeout(() => {
        onOpenChange(false)
        setFiles([])
        setUploading(false)
        setComplete(false)
        setProcessingStep("")
        setInvoiceStatus("to_verify")
        setIsDragging(false)
      }, 2000)
    } catch (error) {
      console.error("[v0] Error uploading invoice:", error)
      setUploading(false)
      setProcessing(false)
      setProcessingStep(`Ошибка: ${error instanceof Error ? error.message : "Неизвестная ошибка"}`)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upload Invoice</DialogTitle>
          <DialogDescription>Upload an invoice PDF or image for automatic processing</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {files.length === 0 ? (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              className={`flex flex-col items-center justify-center w-full h-48 border-2 border-dashed rounded-lg transition-colors ${
                isDragging
                  ? "border-primary bg-primary/5"
                  : "border-border hover:bg-muted/50 cursor-pointer"
              }`}
            >
              <label className="flex flex-col items-center justify-center w-full h-full cursor-pointer">
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  <Upload className="h-10 w-10 text-muted-foreground mb-3" />
                  <p className="mb-2 text-sm text-foreground">
                    <span className="font-semibold">Click to upload</span> or drag and drop
                  </p>
                  <p className="text-xs text-muted-foreground">PDF, PNG, JPG up to 10MB (можно выбрать несколько файлов)</p>
                </div>
                <input type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg" onChange={handleFileChange} multiple />
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="max-h-48 overflow-y-auto space-y-2">
                {files.map((file, index) => (
                  <div key={index} className="flex items-center gap-3 p-4 rounded-lg border border-border bg-muted/30">
                    <FileText className="h-8 w-8 text-muted-foreground flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                      <p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      onClick={() => {
                        setFiles((prevFiles) => prevFiles.filter((_, i) => i !== index))
                      }}
                    >
                      ×
                    </Button>
                  </div>
                ))}
              </div>

              {/* Область для добавления дополнительных файлов */}
              <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                className={`border-2 border-dashed rounded-lg p-4 transition-colors ${
                  isDragging
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <label className="flex flex-col items-center justify-center cursor-pointer">
                  <div className="flex flex-col items-center justify-center">
                    <Upload className="h-6 w-6 text-muted-foreground mb-2" />
                    <p className="text-xs text-foreground text-center">
                      <span className="font-semibold">Перетащите еще файлы</span> или <span className="font-semibold">нажмите для выбора</span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">PDF, PNG, JPG up to 10MB</p>
                  </div>
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={handleFileChange}
                    multiple
                  />
                </label>
              </div>

              {processing && (
                <div className="space-y-3 p-4 rounded-lg bg-muted/30 border border-border">
                  <div className="flex items-center gap-3 text-sm text-foreground">
                    <Loader2 className="h-4 w-4 animate-spin flex-shrink-0" />
                    <span>{processingStep}</span>
                  </div>
                </div>
              )}

              {complete && (
                <div className="space-y-3 p-4 rounded-lg bg-muted/30 border border-border">
                  <div className="flex items-center gap-3 text-sm">
                    <CheckCircle className="h-5 w-5 text-success flex-shrink-0" />
                    <div>
                      <p className="font-medium text-foreground">Invoice processed successfully!</p>
                      {invoiceStatus === "to_verify" && (
                        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                          <AlertCircle className="h-3 w-3" />
                          Low confidence - marked for manual review
                        </p>
                      )}
                      {invoiceStatus === "verified" && (
                        <p className="text-xs text-muted-foreground mt-1">High confidence - automatically verified</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={uploading}>
              Cancel
            </Button>
            <Button onClick={handleUpload} disabled={files.length === 0 || uploading}>
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Upload & Process
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
