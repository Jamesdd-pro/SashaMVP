"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowDownCircle, ArrowUpCircle, DollarSign, TrendingUp } from "lucide-react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
  ReferenceLine,
  ReferenceArea,
} from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"

const cashflowData = {
  openingBalance: 1103500,
  inflows: [
    { category: "Room Revenue", amount: 1250000 },
    { category: "F&B Revenue", amount: 485000 },
    { category: "Other Revenue", amount: 125000 },
  ],
  outflows: [
    { category: "Operating Expenses", amount: 617500 },
    { category: "Administrative", amount: 186000 },
    { category: "Sales & Marketing", amount: 111600 },
    { category: "Property Maintenance", amount: 93000 },
    { category: "Utilities", amount: 74400 },
    { category: "Fixed Charges", amount: 148800 },
    { category: "Payroll", amount: 385000 },
  ],
  closingBalance: 1245800,
}

const cashflowTrendData = [
  { month: "Jun", historicalBalance: 985000, forecastBalance: null },
  { month: "Jul", historicalBalance: 1025000, forecastBalance: null },
  { month: "Aug", historicalBalance: 1068000, forecastBalance: null },
  { month: "Sep", historicalBalance: 1095000, forecastBalance: null },
  { month: "Oct", historicalBalance: 1103500, forecastBalance: null },
  { month: "Nov", historicalBalance: 1245800, forecastBalance: 1245800 }, // Connection point
  { month: "Dec", historicalBalance: null, forecastBalance: 1320000 },
  { month: "Jan", historicalBalance: null, forecastBalance: 1385000 },
  { month: "Feb", historicalBalance: null, forecastBalance: 1450000 },
]

