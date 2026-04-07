"use client"

import { use } from "react"
import { DashboardHeader } from "@/components/dashboard-header"
import { InvoiceReviewHeader } from "@/components/invoice-review-header"
import { InvoicePreview } from "@/components/invoice-preview"
import { InvoiceReviewData } from "@/components/invoice-review-data"
import { AIReasoningReview } from "@/components/ai-reasoning-review"
import { InvoiceReviewActions } from "@/components/invoice-review-actions"

export default function InvoiceReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  
  return (
    <div className="min-h-screen bg-muted/30">
      <DashboardHeader />

      <main className="container mx-auto px-4 py-8 space-y-6">
        <InvoiceReviewHeader invoiceId={id} />

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left Panel: Invoice Preview */}
          <div className="space-y-6">
            <InvoicePreview invoiceId={id} />
          </div>

          {/* Right Panel: Review Data and Actions */}
          <div className="space-y-6">
            <InvoiceReviewData />
            <AIReasoningReview />
            <InvoiceReviewActions />
          </div>
        </div>
      </main>
    </div>
  )
}
