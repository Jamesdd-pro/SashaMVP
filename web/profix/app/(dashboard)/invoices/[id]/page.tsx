"use client"

import { use, useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { DashboardHeader } from "@/components/dashboard-header"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ArrowLeft,
  Edit2,
  Save,
  X,
  Loader2,
  ZoomIn,
  ZoomOut,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  Link as LinkIcon,
} from "lucide-react"
import {
  getInvoice,
  updateInvoice,
  updateInvoiceStatus,
  getInvoiceEvents,
  getInvoiceLines,
  getInvoiceLinkedPurchaseOrders,
  getInvoiceLinkedContracts,
  authenticatedFetch,
  buildApiUrl,
  type InvoiceResponse,
  type InvoiceEventResponse,
  type InvoiceLineResponse,
  type InvoiceLinkedPurchaseOrderResponse,
  type InvoiceLinkedContractResponse,
} from "@/lib/api"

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

export default function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()

  const [invoice, setInvoice] = useState<InvoiceResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [isEditing, setIsEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    supplier_name: "",
    total_amount: "",
    vat_amount: "",
    invoice_date: "",
    currency: "",
  })

  const [events, setEvents] = useState<InvoiceEventResponse[]>([])
  const [lines, setLines] = useState<InvoiceLineResponse[]>([])
  const [linkedPOs, setLinkedPOs] = useState<InvoiceLinkedPurchaseOrderResponse[]>([])
  const [linkedContracts, setLinkedContracts] = useState<InvoiceLinkedContractResponse[]>([])

  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [loadingFile, setLoadingFile] = useState(false)
  const [zoom, setZoom] = useState(100)
  const blobUrlRef = useRef<string | null>(null)

  const [approvalComment, setApprovalComment] = useState("")
  const [updatingStatus, setUpdatingStatus] = useState(false)

  // Load invoice data
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true)
        setError(null)

        const [invoiceData, eventsData, linesData, posData, contractsData] = await Promise.all([
          getInvoice(Number(id)),
          getInvoiceEvents(Number(id)).catch(() => []),
          getInvoiceLines(Number(id)).catch(() => []),
          getInvoiceLinkedPurchaseOrders(Number(id)).catch(() => []),
          getInvoiceLinkedContracts(Number(id)).catch(() => []),
        ])

        setInvoice(invoiceData)
        setEvents(eventsData)
        setLines(linesData)
        setLinkedPOs(posData)
        setLinkedContracts(contractsData)

        setFormData({
          supplier_name: invoiceData.supplier_name || "",
          total_amount: String(invoiceData.total_amount || 0),
          vat_amount: String(invoiceData.vat_amount || ""),
          invoice_date: invoiceData.invoice_date?.split("T")[0] || "",
          currency: invoiceData.currency || "EUR",
        })
      } catch (err) {
        console.error("Error loading invoice:", err)
        setError(err instanceof Error ? err.message : "Failed to load invoice")
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [id])

  // Load file preview
  useEffect(() => {
    async function loadFileAsBlob() {
      if (!invoice?.files || invoice.files.length === 0) {
        if (blobUrlRef.current) {
          URL.revokeObjectURL(blobUrlRef.current)
          blobUrlRef.current = null
        }
        setBlobUrl(null)
        return
      }

      const fileUrl = invoice.files[0].file_url
      const fullUrl = fileUrl.startsWith("http") ? fileUrl : buildApiUrl(fileUrl)

      try {
        setLoadingFile(true)
        const response = await authenticatedFetch(fullUrl, { method: "GET" })

        if (!response.ok) {
          throw new Error(`Failed to load file: ${response.statusText}`)
        }

        if (blobUrlRef.current) {
          URL.revokeObjectURL(blobUrlRef.current)
        }

        const blob = await response.blob()
        const url = URL.createObjectURL(blob)
        blobUrlRef.current = url
        setBlobUrl(url)
      } catch (err) {
        console.error("Error loading file:", err)
      } finally {
        setLoadingFile(false)
      }
    }

    if (invoice) {
      loadFileAsBlob()
    }

    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
      }
    }
  }, [invoice])

  const handleSave = async () => {
    if (!invoice) return

    try {
      setSaving(true)
      const updated = await updateInvoice(invoice.id, {
        supplier_name: formData.supplier_name,
        total_amount: parseFloat(formData.total_amount) || 0,
        vat_amount: formData.vat_amount ? parseFloat(formData.vat_amount) : null,
        invoice_date: formData.invoice_date,
        currency: formData.currency,
      })
      setInvoice(updated)
      setIsEditing(false)
    } catch (err) {
      console.error("Error saving invoice:", err)
      alert(err instanceof Error ? err.message : "Failed to save invoice")
    } finally {
      setSaving(false)
    }
  }

  const handleStatusUpdate = async (newStatus: "APPROVED" | "REJECTED" | "PAID") => {
    if (!invoice) return

    try {
      setUpdatingStatus(true)
      const updated = await updateInvoiceStatus(invoice.id, newStatus)
      setInvoice(updated)
      setApprovalComment("")
      // Refresh events
      const eventsData = await getInvoiceEvents(Number(id)).catch(() => [])
      setEvents(eventsData)
    } catch (err) {
      console.error("Error updating status:", err)
      alert(err instanceof Error ? err.message : "Failed to update status")
    } finally {
      setUpdatingStatus(false)
    }
  }

  const formatCurrency = (amount: number | string | null, currency: string = "EUR") => {
    const num = Number(amount) || 0
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "EUR",
    }).format(num)
  }

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—"
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 90) return "bg-green-500"
    if (confidence >= 70) return "bg-yellow-500"
    if (confidence >= 50) return "bg-orange-500"
    return "bg-red-500"
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-muted/30">
        <DashboardHeader />
        <main className="container mx-auto px-4 py-8">
          <Skeleton className="h-8 w-48 mb-4" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Skeleton className="h-[600px]" />
            <div className="space-y-6">
              <Skeleton className="h-[300px]" />
              <Skeleton className="h-[200px]" />
            </div>
          </div>
        </main>
      </div>
    )
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-muted/30">
        <DashboardHeader />
        <main className="container mx-auto px-4 py-8">
          <Button variant="ghost" onClick={() => router.back()} className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <Card className="p-8 text-center">
            <p className="text-destructive">{error || "Invoice not found"}</p>
          </Card>
        </main>
      </div>
    )
  }

  const confidence = invoice.classification_confidence
    ? Math.round(Number(invoice.classification_confidence) * 100)
    : null

  const canApprove = ["NEW", "REVIEW", "FAILED"].includes(invoice.status)
  const canReject = ["NEW", "REVIEW", "FAILED", "APPROVED"].includes(invoice.status)
  const canMarkPaid = invoice.status === "APPROVED"

  return (
    <div className="min-h-screen bg-muted/30">
      <DashboardHeader />
      <main className="container mx-auto px-4 py-6 max-w-[1800px]">
        {/* Header */}
        <div className="mb-6">
          <Button variant="ghost" size="sm" className="mb-2" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Invoices
          </Button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Invoice Details</h1>
              <div className="mt-2 flex items-center gap-3">
                <code className="rounded bg-muted px-2 py-1 text-sm font-mono">#{invoice.id}</code>
                <Badge variant="outline" className={statusColors[invoice.status]}>
                  {statusLabels[invoice.status] || invoice.status}
                </Badge>
                <span className="text-sm text-muted-foreground">{invoice.supplier_name}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-foreground">
                {formatCurrency(invoice.total_amount, invoice.currency)}
              </div>
              <div className="text-sm text-muted-foreground">Date: {formatDate(invoice.invoice_date)}</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Invoice Document Preview */}
          <Card>
            <div className="border-b p-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Invoice Document</h2>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-transparent"
                  onClick={() => setZoom(Math.max(50, zoom - 25))}
                >
                  <ZoomOut className="h-4 w-4" />
                </Button>
                <span className="text-sm text-muted-foreground w-12 text-center">{zoom}%</span>
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-transparent"
                  onClick={() => setZoom(Math.min(200, zoom + 25))}
                >
                  <ZoomIn className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="p-4 bg-muted/30">
              <div className="bg-background rounded-lg border overflow-auto" style={{ height: "700px" }}>
                {loadingFile ? (
                  <div className="flex items-center justify-center h-full">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : blobUrl ? (
                  <div className="flex items-center justify-center h-full p-4">
                    {invoice.files?.[0]?.file_type === "PDF" ? (
                      <iframe
                        src={blobUrl}
                        className="w-full h-full border-0"
                        style={{ transform: `scale(${zoom / 100})`, transformOrigin: "top center" }}
                      />
                    ) : (
                      <img
                        src={blobUrl}
                        alt="Invoice"
                        className="max-w-full h-auto"
                        style={{ transform: `scale(${zoom / 100})` }}
                      />
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                    <FileText className="h-16 w-16 mb-4" />
                    <p>No document available</p>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Extracted Data */}
            <Card>
              <div className="border-b p-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Invoice Data</h2>
                  <p className="text-sm text-muted-foreground">Extracted information</p>
                </div>
                {!isEditing ? (
                  <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                    <Edit2 className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setIsEditing(false)} disabled={saving}>
                      <X className="h-4 w-4 mr-2" />
                      Cancel
                    </Button>
                    <Button size="sm" onClick={handleSave} disabled={saving}>
                      {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                      Save
                    </Button>
                  </div>
                )}
              </div>
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium">Supplier Name</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <Input
                        value={formData.supplier_name}
                        onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                        disabled={!isEditing}
                        className="text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Invoice Date</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <Input
                        type="date"
                        value={formData.invoice_date}
                        onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })}
                        disabled={!isEditing}
                        className="text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Total Amount</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <Input
                        type="number"
                        step="0.01"
                        value={formData.total_amount}
                        onChange={(e) => setFormData({ ...formData, total_amount: e.target.value })}
                        disabled={!isEditing}
                        className="text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">VAT Amount</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <Input
                        type="number"
                        step="0.01"
                        value={formData.vat_amount}
                        onChange={(e) => setFormData({ ...formData, vat_amount: e.target.value })}
                        disabled={!isEditing}
                        className="text-sm"
                        placeholder="Optional"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Currency</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <Input
                        value={formData.currency}
                        onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                        disabled={!isEditing}
                        className="text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">AI Confidence</Label>
                    <div className="flex items-center gap-2 mt-2">
                      {confidence !== null ? (
                        <>
                          <div className="h-2 w-20 bg-muted rounded-full overflow-hidden">
                            <div className={`h-full ${getConfidenceColor(confidence)}`} style={{ width: `${confidence}%` }} />
                          </div>
                          <span className="text-sm text-muted-foreground">{confidence}%</span>
                        </>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* USALI Categories */}
                {invoice.usali_categories_summary && invoice.usali_categories_summary.length > 0 && (
                  <div className="pt-4 border-t">
                    <Label className="text-sm font-medium">USALI Categories</Label>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {invoice.usali_categories_summary.map((cat, idx) => (
                        <Badge key={idx} variant="secondary">
                          {cat}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>

            {/* Approval Actions */}
            <Card>
              <div className="border-b p-4">
                <h2 className="text-lg font-semibold">Approval Actions</h2>
              </div>
              <div className="p-4 space-y-4">
                <div>
                  <Label className="text-sm">Comment (Optional)</Label>
                  <Textarea
                    placeholder="Add a comment..."
                    value={approvalComment}
                    onChange={(e) => setApprovalComment(e.target.value)}
                    className="mt-1"
                    rows={2}
                  />
                </div>
                <div className="flex gap-2">
                  {canApprove && (
                    <Button
                      className="flex-1 bg-green-600 hover:bg-green-700"
                      onClick={() => handleStatusUpdate("APPROVED")}
                      disabled={updatingStatus}
                    >
                      {updatingStatus ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 mr-2" />
                      )}
                      Approve
                    </Button>
                  )}
                  {canReject && (
                    <Button
                      variant="destructive"
                      className="flex-1"
                      onClick={() => handleStatusUpdate("REJECTED")}
                      disabled={updatingStatus}
                    >
                      {updatingStatus ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <XCircle className="h-4 w-4 mr-2" />
                      )}
                      Reject
                    </Button>
                  )}
                  {canMarkPaid && (
                    <Button
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => handleStatusUpdate("PAID")}
                      disabled={updatingStatus}
                    >
                      {updatingStatus ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 mr-2" />
                      )}
                      Mark as Paid
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* Invoice Lines */}
        {lines.length > 0 && (
          <Card className="mb-6">
            <div className="border-b p-4">
              <h2 className="text-lg font-semibold">Invoice Lines</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium">Description</th>
                    <th className="px-4 py-3 text-right text-sm font-medium">Qty</th>
                    <th className="px-4 py-3 text-right text-sm font-medium">Unit Price</th>
                    <th className="px-4 py-3 text-right text-sm font-medium">Total</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Category</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {lines.map((line) => (
                    <tr key={line.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-sm">{line.description}</td>
                      <td className="px-4 py-3 text-sm text-right">{line.quantity}</td>
                      <td className="px-4 py-3 text-sm text-right">
                        {formatCurrency(line.unit_price, invoice.currency)}
                      </td>
                      <td className="px-4 py-3 text-sm text-right font-medium">
                        {formatCurrency(line.total_amount, invoice.currency)}
                      </td>
                      <td className="px-4 py-3">
                        {line.tenant_usali_category_name ? (
                          <Badge variant="secondary" className="text-xs">
                            {line.tenant_usali_category_name}
                          </Badge>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Linked Documents */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Linked POs */}
          <Card>
            <div className="border-b p-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Linked Purchase Orders</h2>
              <Badge variant="outline">{linkedPOs.length}</Badge>
            </div>
            <div className="p-4">
              {linkedPOs.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No linked purchase orders</p>
              ) : (
                <div className="space-y-3">
                  {linkedPOs.map((po) => (
                    <Link
                      key={po.id}
                      href={`/purchase-orders/${po.purchase_order_id}`}
                      className="block p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <LinkIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="font-mono text-sm">{po.po_number}</span>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {po.match_percentage ? `${po.match_percentage}% match` : "Linked"}
                        </Badge>
                      </div>
                      <div className="mt-2 text-sm text-muted-foreground">
                        {formatCurrency(po.total_amount, po.currency)} • {po.status}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Linked Contracts */}
          <Card>
            <div className="border-b p-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Linked Contracts</h2>
              <Badge variant="outline">{linkedContracts.length}</Badge>
            </div>
            <div className="p-4">
              {linkedContracts.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No linked contracts</p>
              ) : (
                <div className="space-y-3">
                  {linkedContracts.map((contract) => (
                    <Link
                      key={contract.id}
                      href={`/contracts/${contract.contract_id}`}
                      className="block p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <LinkIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium text-sm">{contract.vendor}</span>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {contract.match_percentage ? `${contract.match_percentage}% match` : "Linked"}
                        </Badge>
                      </div>
                      <div className="mt-2 text-sm text-muted-foreground">
                        {contract.amount} • {contract.billing_frequency}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Activity Log */}
        <Card>
          <div className="border-b p-4">
            <h2 className="text-lg font-semibold">Activity Log</h2>
          </div>
          <div className="p-4">
            {events.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No activity recorded</p>
            ) : (
              <div className="space-y-3 max-h-[300px] overflow-y-auto">
                {events.map((event) => (
                  <div key={event.id} className="flex items-start gap-3">
                    <div className="mt-1">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="font-medium text-sm">{event.user_name || "System"}</span>
                        <span className="text-sm text-muted-foreground">{event.description || event.event_type}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(event.created_at).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </main>
    </div>
  )
}
