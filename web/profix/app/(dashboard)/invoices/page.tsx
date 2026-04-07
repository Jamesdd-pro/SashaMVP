"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import { DashboardHeader } from "@/components/dashboard-header"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Upload, Search, FileText, Loader2, RefreshCw, Trash2, Download, MoreHorizontal, X } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  getInvoices,
  deleteInvoice,
  downloadInvoiceFile,
  authenticatedFetch,
  buildApiUrl,
  type InvoiceResponse,
} from "@/lib/api"

const AUTO_REFRESH_INTERVAL = 3000

const statusColors: Record<string, string> = {
  NEW: "bg-gray-500/10 text-gray-700 border-gray-500/20",
  PROCESSING: "bg-blue-500/10 text-blue-700 border-blue-500/20",
  REVIEW: "bg-yellow-500/10 text-yellow-700 border-yellow-500/20",
  APPROVED: "bg-green-500/10 text-green-700 border-green-500/20",
  PAID: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
  REJECTED: "bg-red-500/10 text-red-700 border-red-500/20",
  FAILED: "bg-orange-500/10 text-orange-700 border-orange-500/20",
}

const statusLabels: Record<string, string> = {
  NEW: "New",
  PROCESSING: "Processing",
  REVIEW: "Needs Review",
  APPROVED: "Approved",
  PAID: "Paid",
  REJECTED: "Rejected",
  FAILED: "Manual Input Required",
}

const sourceIcons: Record<string, string> = {
  MANUAL_UPLOAD: "📄",
  EMAIL: "📧",
  TICKET: "🎫",
}

