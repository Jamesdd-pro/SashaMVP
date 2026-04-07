"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FileText, Download, MoreHorizontal, Loader2, Trash2, RefreshCw } from "lucide-react"
import { useRouter } from "next/navigation"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { getInvoices, deleteInvoice, downloadInvoiceFile, type InvoiceResponse } from "@/lib/api"
import { useInvoiceFilters } from "@/contexts/invoice-filters-context"

// Auto-refresh interval when invoices are processing (in ms)
const AUTO_REFRESH_INTERVAL = 3000

// Маппинг статусов из бэкенда в статусы фронтенда
const mapStatus = (status: string): "verified" | "paid" | "pending" | "new" | "processing" | "rejected" | "needs-review" | "failed" => {
  switch (status) {
    case "APPROVED":
      return "verified"
    case "PAID":
      return "paid"
    case "REVIEW":
      return "pending"
    case "NEW":
      return "new"
    case "PROCESSING":
      return "processing"
    case "REJECTED":
      return "rejected"
    case "FAILED":
      return "failed"
    default:
      return "pending"
  }
}

// Обратный маппинг для фильтров
const mapStatusToBackend = (status: string): string[] => {
  switch (status) {
    case "verified":
      return ["APPROVED", "PAID"]
    case "pending":
      return ["REVIEW"]
    case "new":
      return ["NEW"]
    case "processing":
      return ["NEW", "PROCESSING"]
    case "rejected":
      return ["REJECTED"]
    case "needs-review":
      return ["REVIEW"]
    default:
      return []
  }
}

const statusConfig = {
  verified: { label: "Verified", variant: "default" as const, color: "bg-success" },
  paid: { label: "Paid", variant: "default" as const, color: "bg-blue-500" },
  pending: { label: "Pending", variant: "secondary" as const, color: "bg-warning" },
  new: { label: "New", variant: "outline" as const, color: "bg-gray-400" },
  processing: { label: "Processing...", variant: "outline" as const, color: "bg-blue-200" },
  rejected: { label: "Rejected", variant: "destructive" as const, color: "bg-destructive" },
  "needs-review": { label: "Needs Review", variant: "secondary" as const, color: "bg-destructive" },
  failed: { label: "Manual Input Required", variant: "destructive" as const, color: "bg-orange-500" },
}

