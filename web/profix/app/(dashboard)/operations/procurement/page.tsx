import { DashboardHeader } from "@/components/dashboard-header"
import { ProcurementMetrics } from "@/components/procurement-metrics"

export default function ProcurementPage() {
  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <div className="px-8 py-8 space-y-8 animate-in fade-in duration-500">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">Procurement</h1>
          <p className="text-muted-foreground text-lg">
            Purchasing analysis, supplier comparisons, and cost per guest metrics
          </p>
        </div>

        <ProcurementMetrics />
      </div>
    </div>
  )
}
