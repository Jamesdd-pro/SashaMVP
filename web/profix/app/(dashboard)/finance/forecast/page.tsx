import { DashboardHeader } from "@/components/dashboard-header"
import { ForecastAnalysis } from "@/components/forecast-analysis"

export default function ForecastPage() {
  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <div className="px-8 py-8 space-y-8 animate-in fade-in duration-500">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">Forecast</h1>
          <p className="text-muted-foreground text-lg">
            3, 6, and 12-month projections based on invoice data, occupancy, and RMS forecasts
          </p>
        </div>

        <ForecastAnalysis />
      </div>
    </div>
  )
}
