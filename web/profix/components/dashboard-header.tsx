"use client"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react"
import { useState, useEffect } from "react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getAvailableMonths, getCurrentUser, type AvailableMonthResponse } from "@/lib/api"

interface DashboardHeaderProps {
  showUpload?: boolean
}

export function DashboardHeader({ showUpload = false }: DashboardHeaderProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>("")
  const [months, setMonths] = useState<AvailableMonthResponse[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadMonths() {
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

        const availableMonths = await getAvailableMonths(Number(selectedTenantId))
        setMonths(availableMonths)
        
        // Устанавливаем первый доступный месяц по умолчанию
        if (availableMonths.length > 0 && !selectedMonth) {
          setSelectedMonth(availableMonths[0].value)
        }
      } catch (err) {
        console.error("Error loading available months:", err)
        const errorMessage = err instanceof Error ? err.message : "Failed to load months"
        
        // Если ошибка связана с доступом к tenant, пытаемся выбрать другой tenant
        if (errorMessage.includes("does not have access to this tenant")) {
          try {
            const user = await getCurrentUser()
            const availableTenantIds = user.participations?.map(p => p.tenant_id) || []
            if (availableTenantIds.length > 0) {
              const firstAvailableTenantId = String(availableTenantIds[0])
              localStorage.setItem("selectedTenantId", firstAvailableTenantId)
              window.dispatchEvent(new CustomEvent("tenantChanged", { detail: { tenantId: Number(firstAvailableTenantId) } }))
              // Пытаемся загрузить месяцы для нового tenant
              const availableMonths = await getAvailableMonths(Number(firstAvailableTenantId))
              setMonths(availableMonths)
              if (availableMonths.length > 0 && !selectedMonth) {
                setSelectedMonth(availableMonths[0].value)
              }
            }
          } catch (retryErr) {
            console.error("Error retrying with different tenant:", retryErr)
          }
        }
      } finally {
        setLoading(false)
      }
    }

    loadMonths()

    // Слушаем изменения tenant
    const handleTenantChange = () => {
      loadMonths()
    }
    
    window.addEventListener("tenantChanged", handleTenantChange)
    window.addEventListener("storage", handleTenantChange)

    return () => {
      window.removeEventListener("tenantChanged", handleTenantChange)
      window.removeEventListener("storage", handleTenantChange)
    }
  }, [])

  const currentIndex = months.findIndex((m) => m.value === selectedMonth)

  const goToPreviousMonth = () => {
    if (currentIndex > 0) {
      setSelectedMonth(months[currentIndex - 1].value)
    }
  }

  const goToNextMonth = () => {
    if (currentIndex < months.length - 1) {
      setSelectedMonth(months[currentIndex + 1].value)
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-sm">
      <div className="flex h-16 items-center justify-between px-8">
        <div className="flex items-center gap-2">
          {loading ? (
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Loading months...</span>
            </div>
          ) : months.length > 0 ? (
            <>
              <Button
                variant="outline"
                size="icon"
                onClick={goToPreviousMonth}
                disabled={currentIndex === 0}
                className="h-9 w-9 bg-transparent"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {months.map((month) => (
                    <SelectItem key={month.value} value={month.value}>
                      {month.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="icon"
                onClick={goToNextMonth}
                disabled={currentIndex === months.length - 1}
                className="h-9 w-9 bg-transparent"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <span className="text-sm text-muted-foreground">No data available</span>
          )}
        </div>
      </div>
    </header>
  )
}
