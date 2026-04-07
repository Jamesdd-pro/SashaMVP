"use client"

import { DashboardHeader } from "@/components/dashboard-header"
import { CreatePurchaseOrderForm } from "@/components/create-purchase-order-form"

export default function CreatePurchaseOrderPage() {
  return (
    <div className="min-h-screen bg-muted/30">
      <DashboardHeader />

      <main className="container mx-auto px-4 py-8 space-y-6">
        <CreatePurchaseOrderForm />
      </main>
    </div>
  )
}
