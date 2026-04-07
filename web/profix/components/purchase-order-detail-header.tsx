"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, FileText, Loader2 } from "lucide-react"
import Link from "next/link"
import { getPurchaseOrder, type PurchaseOrderResponse } from "@/lib/api"

interface PurchaseOrderDetailHeaderProps {
  purchaseOrderId: string
}

function getStatusBadgeVariant(status: PurchaseOrderResponse["status"]) {
  switch (status) {
    case "DRAFT":
      return "secondary"
    case "PENDING_APPROVAL":
      return "secondary"
    case "APPROVED":
      return "default"
    case "REJECTED":
      return "destructive"
    default:
      return "secondary"
  }
}

function getStatusLabel(status: PurchaseOrderResponse["status"]) {
  switch (status) {
    case "DRAFT":
      return "Draft"
    case "PENDING_APPROVAL":
      return "Pending Approval"
    case "APPROVED":
      return "Approved"
    case "REJECTED":
      return "Rejected"
    default:
      return "Unknown"
  }
}

function formatDate(dateString: string) {
  const date = new Date(dateString)
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
}

export function PurchaseOrderDetailHeader({ purchaseOrderId }: PurchaseOrderDetailHeaderProps) {
  const [po, setPo] = useState<PurchaseOrderResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadPurchaseOrder() {
      try {
        setLoading(true)
        setError(null)
        const data = await getPurchaseOrder(Number(purchaseOrderId))
        setPo(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load purchase order")
      } finally {
        setLoading(false)
      }
    }

    if (purchaseOrderId) {
      loadPurchaseOrder()
    }
  }, [purchaseOrderId])

  const handleExportPDF = () => {
    // TODO: Implement PDF export
    alert("PDF export functionality coming soon")
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/purchase-orders">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Purchase Orders
          </Link>
        </Button>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  if (error || !po) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/purchase-orders">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Purchase Orders
          </Link>
        </Button>
        <div className="text-center py-8">
          <p className="text-destructive">{error || "Purchase order not found"}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/purchase-orders">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Purchase Orders
        </Link>
      </Button>

      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Badge variant={getStatusBadgeVariant(po.status)} className="text-sm">
              {getStatusLabel(po.status)}
            </Badge>
          </div>
          <p className="text-2xl font-semibold text-foreground">
            {po.vendor_name || po.po_number || "Purchase Order"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={handleExportPDF}>
            <FileText className="h-4 w-4 mr-2" />
            Export PDF
          </Button>
        </div>
      </div>
    </div>
  )
}

