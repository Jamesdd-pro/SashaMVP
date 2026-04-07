"use client"

import { Card } from "@/components/ui/card"
import { FileText, CheckCircle, Clock, AlertCircle, Loader2, TrendingUp, DollarSign, BarChart3 } from "lucide-react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { getInvoiceStats, getCurrentUser, getTenantFeatures, type InvoiceStatsResponse } from "@/lib/api"

function AnimatedCounter({ value, prefix = "", decimals = 0 }: { value: number; prefix?: string; decimals?: number }) {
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
    </span>
  )
}

export function StatsCards() {
  const [stats, setStats] = useState<InvoiceStatsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [enabledFeatures, setEnabledFeatures] = useState<string[]>([])

  useEffect(() => {
    async function loadStats() {
      try {
        setLoading(true)
        setError(null)
        
        // Получаем текущего пользователя для проверки доступных tenants
        const user = await getCurrentUser()
        const availableTenantIds = user.participations?.map(p => p.tenant_id) || []
        
        if (availableTenantIds.length === 0) {
          setError("No tenants available")
          setLoading(false)
          return
        }
        
        let selectedTenantId = localStorage.getItem("selectedTenantId")
        
        // Проверяем, что выбранный tenant доступен пользователю
        if (!selectedTenantId || !availableTenantIds.includes(Number(selectedTenantId))) {
          // Если выбранный tenant недоступен, выбираем первый доступный
          const firstAvailableTenantId = String(availableTenantIds[0])
          localStorage.setItem("selectedTenantId", firstAvailableTenantId)
          selectedTenantId = firstAvailableTenantId
          // Уведомляем другие компоненты об изменении tenant
          window.dispatchEvent(new CustomEvent("tenantChanged", { detail: { tenantId: Number(firstAvailableTenantId) } }))
        }

        const data = await getInvoiceStats(Number(selectedTenantId))
        setStats(data)
        
        // Load tenant features
        try {
          const features = await getTenantFeatures(Number(selectedTenantId))
          setEnabledFeatures(features)
        } catch (err) {
          console.error("Failed to load tenant features:", err)
          setEnabledFeatures([])
        }
      } catch (err) {
        console.error("Error loading invoice stats:", err)
        const errorMessage = err instanceof Error ? err.message : "Failed to load stats"
        
        // Если ошибка связана с доступом к tenant, пытаемся выбрать другой tenant
        if (errorMessage.includes("does not have access to this tenant")) {
          try {
            const user = await getCurrentUser()
            const availableTenantIds = user.participations?.map(p => p.tenant_id) || []
            if (availableTenantIds.length > 0) {
              const firstAvailableTenantId = String(availableTenantIds[0])
              localStorage.setItem("selectedTenantId", firstAvailableTenantId)
              window.dispatchEvent(new CustomEvent("tenantChanged", { detail: { tenantId: Number(firstAvailableTenantId) } }))
              // Пытаемся загрузить статистику для нового tenant
              const data = await getInvoiceStats(Number(firstAvailableTenantId))
              setStats(data)
              setError(null)
              setLoading(false)
              return
            }
          } catch (retryErr) {
            console.error("Error retrying with different tenant:", retryErr)
          }
        }
        
        setError(errorMessage)
      } finally {
        setLoading(false)
      }
    }

    loadStats()

    // Listen for tenant changes
    const handleTenantChange = async () => {
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (selectedTenantId) {
        try {
          await loadStats()
          // Reload features when tenant changes
          const features = await getTenantFeatures(Number(selectedTenantId))
          setEnabledFeatures(features)
        } catch (err) {
          console.error("Error reloading stats/features:", err)
        }
      }
    }
    
    window.addEventListener("tenantChanged", handleTenantChange)
    window.addEventListener("storage", handleTenantChange)

    return () => {
      window.removeEventListener("tenantChanged", handleTenantChange)
      window.removeEventListener("storage", handleTenantChange)
    }
  }, [])

  if (loading) {
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="p-4">
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          </Card>
        ))}
      </div>
    )
  }

  if (error || !stats) {
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <Card className="p-4">
          <div className="text-center py-8">
            <p className="text-sm text-destructive">{error || "Failed to load stats"}</p>
          </div>
        </Card>
      </div>
    )
  }

  // Base stats (always visible)
  const baseStats = [
    {
      label: "Total Invoices",
      value: stats.total_invoices,
      change: `${stats.total_invoices} total`,
      icon: FileText,
      gradient: "from-primary/20 to-primary/5",
      iconColor: "text-primary",
      prefix: "",
      decimals: 0,
      href: "/invoices",
    },
    {
      label: "Verified Invoices",
      value: stats.verified_invoices,
      change: stats.total_invoices > 0 
        ? `${Math.round((stats.verified_invoices / stats.total_invoices) * 100)}% completion`
        : "0% completion",
      icon: CheckCircle,
      gradient: "from-success/20 to-success/5",
      iconColor: "text-success",
      prefix: "",
      decimals: 0,
      href: "/invoices?status=verified",
    },
    {
      label: "Invoices Pending Review",
      value: stats.pending_review_invoices,
      change: stats.total_invoices > 0
        ? `${Math.round((stats.pending_review_invoices / stats.total_invoices) * 100)}% of total`
        : "0% of total",
      icon: Clock,
      gradient: "from-warning/20 to-warning/5",
      iconColor: "text-warning",
      prefix: "",
      decimals: 0,
      href: "/invoices?status=pending",
    },
    {
      label: "Invoices Needing Attention",
      value: stats.needing_attention_invoices,
      change: "Low confidence",
      icon: AlertCircle,
      gradient: "from-destructive/20 to-destructive/5",
      iconColor: "text-destructive",
      prefix: "",
      decimals: 0,
      href: "/invoices?status=needs-review",
    },
  ]

  // Feature-based stats (shown only if features are enabled)
  const featureStats = [
    {
      label: "GOPPAR",
      value: 125.5,
      change: "+5.2% vs last month",
      icon: TrendingUp,
      gradient: "from-blue-500/20 to-blue-500/5",
      iconColor: "text-blue-500",
      prefix: "$",
      decimals: 2,
      feature: "dashboard_operations",
    },
    {
      label: "Total Profit",
      value: 125000,
      change: "+8.1% vs last month",
      icon: DollarSign,
      gradient: "from-green-500/20 to-green-500/5",
      iconColor: "text-green-500",
      prefix: "$",
      decimals: 0,
      feature: "dashboard_finance",
    },
    {
      label: "Total Costs",
      value: 87500,
      change: "-2.3% vs last month",
      icon: BarChart3,
      gradient: "from-orange-500/20 to-orange-500/5",
      iconColor: "text-orange-500",
      prefix: "$",
      decimals: 0,
      feature: "dashboard_finance",
    },
  ]

  // Filter feature stats based on enabled features
  const visibleFeatureStats = featureStats.filter(stat => 
    enabledFeatures.includes(stat.feature)
  )

  const invoiceStats = [...baseStats, ...visibleFeatureStats]

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {invoiceStats.map((stat, index) => {
        const Icon = stat.icon
        const href = "href" in stat ? stat.href : undefined
        const isClickable = !!href
        
        const cardContent = (
          <Card
            key={stat.label}
            className={`group border bg-card shadow-sm transition-all duration-300 animate-in fade-in slide-in-from-bottom-4 ${
              isClickable 
                ? "hover:shadow-md hover:border-primary/50 cursor-pointer" 
                : ""
            }`}
            style={{ animationDelay: `${index * 100}ms` }}
          >
            <div className="p-4">
              <div className="flex items-start justify-between mb-3">
                <div className={`${stat.iconColor}`}>
                  <Icon className="h-4 w-4" strokeWidth={2} />
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{stat.label}</p>
                <p className="text-3xl font-bold tracking-tight text-foreground">
                  <AnimatedCounter value={stat.value} prefix={stat.prefix} decimals={stat.decimals} />
                </p>
                <p className="text-xs text-muted-foreground">{stat.change}</p>
              </div>
            </div>
          </Card>
        )

        // Если есть href, оборачиваем в Link
        if (isClickable && href) {
          return (
            <Link key={stat.label} href={href} className="block">
              {cardContent}
            </Link>
          )
        }

        return cardContent
      })}
    </div>
  )
}
