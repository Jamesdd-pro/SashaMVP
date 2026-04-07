import { DashboardHeader } from "@/components/dashboard-header"
import { LowConfidenceHeader } from "@/components/low-confidence-header"
import { LowConfidenceFilters } from "@/components/low-confidence-filters"
import { LowConfidenceTable } from "@/components/low-confidence-table"

export default function NeedsReviewPage() {
  return (
    <div className="min-h-screen bg-muted/30">
      <DashboardHeader />

      <main className="container mx-auto px-4 py-8 space-y-6">
        <LowConfidenceHeader />
        <LowConfidenceFilters />
        <LowConfidenceTable />
      </main>
    </div>
  )
}
