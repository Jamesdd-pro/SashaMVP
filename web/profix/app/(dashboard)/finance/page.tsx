import { DashboardHeader } from "@/components/dashboard-header"
import { Card } from "@/components/ui/card"
import { TrendingUp, DollarSign, Calendar } from "lucide-react"
import Link from "next/link"

export default function FinancePage() {
  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <div className="px-8 py-8 space-y-8 animate-in fade-in duration-500">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">Finance</h1>
          <p className="text-muted-foreground text-lg">
            Comprehensive financial analysis and forecasting based on invoice data, occupancy, and revenue management
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <Link href="/finance/pl">
            <Card className="p-6 hover:shadow-lg transition-all duration-300 hover:scale-[1.02] cursor-pointer border-border/50 bg-card/50 backdrop-blur">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-primary/10">
                  <TrendingUp className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">P&L</h3>
                  <p className="text-sm text-muted-foreground">Profit & Loss Statement</p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Net Profit</span>
                  <span className="font-mono font-semibold text-green-600">$284,500</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">vs Budget</span>
                  <span className="font-mono text-green-600">+8.2%</span>
                </div>
              </div>
            </Card>
          </Link>

          <Link href="/finance/cashflow">
            <Card className="p-6 hover:shadow-lg transition-all duration-300 hover:scale-[1.02] cursor-pointer border-border/50 bg-card/50 backdrop-blur">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-primary/10">
                  <DollarSign className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">Cashflow</h3>
                  <p className="text-sm text-muted-foreground">Liquidity Analysis</p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Closing Balance</span>
                  <span className="font-mono font-semibold">$1,245,800</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Net Flow</span>
                  <span className="font-mono text-green-600">+$142,300</span>
                </div>
              </div>
            </Card>
          </Link>

          <Link href="/finance/forecast">
            <Card className="p-6 hover:shadow-lg transition-all duration-300 hover:scale-[1.02] cursor-pointer border-border/50 bg-card/50 backdrop-blur">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-primary/10">
                  <Calendar className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">Forecast</h3>
                  <p className="text-sm text-muted-foreground">Future Projections</p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">12-Month Outlook</span>
                  <span className="font-mono font-semibold text-green-600">Positive</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Projected Growth</span>
                  <span className="font-mono text-green-600">+12.5%</span>
                </div>
              </div>
            </Card>
          </Link>
        </div>
      </div>
    </div>
  )
}
