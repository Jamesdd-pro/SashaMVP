"use client"

import { Card } from "@/components/ui/card"
import { Droplet, Zap, Flame, TrendingDown } from "lucide-react"
import { useEffect, useState } from "react"

const stats = [
  {
    label: "Total Utilities Cost",
    value: 12800,
    change: "-5.2% vs last month",
    icon: TrendingDown,
    gradient: "from-teal-500/20 to-teal-500/5",
    iconColor: "text-teal-600",
    prefix: "$",
    decimals: 0,
  },
  {
    label: "Cost Per Occupied Room",
    value: 8.1,
    change: "-6.1% vs last month",
    icon: TrendingDown,
    gradient: "from-teal-500/20 to-teal-500/5",
    iconColor: "text-teal-600",
    prefix: "$",
    decimals: 2,
  },
  {
    label: "Water Usage",
    value: 45600,
    change: "28.8 gal/occupied room",
    icon: Droplet,
    gradient: "from-cyan-500/20 to-cyan-500/5",
    iconColor: "text-cyan-600",
    prefix: "",
    suffix: " gal",
    decimals: 0,
  },
  {
    label: "Electricity Usage",
    value: 18400,
    change: "11.6 kWh/occupied room",
    icon: Zap,
    gradient: "from-teal-500/20 to-teal-500/5",
    iconColor: "text-teal-600",
    prefix: "",
    suffix: " kWh",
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

export function UtilitiesMetrics() {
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

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="border-border/50 bg-card shadow-sm">
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-cyan-500/10 p-3 text-cyan-600">
                <Droplet className="h-5 w-5" strokeWidth={2} />
              </div>
              <h3 className="text-lg font-bold tracking-tight text-foreground">Water</h3>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Usage</span>
                <span className="font-bold text-foreground">45,600 gal</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Per Occupied Room</span>
                <span className="font-bold text-foreground">28.8 gal</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Cost</span>
                <span className="font-bold text-foreground">$3,200</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Cost/Room</span>
                <span className="font-bold text-foreground">$2.02</span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="border-border/50 bg-card shadow-sm">
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-teal-500/10 p-3 text-teal-600">
                <Zap className="h-5 w-5" strokeWidth={2} />
              </div>
              <h3 className="text-lg font-bold tracking-tight text-foreground">Electricity</h3>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Usage</span>
                <span className="font-bold text-foreground">18,400 kWh</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Per Occupied Room</span>
                <span className="font-bold text-foreground">11.6 kWh</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Cost</span>
                <span className="font-bold text-foreground">$7,400</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Cost/Room</span>
                <span className="font-bold text-foreground">$4.67</span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="border-border/50 bg-card shadow-sm">
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-teal-500/10 p-3 text-teal-600">
                <Flame className="h-5 w-5" strokeWidth={2} />
              </div>
              <h3 className="text-lg font-bold tracking-tight text-foreground">Gas</h3>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Usage</span>
                <span className="font-bold text-foreground">2,850 therms</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Per Occupied Room</span>
                <span className="font-bold text-foreground">1.8 therms</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Cost</span>
                <span className="font-bold text-foreground">$2,200</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Cost/Room</span>
                <span className="font-bold text-foreground">$1.39</span>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