export function CashflowAnalysis() {
  const totalInflows = cashflowData.inflows.reduce((sum, item) => sum + item.amount, 0)
  const totalOutflows = cashflowData.outflows.reduce((sum, item) => sum + item.amount, 0)
  const netFlow = totalInflows - totalOutflows

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-6 md:grid-cols-4">
        <Card className="border bg-card shadow-sm hover:shadow-md transition-all duration-300">
          <div className="p-4">
            <div className="flex items-start justify-between mb-3">
              <div className="text-primary">
                <DollarSign className="h-4 w-4" strokeWidth={2} />
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Opening Balance</p>
              <p className="text-3xl font-bold tracking-tight font-mono">
                €{cashflowData.openingBalance.toLocaleString()}
              </p>
            </div>
          </div>
        </Card>

        <Card className="border bg-card shadow-sm hover:shadow-md transition-all duration-300">
          <div className="p-4">
            <div className="flex items-start justify-between mb-3">
              <div className="text-success">
                <ArrowDownCircle className="h-4 w-4" strokeWidth={2} />
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Inflows</p>
              <p className="text-3xl font-bold tracking-tight font-mono text-success">
                €{totalInflows.toLocaleString()}
              </p>
            </div>
          </div>
        </Card>

        <Card className="border bg-card shadow-sm hover:shadow-md transition-all duration-300">
          <div className="p-4">
            <div className="flex items-start justify-between mb-3">
              <div className="text-destructive">
                <ArrowUpCircle className="h-4 w-4" strokeWidth={2} />
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Outflows</p>
              <p className="text-3xl font-bold tracking-tight font-mono text-destructive">
                €{totalOutflows.toLocaleString()}
              </p>
            </div>
          </div>
        </Card>

        <Card className="border bg-card shadow-sm hover:shadow-md transition-all duration-300">
          <div className="p-4">
            <div className="flex items-start justify-between mb-3">
              <div className="text-primary">
                <DollarSign className="h-4 w-4" strokeWidth={2} />
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Closing Balance</p>
              <p className="text-3xl font-bold tracking-tight font-mono">
                €{cashflowData.closingBalance.toLocaleString()}
              </p>
              <Badge variant="default" className="bg-green-500/10 text-green-600 hover:bg-green-500/20 text-xs">
                +€{netFlow.toLocaleString()}
              </Badge>
            </div>
          </div>
        </Card>
      </div>

      {/* Cashflow Trend */}
      <Card className="border bg-card shadow-sm">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="text-primary">
              <TrendingUp className="h-5 w-5" strokeWidth={2} />
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-semibold">Cashflow Trend</h2>
              <p className="text-sm text-muted-foreground">
                Historical performance (Jun-Nov) → Forecast growth (Nov-Feb)
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="default" className="bg-primary text-primary-foreground gap-2">
                <div className="w-3 h-3 rounded-full bg-white" />
                Historical
              </Badge>
              <Badge variant="outline" className="border-amber-500 text-amber-600 gap-2">
                <div className="w-3 h-3 rounded-full bg-amber-500" />
                Forecast
              </Badge>
            </div>
          </div>

          <ChartContainer
            config={{
              historicalBalance: {
                label: "Historical Balance",
                color: "hsl(var(--primary))",
              },
              forecastBalance: {
                label: "Forecast Balance",
                color: "hsl(45, 93%, 47%)",
              },
            }}
            className="h-[350px] w-full"
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cashflowTrendData} margin={{ top: 30, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="colorForecast" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(45, 93%, 47%)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(45, 93%, 47%)" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" className="text-xs" />
                <YAxis className="text-xs" tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, name) => {
                        const label = name === "historicalBalance" ? "Historical" : "Forecast"
                        return [`$€{Number(value).toLocaleString()}`, label]
                      }}
                    />
                  }
                />
                <ReferenceArea x1="Nov" x2="Feb" fill="hsl(45, 93%, 47%)" fillOpacity={0.08} />
                <ReferenceLine
                  x="Nov"
                  stroke="hsl(var(--muted-foreground))"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  label={{
                    value: "← Current",
                    position: "top",
                    fill: "hsl(var(--muted-foreground))",
                    fontSize: 12,
                    offset: 10,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="historicalBalance"
                  stroke="hsl(var(--primary))"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorBalance)"
                  connectNulls={false}
                />
                <Area
                  type="monotone"
                  dataKey="forecastBalance"
                  stroke="hsl(45, 93%, 47%)"
                  strokeWidth={3}
                  strokeDasharray="8 4"
                  fillOpacity={1}
                  fill="url(#colorForecast)"
                  connectNulls={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartContainer>
        </div>
      </Card>

      {/* Detailed Cashflow */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Inflows */}
        <Card className="border bg-card shadow-sm">
          <div className="p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="text-success">
                <ArrowDownCircle className="h-5 w-5" strokeWidth={2} />
              </div>
              <div>
                <h2 className="text-xl font-semibold">Cash Inflows</h2>
                <p className="text-sm text-muted-foreground">Revenue received during the month</p>
              </div>
            </div>

            <div className="space-y-3">
              {cashflowData.inflows.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center py-3 border-b border-border/30">
                  <span className="text-sm text-muted-foreground">{item.category}</span>
                  <span className="text-sm font-mono font-semibold text-success">+€{item.amount.toLocaleString()}</span>
                </div>
              ))}
              <div className="flex justify-between items-center py-3 font-semibold bg-success/5 px-3 rounded-lg mt-4">
                <span className="text-sm">Total Inflows</span>
                <span className="text-lg font-mono text-success">+€{totalInflows.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </Card>

        {/* Outflows */}
        <Card className="border bg-card shadow-sm">
          <div className="p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="text-destructive">
                <ArrowUpCircle className="h-5 w-5" strokeWidth={2} />
              </div>
              <div>
                <h2 className="text-xl font-semibold">Cash Outflows</h2>
                <p className="text-sm text-muted-foreground">Expenses paid during the month</p>
              </div>
            </div>

            <div className="space-y-3">
              {cashflowData.outflows.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center py-3 border-b border-border/30">
                  <span className="text-sm text-muted-foreground">{item.category}</span>
                  <span className="text-sm font-mono font-semibold text-destructive">
                    -€{item.amount.toLocaleString()}
                  </span>
                </div>
              ))}
              <div className="flex justify-between items-center py-3 font-semibold bg-destructive/5 px-3 rounded-lg mt-4">
                <span className="text-sm">Total Outflows</span>
                <span className="text-lg font-mono text-destructive">-€{totalOutflows.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Net Flow Summary */}
      <Card className="border bg-card shadow-sm border-2 border-primary/20">
        <div className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold mb-1">Net Cashflow</h3>
              <p className="text-sm text-muted-foreground">
                Opening: €{cashflowData.openingBalance.toLocaleString()} → Closing: $
                {cashflowData.closingBalance.toLocaleString()}
              </p>
            </div>
            <div className="text-right">
              <p className="text-4xl font-bold font-mono text-success">+€{netFlow.toLocaleString()}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {((netFlow / cashflowData.openingBalance) * 100).toFixed(1)}% increase
              </p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}
