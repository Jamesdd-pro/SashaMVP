import { DashboardHeader } from "@/components/dashboard-header"
import { CashflowAnalysis } from "@/components/cashflow-analysis"

export default function CashflowPage() {
  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <div className="px-8 py-8 space-y-8 animate-in fade-in duration-500">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">Cashflow</h1>
          <p className="text-muted-foreground text-lg">
            Opening and closing balances with inflows and outflows affecting liquidity
          </p>
        </div>

        <CashflowAnalysis />
      </div>
    </div>
  )
}