export function InvoiceTable() {
  const router = useRouter()
  const { filters } = useInvoiceFilters()
  const [allInvoices, setAllInvoices] = useState<InvoiceResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deletingInvoiceId, setDeletingInvoiceId] = useState<number | null>(null)
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<number | null>(null)
  const [isAutoRefreshing, setIsAutoRefreshing] = useState(false)
  const autoRefreshIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Check if any invoices are in processing state (NEW or PROCESSING status)
  const hasProcessingInvoices = allInvoices.some(invoice => invoice.status === "NEW" || invoice.status === "PROCESSING")

  // Smart merge: only update invoices that have changed to avoid UI flickering
  const mergeInvoices = useCallback((currentInvoices: InvoiceResponse[], newInvoices: InvoiceResponse[]): InvoiceResponse[] => {
    // Create a map of new invoices for quick lookup
    const newInvoicesMap = new Map(newInvoices.map(inv => [inv.id, inv]))
    const currentInvoicesMap = new Map(currentInvoices.map(inv => [inv.id, inv]))
    
    // Check if any invoice has changed
    let hasChanges = false
    
    // Check for new invoices or removed invoices
    if (newInvoices.length !== currentInvoices.length) {
      hasChanges = true
    }
    
    // Check for changes in existing invoices
    for (const newInv of newInvoices) {
      const currentInv = currentInvoicesMap.get(newInv.id)
      if (!currentInv) {
        hasChanges = true
        break
      }
      // Compare key fields that might change during processing
      if (
        currentInv.status !== newInv.status ||
        currentInv.classification_confidence !== newInv.classification_confidence ||
        currentInv.usali_categories_summary?.join(',') !== newInv.usali_categories_summary?.join(',') ||
        currentInv.total_amount !== newInv.total_amount
      ) {
        hasChanges = true
        break
      }
    }
    
    // If no changes, return the same array reference to prevent re-render
    if (!hasChanges) {
      return currentInvoices
    }
    
    // Merge: keep unchanged objects, replace only changed ones
    return newInvoices.map(newInv => {
      const currentInv = currentInvoicesMap.get(newInv.id)
      if (!currentInv) {
        return newInv // New invoice
      }
      // Check if this specific invoice changed
      if (
        currentInv.status !== newInv.status ||
        currentInv.classification_confidence !== newInv.classification_confidence ||
        currentInv.usali_categories_summary?.join(',') !== newInv.usali_categories_summary?.join(',') ||
        currentInv.total_amount !== newInv.total_amount
      ) {
        return newInv // Return new version
      }
      return currentInv // Keep the same object reference
    })
  }, [])

  const loadInvoices = useCallback(async (silent = false) => {
    try {
      if (!silent) {
        setLoading(true)
      }
      setError(null)
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (!selectedTenantId) {
        setError("Не выбран tenant")
        setLoading(false)
        return
      }

      const data = await getInvoices(Number(selectedTenantId))
      
      if (silent) {
        // Smart merge: only update changed invoices to avoid UI flickering
        setAllInvoices(prev => mergeInvoices(prev, data))
      } else {
        // Full replacement on initial load
        setAllInvoices(data)
      }
    } catch (err) {
      console.error("Error loading invoices:", err)
      setError(err instanceof Error ? err.message : "Ошибка при загрузке invoices")
    } finally {
      setLoading(false)
    }
  }, [mergeInvoices])

  // Auto-refresh effect: poll every 3 seconds when there are processing invoices
  useEffect(() => {
    if (hasProcessingInvoices) {
      setIsAutoRefreshing(true)
      autoRefreshIntervalRef.current = setInterval(() => {
        loadInvoices(true) // Silent refresh (don't show loading spinner)
      }, AUTO_REFRESH_INTERVAL)
    } else {
      setIsAutoRefreshing(false)
      if (autoRefreshIntervalRef.current) {
        clearInterval(autoRefreshIntervalRef.current)
        autoRefreshIntervalRef.current = null
      }
    }

    return () => {
      if (autoRefreshIntervalRef.current) {
        clearInterval(autoRefreshIntervalRef.current)
        autoRefreshIntervalRef.current = null
      }
    }
  }, [hasProcessingInvoices, loadInvoices])

  useEffect(() => {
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
  }, [loadInvoices])

  const handleDeleteInvoice = async (invoiceId: number, supplierName: string) => {
    if (!confirm(`Вы уверены, что хотите удалить invoice #${invoiceId} от ${supplierName}? Это действие нельзя отменить.`)) {
      return
    }

    try {
      setDeletingInvoiceId(invoiceId)
      await deleteInvoice(invoiceId)
      
      // Оптимистичное обновление - удаляем invoice из списка сразу
      setAllInvoices((prev) => prev.filter((inv) => inv.id !== invoiceId))
      
      // Перезагружаем список invoices для синхронизации с сервером
      await loadInvoices()
    } catch (err) {
      console.error("Error deleting invoice:", err)
      alert(err instanceof Error ? err.message : "Ошибка при удалении invoice")
      // В случае ошибки перезагружаем список, чтобы восстановить состояние
      await loadInvoices()
    } finally {
      setDeletingInvoiceId(null)
    }
  }

  const handleDownloadFile = async (invoice: InvoiceResponse) => {
    if (!invoice.files || invoice.files.length === 0) {
      alert("Файл не найден")
      return
    }

    try {
      setDownloadingInvoiceId(invoice.id)
      const fileUrl = invoice.files[0].file_url
      const fileName = `invoice-${invoice.id}.${invoice.files[0].file_type.toLowerCase()}`
      await downloadInvoiceFile(fileUrl, fileName)
    } catch (err) {
      console.error("Error downloading file:", err)
      alert(err instanceof Error ? err.message : "Ошибка при скачивании файла")
    } finally {
      setDownloadingInvoiceId(null)
    }
  }

  // Получить цвет для уровня уверенности (зависит от confidence, а не от статуса)
  const getConfidenceColor = (confidence: number): string => {
    if (confidence >= 90) return "bg-green-500"
    if (confidence >= 70) return "bg-yellow-500"
    if (confidence >= 50) return "bg-orange-500"
    return "bg-red-500"
  }

  // Получить индикатор статуса (цветная точка)
  const getStatusIndicator = (status: string): { color: string; show: boolean; pulse: boolean } => {
    switch (status) {
      case "NEW":
        return { color: "bg-gray-400", show: true, pulse: true } // Серая — только загружен, ожидает обработки
      case "PROCESSING":
        return { color: "bg-blue-500", show: true, pulse: true } // Синяя — обрабатывается worker'ом
      case "REVIEW":
        return { color: "bg-red-500", show: true, pulse: true } // Красная — нужно проверить
      case "FAILED":
        return { color: "bg-orange-500", show: true, pulse: true } // Оранжевая — требуется ручной ввод
      case "APPROVED":
        return { color: "bg-yellow-500", show: true, pulse: false } // Жёлтая — проверено, не оплачено
      case "PAID":
        return { color: "bg-green-500", show: true, pulse: false } // Зелёная — оплачено
      default:
        return { color: "bg-gray-400", show: false, pulse: false }
    }
  }

  // Фильтрация invoices
  const filteredInvoices = allInvoices.filter((invoice) => {
    // Фильтр по поисковому запросу
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase()
      const matchesSearch =
        invoice.id.toString().toLowerCase().includes(query) ||
        invoice.supplier_name.toLowerCase().includes(query) ||
        (invoice.usali_categories_summary && invoice.usali_categories_summary.some(cat => cat.toLowerCase().includes(query)))
      if (!matchesSearch) return false
    }

    // Фильтр по статусу
    if (filters.statusFilter !== "all") {
      const allowedStatuses = mapStatusToBackend(filters.statusFilter)
      if (!allowedStatuses.includes(invoice.status)) {
        // Для needs-review проверяем дополнительно confidence
        if (filters.statusFilter === "needs-review") {
          if (
            invoice.status !== "REVIEW" ||
            (invoice.classification_confidence !== null && Number(invoice.classification_confidence) >= 0.8)
          ) {
            return false
          }
        } else {
          return false
        }
      }
    }

    // Фильтр по категории
    if (filters.categoryFilter !== "all" && invoice.usali_categories_summary) {
      // Простая проверка, можно расширить
      if (!invoice.usali_categories_summary.some(cat => cat.toLowerCase().includes(filters.categoryFilter.toLowerCase()))) {
        return false
      }
    }

    // Фильтр по месяцу
    if (filters.monthFilter !== "all") {
      const invoiceDate = new Date(invoice.invoice_date)
      const filterDate = new Date(filters.monthFilter + "-01")
      if (
        invoiceDate.getFullYear() !== filterDate.getFullYear() ||
        invoiceDate.getMonth() !== filterDate.getMonth()
      ) {
        return false
      }
    }

    return true
  })

  // Сортировка: оплаченные счета (PAID) — в конец списка
  const invoices = [...filteredInvoices].sort((a, b) => {
    // PAID статус идёт в конец
    if (a.status === "PAID" && b.status !== "PAID") return 1
    if (a.status !== "PAID" && b.status === "PAID") return -1
    // Остальные сортируем по дате (новые сверху)
    return new Date(b.invoice_date).getTime() - new Date(a.invoice_date).getTime()
  })

  if (loading) {
    return (
      <Card className="overflow-hidden">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className="overflow-hidden">
        <div className="flex items-center justify-center py-12">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      </Card>
    )
  }

  if (invoices.length === 0) {
    return (
      <Card className="overflow-hidden">
        <div className="flex items-center justify-center py-12">
          <p className="text-sm text-muted-foreground">Нет invoices для отображения</p>
        </div>
      </Card>
    )
  }

  return (
    <TooltipProvider>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Invoice
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Vendor
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Amount
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Confidence
                </th>
                <th className="px-6 py-4 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {invoices.map((invoice) => {
                const frontendStatus = mapStatus(invoice.status)
                const status = statusConfig[frontendStatus]
                const confidence = invoice.classification_confidence ? Math.round(Number(invoice.classification_confidence) * 100) : 0
                const statusIndicator = getStatusIndicator(invoice.status)
                const confidenceColor = getConfidenceColor(confidence)

                return (
                  <tr
                    key={invoice.id}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => router.push(`/invoices/${invoice.id}`)}
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        {/* Индикатор статуса: красный=проверить, оранжевый=требует ручного ввода, жёлтый=проверено, синий=оплачено */}
                        <div className={`h-2 w-2 rounded-full ${statusIndicator.color} ${statusIndicator.pulse ? "animate-pulse" : ""}`} />
                        <div className="flex h-8 w-8 items-center justify-center rounded bg-muted">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <span className="text-sm font-medium text-foreground">#{invoice.id}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-foreground">{invoice.supplier_name}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-foreground">
                        {Number(invoice.total_amount).toLocaleString("en-US", { 
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2 
                        })} {invoice.currency}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-muted-foreground">
                        {new Date(invoice.invoice_date).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {invoice.classification_confidence !== null ? (
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-16 bg-muted rounded-full overflow-hidden">
                            {/* Цвет зависит от уровня уверенности: зелёный ≥90%, жёлтый ≥70%, оранжевый ≥50%, красный <50% */}
                            <div className={`h-full ${confidenceColor}`} style={{ width: `${confidence}%` }} />
                          </div>
                          <span className="text-sm text-muted-foreground">{confidence}%</span>
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" onClick={(e) => e.stopPropagation()}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => router.push(`/invoices/${invoice.id}`)}>
                              <FileText className="h-4 w-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            {invoice.files.length > 0 && (
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleDownloadFile(invoice)
                                }}
                                disabled={downloadingInvoiceId === invoice.id}
                              >
                                {downloadingInvoiceId === invoice.id ? (
                                  <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    Downloading...
                                  </>
                                ) : (
                                  <>
                                    <Download className="h-4 w-4 mr-2" />
                                    Download PDF
                                  </>
                                )}
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteInvoice(invoice.id, invoice.supplier_name)
                              }}
                              disabled={deletingInvoiceId === invoice.id}
                              className="text-destructive focus:text-destructive"
                            >
                              {deletingInvoiceId === invoice.id ? (
                                <>
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                  Deleting...
                                </>
                              ) : (
                                <>
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Delete
                                </>
                              )}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t border-border">
          <div className="flex items-center gap-4">
            <p className="text-sm text-muted-foreground">Showing {invoices.length} invoice{invoices.length !== 1 ? "s" : ""}</p>
            {isAutoRefreshing && (
              <div className="flex items-center gap-2 text-sm text-blue-500">
                <RefreshCw className="h-3 w-3 animate-spin" />
                <span>Auto-refreshing...</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled>
              Next
            </Button>
          </div>
        </div>
      </Card>
    </TooltipProvider>
  )
}
