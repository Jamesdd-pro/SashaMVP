import { DashboardHeader } from "@/components/dashboard-header"
import { PLStatement } from "@/components/pl-statement"

export default function PLPage() {
  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <div className="px-8 py-8 space-y-8 animate-in fade-in duration-500">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">Profit & Loss</h1>
          <p className="text-muted-foreground text-lg">
            USALI-formatted P&L statement with actual vs. budget variance analysis
          </p>
        </div>

        <PLStatement />
      </div>
    </div>
  )
}
