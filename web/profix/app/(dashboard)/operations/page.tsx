import { DashboardHeader } from "@/components/dashboard-header"
import { Card } from "@/components/ui/card"
import { Users, Zap, ShoppingCart, ArrowRight } from "lucide-react"
import Link from "next/link"

export default function OperationsPage() {
  const sections = [
    {
      title: "Labor",
      description: "Track labor costs, efficiency metrics, and cost per occupied room",
      icon: Users,
      href: "/operations/labor",
      gradient: "from-blue-500/20 to-blue-500/5",
      iconColor: "text-blue-600",
      stats: ["$45,200 Total Cost", "$28.50 Per Occupied Room", "92% Efficiency"],
    },
    {
      title: "Utilities",
      description: "Monitor water, electricity, and gas consumption and costs",
      icon: Zap,
      href: "/operations/utilities",
      gradient: "from-amber-500/20 to-amber-500/5",
      iconColor: "text-amber-600",
      stats: ["$12,800 Total Cost", "$8.10 Per Occupied Room", "-5% vs Last Month"],
    },
    {
      title: "Procurement",
      description: "Analyze purchasing spend, supplier pricing, and food costs",
      icon: ShoppingCart,
      href: "/operations/procurement",
      gradient: "from-emerald-500/20 to-emerald-500/5",
      iconColor: "text-emerald-600",
      stats: ["$38,500 Monthly Spend", "$24.30 Food Cost/Guest", "12 Active Suppliers"],
    },
  ]

  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <div className="px-8 py-8 space-y-8 animate-in fade-in duration-500">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">Operations</h1>
          <p className="text-muted-foreground text-lg">Cost efficiency insights powered by processed invoice data</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {sections.map((section, index) => {
            const Icon = section.icon
            return (
              <Link key={section.title} href={section.href}>
                <Card
                  className="group relative overflow-hidden border-border/50 bg-card shadow-sm hover:shadow-lg transition-all duration-300 cursor-pointer animate-in fade-in slide-in-from-bottom-4 h-full"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className={`absolute inset-0 bg-gradient-to-br ${section.gradient} opacity-50`} />

                  <div className="relative p-6 space-y-4">
                    <div className="flex items-start justify-between">
                      <div className={`rounded-xl bg-background/80 p-3 ${section.iconColor} shadow-sm`}>
                        <Icon className="h-6 w-6" strokeWidth={2} />
                      </div>
                      <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-2xl font-bold tracking-tight text-foreground">{section.title}</h3>
                      <p className="text-sm text-muted-foreground">{section.description}</p>
                    </div>

                    <div className="pt-4 border-t border-border/50 space-y-1">
                      {section.stats.map((stat) => (
                        <p key={stat} className="text-xs font-medium text-muted-foreground">
                          • {stat}
                        </p>
                      ))}
                    </div>
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
