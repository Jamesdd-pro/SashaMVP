"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { User, Calendar, DollarSign, FileText, Package, Loader2 } from "lucide-react"
import { getPurchaseOrder, getPurchaseOrderFiles, type PurchaseOrderResponse } from "@/lib/api"

interface PurchaseOrderDetailsProps {
  purchaseOrderId: string
}

function formatDate(dateString: string) {
  const date = new Date(dateString)
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
}

function formatCurrency(amount: number, currency: string = "EUR") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function PurchaseOrderDetails({ purchaseOrderId }: PurchaseOrderDetailsProps) {
  const [po, setPo] = useState<PurchaseOrderResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [filesCount, setFilesCount] = useState(0)

  useEffect(() => {
    async function loadPurchaseOrder() {
      try {
        setLoading(true)
        const [poData, filesData] = await Promise.all([
          getPurchaseOrder(Number(purchaseOrderId)),
          getPurchaseOrderFiles(Number(purchaseOrderId)).catch(() => [])
        ])
        setPo(poData)
        setFilesCount(filesData.length)
      } catch (err) {
        console.error("Error loading purchase order:", err)
      } finally {
        setLoading(false)
      }
    }

    if (purchaseOrderId) {
      loadPurchaseOrder()
    }
  }, [purchaseOrderId])

  if (loading) {
    return (
      <Card className="p-6 gap-0">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (!po) {
    return (
      <Card className="p-6 gap-0">
        <p className="text-destructive">Purchase order not found</p>
      </Card>
    )
  }

  const totalAmount = typeof po.total_amount === 'number' 
    ? po.total_amount 
    : parseFloat(String(po.total_amount)) || 0

  return (
    <Card className="p-6 gap-0">
      <h2 className="text-lg font-semibold text-foreground mb-4 pb-2.5 border-b">Purchase Order Details</h2>
      <div className="grid gap-4 md:grid-cols-2 mt-[10px]">
        <div className="flex items-start gap-3">
          <User className="h-5 w-5 text-muted-foreground mt-0.5" />
          <div>
            <p className="text-sm text-muted-foreground">Requester</p>
            <p className="text-sm font-medium text-foreground">
              {po.ship_to_contact_name || "N/A"}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
          <div>
            <p className="text-sm text-muted-foreground">Order Date</p>
            <p className="text-sm font-medium text-foreground">
              {formatDate(po.order_date)}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <DollarSign className="h-5 w-5 text-muted-foreground mt-0.5" />
          <div>
            <p className="text-sm text-muted-foreground">Cost Period</p>
            <p className="text-sm font-medium text-foreground">
              {formatDate(po.order_date)}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Package className="h-5 w-5 text-muted-foreground mt-0.5" />
          <div>
            <p className="text-sm text-muted-foreground">Total Cost</p>
            <p className="text-sm font-medium text-foreground">
              {formatCurrency(totalAmount, po.currency || "EUR")}
            </p>
          </div>
        </div>
      </div>

      {po.notes && (
        <div className="mt-4 pt-4 border-t">
          <p className="text-sm text-muted-foreground mb-2">Notes</p>
          <p className="text-sm text-foreground">{po.notes}</p>
        </div>
      )}

      <div className="mt-4 pt-4 border-t">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Attachments</p>
          <Badge variant="secondary" className="ml-2">
            {filesCount} {filesCount === 1 ? "file" : "files"}
          </Badge>
        </div>
      </div>
    </Card>
  )
}