export default function InvoicesPage() {
  const router = useRouter()
  const [invoices, setInvoices] = useState<InvoiceResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tenantId, setTenantId] = useState<number | null>(null)

  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [supplierFilter, setSupplierFilter] = useState("all")

  const [isAutoRefreshing, setIsAutoRefreshing] = useState(false)
  const autoRefreshIntervalRef = useRef<NodeJS.Timeout | null>(null)

  const [deletingInvoiceId, setDeletingInvoiceId] = useState<number | null>(null)
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<number | null>(null)

  const [uploadModalOpen, setUploadModalOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])

  // Load tenant from localStorage
  useEffect(() => {
    const storedTenantId = localStorage.getItem("selectedTenantId")
    if (storedTenantId) {
      setTenantId(parseInt(storedTenantId, 10))
    }

    const handleTenantChange = (event: Event) => {
      const customEvent = event as CustomEvent<{ tenantId: number }>
      if (customEvent.detail?.tenantId) {
        setTenantId(customEvent.detail.tenantId)
      } else {
        const newTenantId = localStorage.getItem("selectedTenantId")
        if (newTenantId) {
          setTenantId(parseInt(newTenantId, 10))
        }
      }
    }

    window.addEventListener("tenantChanged", handleTenantChange)
    return () => window.removeEventListener("tenantChanged", handleTenantChange)
  }, [])

  const hasProcessingInvoices = invoices.some(inv => inv.status === "NEW" || inv.status === "PROCESSING")

  const loadInvoices = useCallback(async (silent = false) => {
    if (!tenantId) return

    try {
      if (!silent) setLoading(true)
      setError(null)
      const data = await getInvoices(tenantId)
      setInvoices(data)
    } catch (err) {
      console.error("Error loading invoices:", err)
      setError(err instanceof Error ? err.message : "Failed to load invoices")
    } finally {
      setLoading(false)
    }
  }, [tenantId])

  useEffect(() => {
    if (tenantId) {
      loadInvoices()
    }
  }, [tenantId, loadInvoices])

  // Auto-refresh when processing
  useEffect(() => {
    if (hasProcessingInvoices) {
      setIsAutoRefreshing(true)
      autoRefreshIntervalRef.current = setInterval(() => {
        loadInvoices(true)
      }, AUTO_REFRESH_INTERVAL)
    } else {
      setIsAutoRefreshing(false)
      if (autoRefreshIntervalRef.current) {
        clearInterval(autoRefreshIntervalRef.current)
        autoRefreshIntervalRef.current = null
      }
    }

    return () => {
      if (autoRefreshIntervalRef.current) {
        clearInterval(autoRefreshIntervalRef.current)
      }
    }
  }, [hasProcessingInvoices, loadInvoices])

  // Listen for invoice updates
  useEffect(() => {
    const handleInvoicesUpdated = () => loadInvoices()
    window.addEventListener("invoicesUpdated", handleInvoicesUpdated)
    return () => window.removeEventListener("invoicesUpdated", handleInvoicesUpdated)
  }, [loadInvoices])

  const handleDeleteInvoice = async (invoiceId: number, supplierName: string) => {
    if (!confirm(`Are you sure you want to delete invoice #${invoiceId} from ${supplierName}?`)) return

    try {
      setDeletingInvoiceId(invoiceId)
      await deleteInvoice(invoiceId)
      setInvoices(prev => prev.filter(inv => inv.id !== invoiceId))
    } catch (err) {
      console.error("Error deleting invoice:", err)
      alert(err instanceof Error ? err.message : "Failed to delete invoice")
    } finally {
      setDeletingInvoiceId(null)
    }
  }

  const handleDownloadFile = async (invoice: InvoiceResponse) => {
    if (!invoice.files || invoice.files.length === 0) {
      alert("No file found")
      return
    }

    try {
      setDownloadingInvoiceId(invoice.id)
      const fileUrl = invoice.files[0].file_url
      const fileName = `invoice-${invoice.id}.${invoice.files[0].file_type.toLowerCase()}`
      await downloadInvoiceFile(fileUrl, fileName)
    } catch (err) {
      console.error("Error downloading file:", err)
      alert(err instanceof Error ? err.message : "Failed to download file")
    } finally {
      setDownloadingInvoiceId(null)
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    setSelectedFiles(prev => [...prev, ...files])
  }

  const handleRemoveFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index))
  }

  const handleUpload = async () => {
    if (selectedFiles.length === 0 || !tenantId) return

    setUploading(true)
    try {
      for (const file of selectedFiles) {
        const formData = new FormData()
        formData.append("file", file)

        const response = await authenticatedFetch(
          buildApiUrl(`/api/invoices/upload?tenant_id=${tenantId}`),
          {
            method: "POST",
            body: formData,
          }
        )

        if (!response.ok) {
          throw new Error(`Failed to upload ${file.name}`)
        }
      }

      setSelectedFiles([])
      setUploadModalOpen(false)
      window.dispatchEvent(new CustomEvent("invoicesUpdated"))
      await loadInvoices()
    } catch (err) {
      console.error("Error uploading:", err)
      alert(err instanceof Error ? err.message : "Failed to upload files")
    } finally {
      setUploading(false)
    }
  }

  // Get unique suppliers for filter
  const suppliers = Array.from(new Set(invoices.map(inv => inv.supplier_name).filter(Boolean)))

  // Filter invoices
  const filteredInvoices = invoices.filter(invoice => {
    const matchesSearch = !searchQuery ||
      invoice.supplier_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      invoice.id.toString().includes(searchQuery)

    const matchesStatus = statusFilter === "all" || invoice.status === statusFilter
    const matchesSupplier = supplierFilter === "all" || invoice.supplier_name === supplierFilter

    return matchesSearch && matchesStatus && matchesSupplier
  })

  // Sort: PAID at the end, then by date
  const sortedInvoices = [...filteredInvoices].sort((a, b) => {
    if (a.status === "PAID" && b.status !== "PAID") return 1
    if (a.status !== "PAID" && b.status === "PAID") return -1
    return new Date(b.invoice_date || b.created_at).getTime() - new Date(a.invoice_date || a.created_at).getTime()
  })

  const getStatusIndicator = (status: string) => {
    const indicators: Record<string, { color: string; pulse: boolean }> = {
      NEW: { color: "bg-gray-400", pulse: true },
      PROCESSING: { color: "bg-blue-500", pulse: true },
      REVIEW: { color: "bg-yellow-500", pulse: true },
      FAILED: { color: "bg-orange-500", pulse: true },
      APPROVED: { color: "bg-green-500", pulse: false },
      PAID: { color: "bg-emerald-500", pulse: false },
      REJECTED: { color: "bg-red-500", pulse: false },
    }
    return indicators[status] || { color: "bg-gray-400", pulse: false }
  }

  if (!tenantId) {
    return (
      <div className="min-h-screen bg-muted/30">
        <DashboardHeader />
        <main className="container mx-auto px-6 py-8">
          <div className="flex items-center justify-center h-64">
            <p className="text-muted-foreground">Please select a tenant to view invoices</p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <DashboardHeader />
      <main className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Invoices</h1>
            <p className="text-sm text-muted-foreground">
              Manage uploaded invoices and email ingested documents
            </p>
          </div>
          <div className="flex gap-3">
            <Dialog open={uploadModalOpen} onOpenChange={setUploadModalOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2 bg-primary hover:bg-primary/90">
                  <Upload className="h-4 w-4" />
                  Upload Invoice
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Upload Invoices</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      multiple
                      onChange={handleFileSelect}
                      className="hidden"
                      id="file-upload"
                    />
                    <label htmlFor="file-upload" className="cursor-pointer">
                      <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">
                        Click to select files or drag and drop
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        PDF, PNG, JPG up to 10MB
                      </p>
                    </label>
                  </div>

                  {selectedFiles.length > 0 && (
                    <div className="space-y-2">
                      {selectedFiles.map((file, index) => (
                        <div key={index} className="flex items-center justify-between p-2 bg-muted rounded">
                          <span className="text-sm truncate">{file.name}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveFile(index)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  <Button
                    className="w-full"
                    onClick={handleUpload}
                    disabled={selectedFiles.length === 0 || uploading}
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      `Upload ${selectedFiles.length} file${selectedFiles.length !== 1 ? "s" : ""}`
                    )}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Filters Section */}
        <Card className="mb-6 p-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {/* Search */}
            <div className="lg:col-span-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search invoices, suppliers..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            {/* Status Filter */}
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="NEW">New</SelectItem>
                <SelectItem value="PROCESSING">Processing</SelectItem>
                <SelectItem value="REVIEW">Needs Review</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="PAID">Paid</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
                <SelectItem value="FAILED">Manual Input Required</SelectItem>
              </SelectContent>
            </Select>

            {/* Supplier Filter */}
            <Select value={supplierFilter} onValueChange={setSupplierFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Supplier" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Suppliers</SelectItem>
                {suppliers.map((supplier) => (
                  <SelectItem key={supplier} value={supplier}>
                    {supplier}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Results Count */}
          <div className="mt-4 flex items-center justify-between border-t pt-4">
            <div className="flex items-center gap-4">
              <p className="text-sm text-muted-foreground">
                Showing {sortedInvoices.length} of {invoices.length} invoices
              </p>
              {isAutoRefreshing && (
                <div className="flex items-center gap-2 text-sm text-blue-500">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  <span>Auto-refreshing...</span>
                </div>
              )}
            </div>
            {(searchQuery || statusFilter !== "all" || supplierFilter !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("")
                  setStatusFilter("all")
                  setSupplierFilter("all")
                }}
              >
                Clear Filters
              </Button>
            )}
          </div>
        </Card>

        {/* Invoice List */}
        <Card>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <div className="flex items-center justify-center py-12">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Invoice</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Supplier</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Amount</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Date</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Status</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Confidence</th>
                    <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center">
                        <div className="flex flex-col items-center gap-2">
                          <FileText className="h-12 w-12 text-muted-foreground/50" />
                          <p className="text-sm text-muted-foreground">No invoices found</p>
                          <p className="text-xs text-muted-foreground">Try adjusting your filters or upload a new invoice</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    sortedInvoices.map((invoice) => {
                      const statusIndicator = getStatusIndicator(invoice.status)
                      const confidence = invoice.classification_confidence
                        ? Math.round(Number(invoice.classification_confidence) * 100)
                        : null
                      const source = invoice.files?.[0]?.source || "MANUAL_UPLOAD"

                      return (
                        <tr
                          key={invoice.id}
                          className="border-b transition-colors hover:bg-muted/50 cursor-pointer"
                          onClick={() => router.push(`/invoices/${invoice.id}`)}
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className={`h-2 w-2 rounded-full ${statusIndicator.color} ${statusIndicator.pulse ? "animate-pulse" : ""}`} />
                              <span className="text-xl" title={source}>
                                {sourceIcons[source] || "📄"}
                              </span>
                              <code className="rounded bg-muted px-2 py-1 text-xs font-mono">
                                #{invoice.id}
                              </code>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-medium text-foreground">{invoice.supplier_name || "Unknown"}</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-semibold text-foreground">
                              {Number(invoice.total_amount || 0).toLocaleString("en-US", {
                                style: "currency",
                                currency: invoice.currency || "USD",
                              })}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm text-muted-foreground">
                              {invoice.invoice_date
                                ? new Date(invoice.invoice_date).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })
                                : "—"}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <Badge variant="outline" className={statusColors[invoice.status]}>
                              {statusLabels[invoice.status] || invoice.status}
                            </Badge>
                          </td>
                          <td className="px-6 py-4">
                            {confidence !== null ? (
                              <div className="flex items-center gap-2">
                                <div className="h-2 w-16 bg-muted rounded-full overflow-hidden">
                                  <div
                                    className={`h-full ${
                                      confidence >= 90
                                        ? "bg-green-500"
                                        : confidence >= 70
                                          ? "bg-yellow-500"
                                          : confidence >= 50
                                            ? "bg-orange-500"
                                            : "bg-red-500"
                                    }`}
                                    style={{ width: `${confidence}%` }}
                                  />
                                </div>
                                <span className="text-sm text-muted-foreground">{confidence}%</span>
                              </div>
                            ) : (
                              <span className="text-sm text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" onClick={(e) => e.stopPropagation()}>
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => router.push(`/invoices/${invoice.id}`)}>
                                  <FileText className="h-4 w-4 mr-2" />
                                  View Details
                                </DropdownMenuItem>
                                {invoice.files && invoice.files.length > 0 && (
                                  <DropdownMenuItem
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleDownloadFile(invoice)
                                    }}
                                    disabled={downloadingInvoiceId === invoice.id}
                                  >
                                    {downloadingInvoiceId === invoice.id ? (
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
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleDeleteInvoice(invoice.id, invoice.supplier_name || "Unknown")
                                  }}
                                  disabled={deletingInvoiceId === invoice.id}
                                  className="text-destructive focus:text-destructive"
                                >
                                  {deletingInvoiceId === invoice.id ? (
                                    <>
                                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                      Deleting...
                                    </>
                                  ) : (
                                    <>
                                      <Trash2 className="h-4 w-4 mr-2" />
                                      Delete
                                    </>
                                  )}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </main>
    </div>
  )
}
