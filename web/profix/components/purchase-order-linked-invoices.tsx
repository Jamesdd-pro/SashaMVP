"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FileText, Loader2, X, Link as LinkIcon } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  getLinkedInvoices,
  linkInvoice,
  unlinkInvoice,
  getInvoices,
  getPurchaseOrder,
  type InvoiceResponse,
  type LinkedInvoiceResponse,
} from "@/lib/api"

interface PurchaseOrderLinkedInvoicesProps {
  purchaseOrderId: string
}


function formatDate(dateString: string | null): string {
  if (!dateString) return "N/A"
  const date = new Date(dateString)
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
}

function formatCurrency(amount: number | null, currency: string = "EUR"): string {
  if (amount === null) return "N/A"
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

function getStatusColor(status: string | null): string {
  if (!status) return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200"
  const statusLower = status.toLowerCase()
  if (statusLower === "approved") return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
  if (statusLower === "rejected") return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
  if (statusLower === "review") return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
  return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200"
}

export function PurchaseOrderLinkedInvoices({ purchaseOrderId }: PurchaseOrderLinkedInvoicesProps) {
  const [linkedInvoices, setLinkedInvoices] = useState<LinkedInvoiceResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [availableInvoices, setAvailableInvoices] = useState<InvoiceResponse[]>([])
  const [showLinkDialog, setShowLinkDialog] = useState(false)
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null)
  const [linking, setLinking] = useState(false)
  const [tenantId, setTenantId] = useState<number | null>(null)
  const [poStatus, setPoStatus] = useState<string | null>(null)

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true)
        const [linkedData, poData] = await Promise.all([
          getLinkedInvoices(Number(purchaseOrderId)),
          getPurchaseOrder(Number(purchaseOrderId))
        ])
        setLinkedInvoices(linkedData)
        setTenantId(poData.tenant_id)
        setPoStatus(poData.status)
      } catch (err) {
        console.error("Error loading linked invoices:", err)
      } finally {
        setLoading(false)
      }
    }

    if (purchaseOrderId) {
      loadData()
    }
  }, [purchaseOrderId])

  const handleUnlink = async (invoiceId: number) => {
    if (!confirm("Are you sure you want to unlink this invoice?")) {
      return
    }

    try {
      await unlinkInvoice(Number(purchaseOrderId), invoiceId)
      setLinkedInvoices(linkedInvoices.filter((li) => li.invoice_id !== invoiceId))
      
      // Dispatch event to notify other components (e.g., vendor information)
      window.dispatchEvent(new CustomEvent("purchaseOrderInvoicesUpdated", {
        detail: { purchaseOrderId: Number(purchaseOrderId) }
      }))
      
      // Dispatch event to notify lifecycle log to refresh
      window.dispatchEvent(new CustomEvent("purchaseOrderUpdated", {
        detail: { purchaseOrderId: Number(purchaseOrderId) }
      }))
    } catch (err) {
      console.error("Error unlinking invoice:", err)
      alert("Failed to unlink invoice. Please try again.")
    }
  }

  const handleLink = async () => {
    if (!selectedInvoiceId) return

    try {
      setLinking(true)
      await linkInvoice(Number(purchaseOrderId), {
        invoice_id: selectedInvoiceId,
        match_percentage: null,
      })
      
      // Reload linked invoices
      const data = await getLinkedInvoices(Number(purchaseOrderId))
      setLinkedInvoices(data)
      setShowLinkDialog(false)
      setSelectedInvoiceId(null)
      
      // Dispatch event to notify other components (e.g., vendor information)
      window.dispatchEvent(new CustomEvent("purchaseOrderInvoicesUpdated", {
        detail: { purchaseOrderId: Number(purchaseOrderId) }
      }))
      
      // Dispatch event to notify lifecycle log to refresh
      window.dispatchEvent(new CustomEvent("purchaseOrderUpdated", {
        detail: { purchaseOrderId: Number(purchaseOrderId) }
      }))
    } catch (err) {
      console.error("Error linking invoice:", err)
      alert("Failed to link invoice. Please try again.")
    } finally {
      setLinking(false)
    }
  }

  const loadAvailableInvoices = async () => {
    if (!tenantId) return
    
    try {
      const invoices = await getInvoices(tenantId)
      // Filter out already linked invoices and only show APPROVED or PAID invoices
      const linkedInvoiceIds = new Set(linkedInvoices.map(li => li.invoice_id))
      const available = invoices.filter(inv => 
        !linkedInvoiceIds.has(inv.id) && 
        (inv.status === "APPROVED" || inv.status === "PAID")
      )
      setAvailableInvoices(available)
    } catch (err) {
      console.error("Error loading available invoices:", err)
    }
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
        <h3 className="text-lg font-semibold">Linked Invoices</h3>
        {poStatus !== "REJECTED" && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setShowLinkDialog(true)
              loadAvailableInvoices()
            }}
            className="gap-2"
          >
            <LinkIcon className="h-4 w-4" />
            Link Invoice
          </Button>
        )}
      </div>

      <div className="mt-[10px] space-y-3">
        {linkedInvoices.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No linked invoices</p>
          </div>
        ) : (
          linkedInvoices.map((linkedInvoice) => {
            // Format invoice number as INV-YYYY-XXX
            const invoiceDate = linkedInvoice.invoice_date ? new Date(linkedInvoice.invoice_date) : new Date()
            const year = invoiceDate.getFullYear()
            const invoiceNumber = linkedInvoice.invoice_number || `INV-${year}-${linkedInvoice.invoice_id.toString().padStart(3, "0")}`
            
            return (
              <div
                key={linkedInvoice.id}
                className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm p-4 flex items-center justify-between gap-4"
              >
                {/* Left Section: Icon + Invoice Details - Clickable */}
                <Link 
                  href={`/invoices/${linkedInvoice.invoice_id}`}
                  className="flex items-center gap-3 flex-1 min-w-0 hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <FileText className="h-5 w-5 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-semibold text-sm text-gray-900 dark:text-gray-100 truncate">
                        {invoiceNumber}
                      </p>
                      {linkedInvoice.match_percentage !== null && (
                        <Badge className="text-xs font-semibold bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 border-0 px-2 py-0.5 rounded-full">
                          {Math.round(linkedInvoice.match_percentage)}% match
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {formatDate(linkedInvoice.invoice_date)}
                    </p>
                  </div>
                </Link>

                {/* Right Section: Amount + Status + Unlink Button */}
                <div className="flex items-center gap-3 flex-shrink-0">
                  <p className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                    {formatCurrency(linkedInvoice.invoice_amount, linkedInvoice.invoice_currency || "EUR")}
                  </p>
                  {linkedInvoice.invoice_status && (
                    <Badge className={`text-xs font-semibold border-0 px-2 py-0.5 rounded-full ${getStatusColor(linkedInvoice.invoice_status)}`}>
                      {linkedInvoice.invoice_status.charAt(0).toUpperCase() + linkedInvoice.invoice_status.slice(1).toUpperCase()}
                    </Badge>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      handleUnlink(linkedInvoice.invoice_id)
                    }}
                    className="h-8 w-8 p-0 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                    title="Unlink invoice"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )
          })
        )}
      </div>

      <Dialog open={showLinkDialog} onOpenChange={setShowLinkDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Link Invoice</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Select Invoice</label>
              <Select
                value={selectedInvoiceId?.toString() || ""}
                onValueChange={(value) => setSelectedInvoiceId(Number(value))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select an invoice..." />
                </SelectTrigger>
                <SelectContent>
                  {availableInvoices.length === 0 ? (
                    <div className="px-2 py-1.5 text-sm text-muted-foreground">
                      No reviewed invoices available
                    </div>
                  ) : (
                    availableInvoices.map((invoice) => (
                      <SelectItem key={invoice.id} value={invoice.id.toString()}>
                        INV-{invoice.id.toString().padStart(6, "0")} - {formatCurrency(invoice.total_amount, invoice.currency || "EUR")} - {formatDate(invoice.invoice_date)}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowLinkDialog(false)
                  setSelectedInvoiceId(null)
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleLink}
                disabled={!selectedInvoiceId || linking || availableInvoices.length === 0}
              >
                {linking ? "Linking..." : "Link"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}



