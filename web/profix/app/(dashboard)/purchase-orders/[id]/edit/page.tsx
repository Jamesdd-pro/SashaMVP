"use client"

import { use } from "react"
import { CreatePurchaseOrderForm } from "@/components/create-purchase-order-form"
import { DashboardHeader } from "@/components/dashboard-header"

export default function EditPurchaseOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const purchaseOrderId = parseInt(id, 10)

  if (isNaN(purchaseOrderId)) {
    return (
      <div className="min-h-screen bg-muted/30">
        <DashboardHeader />
        <main className="container mx-auto px-4 py-8">
          <p className="text-destructive">Invalid purchase order ID</p>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <DashboardHeader />

      <main className="container mx-auto px-4 py-8 space-y-6">
        <CreatePurchaseOrderForm purchaseOrderId={purchaseOrderId} />
      </main>
    </div>
  )
}



