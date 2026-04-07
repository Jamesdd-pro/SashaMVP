"use client"

import { useEffect, useState, useRef } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { FileText, Upload, Download, Loader2, Eye } from "lucide-react"
import {
  getContractFiles,
  createContractFile,
  deleteContractFile,
  downloadContractFile,
  getContract,
  type ContractFileResponse,
} from "@/lib/api"
import { ContractDocumentViewer } from "@/components/contract-document-viewer"

interface ContractDocumentsProps {
  contractId: string
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes"
  const k = 1024
  const sizes = ["Bytes", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i]
}

function formatDate(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
}

function getFileExtension(url: string): string {
  const parts = url.split(".")
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : ""
}

export function ContractDocuments({ contractId }: ContractDocumentsProps) {
  const [files, setFiles] = useState<ContractFileResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [viewingFile, setViewingFile] = useState<ContractFileResponse | null>(null)
  const [viewerOpen, setViewerOpen] = useState(false)
  const [contractStatus, setContractStatus] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    async function loadFiles() {
      try {
        setLoading(true)
        const [filesData, contractData] = await Promise.all([
          getContractFiles(Number(contractId)),
          getContract(Number(contractId)).catch(() => null),
        ])
        setFiles(filesData)
        if (contractData) {
          setContractStatus(contractData.status)
        }
      } catch (err) {
        console.error("Error loading contract files:", err)
      } finally {
        setLoading(false)
      }
    }

    if (contractId) {
      loadFiles()
    }
  }, [contractId])

  const handleUploadClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      setUploading(true)

      // Upload file to backend (which will save to MinIO)
      await createContractFile(Number(contractId), file)

      // Reload files and contract status
      const [filesData, contractData] = await Promise.all([
        getContractFiles(Number(contractId)),
        getContract(Number(contractId)).catch(() => null)
      ])
      setFiles(filesData)
      if (contractData) {
        setContractStatus(contractData.status)
      }
      
      // Dispatch event to notify activity log to refresh
      window.dispatchEvent(new CustomEvent("contractUpdated", {
        detail: { contractId: Number(contractId) }
      }))
    } catch (err) {
      console.error("Error uploading file:", err)
      alert("Failed to upload file. Please try again.")
    } finally {
      setUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  const handleDownload = async (file: ContractFileResponse) => {
    try {
      // Extract filename from URL as fallback
      const fileName = file.file_url.split("/").pop() || "file"
      await downloadContractFile(file.file_url, fileName)
    } catch (err) {
      console.error("Error downloading file:", err)
      alert("Failed to download file. Please try again.")
    }
  }

  const handleDelete = async (fileId: number) => {
    if (!confirm("Are you sure you want to delete this file?")) {
      return
    }

    try {
      await deleteContractFile(fileId)
      setFiles(files.filter((f) => f.id !== fileId))
    } catch (err) {
      console.error("Error deleting file:", err)
      alert("Failed to delete file. Please try again.")
    }
  }

  const handleView = (file: ContractFileResponse) => {
    setViewingFile(file)
    setViewerOpen(true)
  }

  if (loading) {
    return (
      <Card className="p-6 gap-0">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  return (
    <Card className="p-6 gap-0">
      <div className="flex items-center justify-between mb-4 pb-2.5 border-b">
        <h3 className="text-lg font-semibold">Documents</h3>
        <Button
          variant="outline"
          size="sm"
          onClick={handleUploadClick}
          disabled={uploading}
          className="gap-2"
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Uploading...
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              Upload
            </>
          )}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileChange}
          accept="*/*"
        />
      </div>

      <div className="space-y-0 mt-[10px]">
        {files.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No documents uploaded yet</p>
          </div>
        ) : (
          files.map((file) => {
            const fileName = file.file_url.split("/").pop() || "Unknown file"
            const fileSize = 0 // TODO: Get actual file size from storage service
            const uploadDate = formatDate(file.created_at)

            return (
              <div
                key={file.id}
                className="flex items-center justify-between py-3 border-b last:border-b-0"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <FileText className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{fileName}</p>
                    <p className="text-xs text-muted-foreground">
                      {fileSize > 0 ? `${formatFileSize(fileSize)} • ` : ""}
                      Uploaded on {uploadDate}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleView(file)}
                    className="h-8 w-8 p-0"
                    title="View document"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDownload(file)}
                    className="h-8 w-8 p-0"
                    title="Download document"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )
          })
        )}
      </div>

      <ContractDocumentViewer
        file={viewingFile}
        open={viewerOpen}
        onOpenChange={setViewerOpen}
      />
    </Card>
  )
}
