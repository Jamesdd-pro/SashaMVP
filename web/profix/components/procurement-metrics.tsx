"use client"

import { Card } from "@/components/ui/card"
import { ShoppingCart, DollarSign, TrendingUp, Users } from "lucide-react"
import { useEffect, useState } from "react"

const stats = [
  {
    label: "Total Monthly Spend",
    value: 38500,
    change: "+2.8% vs last month",
    icon: DollarSign,
    gradient: "from-orange-500/20 to-orange-500/5",
    iconColor: "text-orange-600",
    prefix: "$",
    suffix: "",
    decimals: 0,
  },
  {
    label: "Food Cost Per Guest",
    value: 24.3,
    change: "Target: $25.00",
    icon: Users,
    gradient: "from-amber-500/20 to-amber-500/5",
    iconColor: "text-amber-600",
    prefix: "$",
    suffix: "",
    decimals: 2,
  },
  {
    label: "Active Suppliers",
    value: 12,
    change: "3 new this month",
    icon: ShoppingCart,
    gradient: "from-orange-500/20 to-orange-500/5",
    iconColor: "text-orange-600",
    prefix: "",
    suffix: "",
    decimals: 0,
  },
  {
    label: "Cost Savings",
    value: 2400,
    change: "vs previous suppliers",
    icon: TrendingUp,
    gradient: "from-amber-500/20 to-amber-500/5",
    iconColor: "text-amber-600",
    prefix: "$",
    suffix: "",
    decimals: 0,
  },
]

function AnimatedCounter({
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
}: {
  value: number
  prefix?: string
  suffix?: string
  decimals?: number
}) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const duration = 1000
    const steps = 60
    const increment = value / steps
    let current = 0

    const timer = setInterval(() => {
      current += increment
      if (current >= value) {
        setCount(value)
        clearInterval(timer)
      } else {
        setCount(current)
      }
    }, duration / steps)

    return () => clearInterval(timer)
  }, [value])

  const formattedValue = decimals > 0 ? count.toFixed(decimals) : Math.floor(count).toLocaleString()

  return (
    <span>
      {prefix}
      {formattedValue}
      {suffix}
    </span>
  )
}

export function ProcurementMetrics() {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon
          return (
            <Card
              key={stat.label}
              className="group relative overflow-hidden border-border/50 bg-card shadow-sm hover:shadow-md transition-all duration-300 animate-in fade-in slide-in-from-bottom-4"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${stat.gradient} opacity-50`} />

              <div className="relative p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className={`rounded-xl bg-background/80 p-2 ${stat.iconColor} shadow-sm`}>
                    <Icon className="h-4 w-4" strokeWidth={2} />
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
                  <p className="text-3xl font-bold tracking-tight text-foreground">
                    <AnimatedCounter
                      value={stat.value}
                      prefix={stat.prefix}
                      suffix={stat.suffix}
                      decimals={stat.decimals}
                    />
                  </p>
                  <p className="text-xs text-muted-foreground font-medium">{stat.change}</p>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/50 bg-card shadow-sm">
          <div className="p-6 space-y-4">
            <h3 className="text-xl font-bold tracking-tight text-foreground">Spend by Category</h3>
            <div className="space-y-3">
              {[
                { category: "Food & Beverage", spend: 18200, percentage: 47 },
                { category: "Housekeeping Supplies", spend: 8400, percentage: 22 },
                { category: "Maintenance & Repairs", spend: 6300, percentage: 16 },
                { category: "Guest Amenities", spend: 3800, percentage: 10 },
                { category: "Office Supplies", spend: 1800, percentage: 5 },
              ].map((item) => (
                <div key={item.category} className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                  <div className="space-y-1">
                    <p className="font-medium text-foreground">{item.category}</p>
                    <p className="text-xs text-muted-foreground">{item.percentage}% of total spend</p>
                  </div>
                  <p className="text-lg font-bold text-foreground">€{item.spend.toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card className="border-border/50 bg-card shadow-sm">
          <div className="p-6 space-y-4">
            <h3 className="text-xl font-bold tracking-tight text-foreground">Top Suppliers</h3>
            <div className="space-y-3">
              {[
                { supplier: "Fresh Foods Distributors", spend: 12400, change: "-2.1%" },
                { supplier: "Linen Supply Co.", spend: 6800, change: "+1.5%" },
                { supplier: "Maintenance Pro Services", spend: 5200, change: "+8.3%" },
                { supplier: "Guest Amenities Plus", spend: 3800, change: "-0.5%" },
                { supplier: "Office Depot", spend: 1800, change: "+3.2%" },
              ].map((item) => (
                <div key={item.supplier} className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                  <div className="space-y-1">
                    <p className="font-medium text-foreground">{item.supplier}</p>
                    <p className="text-xs text-muted-foreground">
                      <span className={item.change.startsWith("+") ? "text-warning" : "text-success"}>
                        {item.change}
                      </span>{" "}
                      vs last month
                    </p>
                  </div>
                  <p className="text-lg font-bold text-foreground">€{item.spend.toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
