"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Loader2 } from "lucide-react"
import { getPurchaseOrder, type PurchaseOrderResponse } from "@/lib/api"

interface PurchaseOrderLineItemsProps {
  purchaseOrderId: string
}

interface LineItem {
  itemNumber?: string
  description: string
  quantity: number
  unitPrice: number
  total: number
}

function formatCurrency(amount: number, currency: string = "EUR") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function PurchaseOrderLineItems({ purchaseOrderId }: PurchaseOrderLineItemsProps) {
  const [po, setPo] = useState<PurchaseOrderResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [lineItems, setLineItems] = useState<LineItem[]>([])

  useEffect(() => {
    async function loadPurchaseOrder() {
      try {
        setLoading(true)
        const data = await getPurchaseOrder(Number(purchaseOrderId))
        setPo(data)
        
        // Extract line items from items JSON
        if (data.items && typeof data.items === 'object') {
          let items: LineItem[] = []
          if (Array.isArray(data.items)) {
            items = data.items
          } else if (data.items.lineItems && Array.isArray(data.items.lineItems)) {
            items = data.items.lineItems
          }
          setLineItems(items)
        }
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
      <h2 className="text-lg font-semibold text-foreground mb-4 pb-2.5 border-b">Line Items</h2>
      {lineItems.length === 0 ? (
        <div className="mt-[10px]">
          <p className="text-sm text-muted-foreground">No line items found</p>
        </div>
      ) : (
        <div className="mt-[10px]">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Description</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Category</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Qty</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Unit Price</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">Total</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((item, index) => (
                  <tr key={index} className="border-b">
                    <td className="py-3 px-4 text-sm text-foreground">{item.description || "N/A"}</td>
                    <td className="py-3 px-4 text-sm text-muted-foreground">{po.category || "N/A"}</td>
                    <td className="py-3 px-4 text-sm text-foreground text-right">{item.quantity || 0}</td>
                    <td className="py-3 px-4 text-sm text-foreground text-right">
                      {formatCurrency(item.unitPrice || 0, po.currency || "EUR")}
                    </td>
                    <td className="py-3 px-4 text-sm font-medium text-foreground text-right">
                      {formatCurrency(item.total || 0, po.currency || "EUR")}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className="py-3 px-4 text-sm font-semibold text-foreground text-right">
                    Total
                  </td>
                  <td className="py-3 px-4 text-sm font-semibold text-foreground text-right">
                    {formatCurrency(totalAmount, po.currency || "EUR")}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </Card>
  )
}



