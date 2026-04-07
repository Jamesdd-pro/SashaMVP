"use client"

import { Card } from "@/components/ui/card"
import { Users, DollarSign } from "lucide-react"
import { useEffect, useState } from "react"

const stats = [
  {
    label: "Total Labor Cost",
    value: 45200,
    change: "+3.2% vs last month",
    icon: DollarSign,
    gradient: "from-blue-500/20 to-blue-500/5",
    iconColor: "text-blue-600",
    prefix: "$",
    suffix: "",
    decimals: 0,
  },
  {
    label: "Labor Cost Per Occupied Room",
    value: 28.5,
    change: "-1.5% vs last month",
    icon: Users,
    gradient: "from-blue-500/20 to-blue-500/5",
    iconColor: "text-blue-600",
    prefix: "$",
    suffix: "",
    decimals: 2,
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

export function LaborMetrics() {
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

      <Card className="border-border/50 bg-card shadow-sm">
        <div className="p-6 space-y-4">
          <h3 className="text-xl font-bold tracking-tight text-foreground">Labor Cost by Department</h3>
          <div className="space-y-3">
            {[
              { dept: "Front Office", cost: 12800, percentage: 28, rooms: 1585 },
              { dept: "Housekeeping", cost: 15600, percentage: 35, rooms: 1585 },
              { dept: "Food & Beverage", cost: 9200, percentage: 20, rooms: 1585 },
              { dept: "Maintenance", cost: 4800, percentage: 11, rooms: 1585 },
              { dept: "Administration", cost: 2800, percentage: 6, rooms: 1585 },
            ].map((item) => (
              <div key={item.dept} className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                <div className="space-y-1">
                  <p className="font-medium text-foreground">{item.dept}</p>
                  <p className="text-sm text-muted-foreground">
                    ${(item.cost / item.rooms).toFixed(2)} per occupied room
                  </p>
                </div>
                <div className="text-right space-y-1">
                  <p className="text-lg font-bold text-foreground">€{item.cost.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">{item.percentage}% of total</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  )
}
