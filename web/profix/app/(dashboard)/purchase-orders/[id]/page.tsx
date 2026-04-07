"use client"

import { use, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { DashboardHeader } from "@/components/dashboard-header"
import { PurchaseOrderDetailHeader } from "@/components/purchase-order-detail-header"
import { PurchaseOrderDetails } from "@/components/purchase-order-details"
import { PurchaseOrderLineItems } from "@/components/purchase-order-line-items"
import { PurchaseOrderApprovalWorkflow } from "@/components/purchase-order-approval-workflow"
import { PurchaseOrderLifecycleLog } from "@/components/purchase-order-lifecycle-log"
import { PurchaseOrderDocuments } from "@/components/purchase-order-documents"
import { PurchaseOrderLinkedInvoices } from "@/components/purchase-order-linked-invoices"
import { PurchaseOrderVendorInformation } from "@/components/purchase-order-vendor-information"
import { getPurchaseOrder } from "@/lib/api"

export default function PurchaseOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [isChecking, setIsChecking] = useState(true)

  useEffect(() => {
    async function checkPurchaseOrder() {
      try {
        setIsChecking(true)
        await getPurchaseOrder(Number(id))
        setIsChecking(false)
      } catch (err: any) {
        // If it's a 403 error (DRAFT PO), redirect to list with error message
        if (err?.status === 403 || err?.message?.includes("DRAFT") || err?.message?.includes("Cannot view")) {
          router.push("/purchase-orders?error=" + encodeURIComponent(err?.message || "Cannot view DRAFT purchase orders. Please submit the purchase order first."))
          return
        }
        // For other errors, still redirect but with generic message
        router.push("/purchase-orders?error=" + encodeURIComponent(err?.message || "Failed to load purchase order"))
      }
    }

    if (id) {
      checkPurchaseOrder()
    }
  }, [id, router])

  if (isChecking) {
    return (
      <div className="min-h-screen bg-muted/30">
        <DashboardHeader />
        <main className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center py-8">
            <p className="text-muted-foreground">Loading...</p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <DashboardHeader />

      <main className="container mx-auto px-4 py-8 space-y-6">
        <PurchaseOrderDetailHeader purchaseOrderId={id} />

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left Column - Main Content */}
          <div className="lg:col-span-2 space-y-6">
            <PurchaseOrderDetails purchaseOrderId={id} />
            <PurchaseOrderVendorInformation purchaseOrderId={id} />
            <PurchaseOrderLineItems purchaseOrderId={id} />
            <PurchaseOrderDocuments purchaseOrderId={id} />
            <PurchaseOrderLinkedInvoices purchaseOrderId={id} />
          </div>

          {/* Right Column - Sidebar */}
          <div className="space-y-6">
            <PurchaseOrderApprovalWorkflow purchaseOrderId={id} />
            <PurchaseOrderLifecycleLog purchaseOrderId={id} />
          </div>
        </div>
      </main>
    </div>
  )
}

