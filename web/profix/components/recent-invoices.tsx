"use client"

import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowRight, Building2, Loader2 } from "lucide-react"
import Link from "next/link"
import { getInvoices, getCurrentUser, type InvoiceResponse } from "@/lib/api"

// Маппинг статусов из бэкенда в статусы фронтенда
const mapStatus = (status: string): "verified" | "pending" | "processing" | "needs-review" => {
  switch (status) {
    case "APPROVED":
      return "verified"
    case "PAID":
      return "verified"
    case "REVIEW":
      return "pending"
    case "NEW":
      return "processing"
    case "REJECTED":
      return "needs-review"
    default:
      return "pending"
  }
}

// Функция для получения URL с фильтром по статусу
const getInvoiceListUrl = (invoice: InvoiceResponse): string => {
  const frontendStatus = mapStatus(invoice.status)
  const needsReview = invoice.status === "REVIEW" && (invoice.classification_confidence === null || Number(invoice.classification_confidence) < 80)
  
  // Если инвойс требует внимания, используем фильтр "needs-review"
  const statusFilter: "verified" | "pending" | "processing" | "needs-review" = needsReview ? "needs-review" : frontendStatus
  
  // Строим URL с query параметрами
  const params = new URLSearchParams()
  // statusFilter всегда имеет конкретное значение, не может быть "all"
  params.set("status", statusFilter)
  
  // Если есть категории, можно добавить фильтр по категории
  if (invoice.usali_categories_summary && invoice.usali_categories_summary.length > 0) {
    // Можно добавить фильтр по первой категории, если нужно
    // params.set("category", invoice.usali_categories_summary[0])
  }
  
  const queryString = params.toString()
  return `/invoices${queryString ? `?${queryString}` : ""}`
}

const statusConfig = {
  verified: {
    label: "Verified",
    className: "bg-success/10 text-success border-success/20 hover:bg-success/20",
    barColor: "bg-success",
  },
  pending: {
    label: "Pending",
    className: "bg-warning/10 text-warning border-warning/20 hover:bg-warning/20",
    barColor: "bg-warning",
  },
  processing: {
    label: "Processing...",
    className: "bg-blue-500/10 text-blue-500 border-blue-500/20 hover:bg-blue-500/20",
    barColor: "bg-blue-300",
  },
  "needs-review": {
    label: "Needs Review",
    className: "bg-warning/10 text-warning border-warning/20 hover:bg-warning/20",
    barColor: "bg-destructive",
  },
}

export function RecentInvoices() {
  const [invoices, setInvoices] = useState<InvoiceResponse[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadInvoices = async () => {
      try {
        setLoading(true)
        
        // Получаем текущего пользователя для проверки доступных tenants
        const user = await getCurrentUser()
        const availableTenantIds = user.participations?.map(p => p.tenant_id) || []
        
        if (availableTenantIds.length === 0) {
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

        const data = await getInvoices(Number(selectedTenantId))
        // Берем последние 5 invoices, отсортированные по дате создания
        const sorted = data.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        setInvoices(sorted.slice(0, 5))
      } catch (err) {
        console.error("Error loading invoices:", err)
        // Если ошибка связана с доступом к tenant, пытаемся выбрать другой tenant
        const errorMessage = err instanceof Error ? err.message : ""
        if (errorMessage.includes("does not have access to this tenant")) {
          try {
            const user = await getCurrentUser()
            const availableTenantIds = user.participations?.map(p => p.tenant_id) || []
            if (availableTenantIds.length > 0) {
              const firstAvailableTenantId = String(availableTenantIds[0])
              localStorage.setItem("selectedTenantId", firstAvailableTenantId)
              window.dispatchEvent(new CustomEvent("tenantChanged", { detail: { tenantId: Number(firstAvailableTenantId) } }))
              // Пытаемся загрузить invoices для нового tenant
              const data = await getInvoices(Number(firstAvailableTenantId))
              const sorted = data.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
              setInvoices(sorted.slice(0, 5))
            }
          } catch (retryErr) {
            console.error("Error retrying with different tenant:", retryErr)
          }
        }
      } finally {
        setLoading(false)
      }
    }

    loadInvoices()

    // Слушаем изменения tenant
    const handleTenantChange = () => {
      loadInvoices()
    }
    
    // Слушаем обновление инвойсов (после загрузки новых файлов)
    const handleInvoicesUpdated = () => {
      loadInvoices()
    }
    
    window.addEventListener("tenantChanged", handleTenantChange)
    window.addEventListener("storage", handleTenantChange)
    window.addEventListener("invoicesUpdated", handleInvoicesUpdated)

    return () => {
      window.removeEventListener("tenantChanged", handleTenantChange)
      window.removeEventListener("storage", handleTenantChange)
      window.removeEventListener("invoicesUpdated", handleInvoicesUpdated)
    }
  }, [])
  return (
    <Card className="border-border/50 shadow-sm">
      <div className="p-6 border-b border-border/50">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Recent Invoices</h2>
            <p className="text-sm text-muted-foreground mt-1">Latest processed invoices and their status</p>
          </div>
          <Button variant="ghost" size="sm" asChild className="gap-2">
            <Link href="/invoices">
              View All
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="p-6 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : invoices.length === 0 ? (
          <div className="flex items-center justify-center py-8">
            <p className="text-sm text-muted-foreground">Нет invoices для отображения</p>
          </div>
        ) : (
          invoices.map((invoice, index) => {
            const frontendStatus = mapStatus(invoice.status)
            const status = statusConfig[frontendStatus]
            const needsReview = invoice.status === "REVIEW" && (invoice.classification_confidence === null || Number(invoice.classification_confidence) < 80)
            const confidence = invoice.classification_confidence ? Math.round(Number(invoice.classification_confidence) * 100) : 0

            return (
              <Link
                key={invoice.id}
                href={getInvoiceListUrl(invoice)}
                className="block group animate-in fade-in slide-in-from-bottom-2 cursor-pointer"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className="flex items-center gap-4 p-4 rounded-xl border border-border/50 bg-card hover:bg-muted/30 hover:border-border transition-all duration-200 hover:shadow-sm">
                  {needsReview && <div className="h-2 w-2 rounded-full bg-red-500 animate-pulse flex-shrink-0" />}
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50 group-hover:bg-primary/10 transition-colors">
                    <Building2
                      className="h-6 w-6 text-muted-foreground group-hover:text-primary transition-colors"
                      strokeWidth={2}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <p className="text-sm font-semibold text-foreground">{invoice.supplier_name}</p>
                      <Badge variant="outline" className={status.className}>
                        {status.label}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground font-mono">
                      <span>#{invoice.id}</span>
                      <span>•</span>
                      <span>{invoice.usali_categories_summary?.join(", ") || "—"}</span>
                      <span>•</span>
                      <span>{new Date(invoice.invoice_date).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="text-right space-y-2">
                    <p className="text-base font-bold text-foreground font-mono">
                      {Number(invoice.total_amount).toLocaleString("en-US", { 
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2 
                      })} {invoice.currency}
                    </p>
                    {invoice.classification_confidence !== null && (
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full ${status.barColor} transition-all duration-500`}
                            style={{ width: `${confidence}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground font-mono font-semibold">{confidence}%</span>
                      </div>
                    )}
                  </div>

                  <ArrowRight
                    className="h-5 w-5 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all"
                    strokeWidth={2}
                  />
                </div>
              </Link>
            )
          })
        )}
      </div>
    </Card>
  )
}
