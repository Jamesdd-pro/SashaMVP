import { DashboardHeader } from "@/components/dashboard-header"
import { UtilitiesMetrics } from "@/components/utilities-metrics"

export default function UtilitiesPage() {
  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <div className="px-8 py-8 space-y-8 animate-in fade-in duration-500">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">Utilities</h1>
          <p className="text-muted-foreground text-lg">Utility consumption and cost trends per occupied room</p>
        </div>

        <UtilitiesMetrics />
      </div>
    </div>
  )
}
