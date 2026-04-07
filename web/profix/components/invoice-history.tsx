"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Upload, Eye, Edit, X, CheckCircle, DollarSign, Loader2, ChevronLeft, ChevronRight } from "lucide-react"
import { getInvoiceEvents, InvoiceEventResponse } from "@/lib/api"

interface InvoiceHistoryProps {
  invoiceId: string
}

function formatTimestamp(dateString: string) {
  const date = new Date(dateString)
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function getEventIcon(eventType: InvoiceEventResponse["event_type"]) {
  switch (eventType) {
    case "UPLOADED":
      return Upload
    case "UPDATED":
      return Edit
    case "VERIFIED":
      return CheckCircle
    case "REJECTED":
      return X
    case "PAID":
      return DollarSign
    case "STATUS_CHANGED":
      return Eye
    default:
      return Edit
  }
}

function getEventColor(eventType: InvoiceEventResponse["event_type"]) {
  switch (eventType) {
    case "UPLOADED":
      return "text-primary"
    case "VERIFIED":
      return "text-green-600"
    case "REJECTED":
      return "text-red-600"
    case "PAID":
      return "text-blue-600"
    default:
      return "text-muted-foreground"
  }
}

function getEventAction(event: InvoiceEventResponse): string {
  if (event.description) {
    return event.description
  }

  switch (event.event_type) {
    case "UPLOADED":
      return "Invoice uploaded"
    case "UPDATED":
      return "Invoice updated"
    case "VERIFIED":
      return "Invoice verified"
    case "REJECTED":
      return "Invoice rejected"
    case "PAID":
      return "Invoice marked as paid"
    case "STATUS_CHANGED":
      return "Invoice status changed"
    default:
      return "Invoice event"
  }
}

export function InvoiceHistory({ invoiceId }: InvoiceHistoryProps) {
  const [events, setEvents] = useState<InvoiceEventResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 5

  useEffect(() => {
    async function loadEvents() {
      try {
        setLoading(true)
        setError(null)
        console.log(`[InvoiceHistory] Loading events for invoice ${invoiceId}`)
        const data = await getInvoiceEvents(Number(invoiceId))
        console.log(`[InvoiceHistory] Loaded ${data.length} events for invoice ${invoiceId}`, data)
        setEvents(data)
      } catch (err) {
        console.error(`[InvoiceHistory] Error loading events for invoice ${invoiceId}:`, err)
        setError(err instanceof Error ? err.message : "Failed to load events")
      } finally {
        setLoading(false)
      }
    }

    if (invoiceId) {
      loadEvents()
    } else {
      console.warn("[InvoiceHistory] No invoiceId provided")
    }
  }, [invoiceId])

  // Слушаем события обновления истории
  useEffect(() => {
    const handleHistoryUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<{ invoiceId: number }>
      // Обновляем историю только если событие относится к текущему invoice
      if (customEvent.detail?.invoiceId === Number(invoiceId)) {
        console.log(`[InvoiceHistory] Received update event for invoice ${invoiceId}`)
        // Перезагружаем события
        async function reloadEvents() {
          try {
            setError(null)
            const data = await getInvoiceEvents(Number(invoiceId))
            console.log(`[InvoiceHistory] Reloaded ${data.length} events for invoice ${invoiceId}`, data)
            setEvents(data)
          } catch (err) {
            console.error(`[InvoiceHistory] Error reloading events for invoice ${invoiceId}:`, err)
            setError(err instanceof Error ? err.message : "Failed to reload events")
          }
        }
        reloadEvents()
      }
    }

    window.addEventListener("invoiceHistoryUpdated", handleHistoryUpdate as EventListener)
    
    return () => {
      window.removeEventListener("invoiceHistoryUpdated", handleHistoryUpdate as EventListener)
    }
  }, [invoiceId])

  // Сбрасываем на первую страницу при изменении событий
  useEffect(() => {
    setCurrentPage(1)
  }, [events.length])

  if (loading) {
    return (
      <Card className="p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-foreground">Activity History</h2>
          <p className="text-sm text-muted-foreground mt-1">Timeline of invoice processing</p>
        </div>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className="p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-foreground">Activity History</h2>
          <p className="text-sm text-muted-foreground mt-1">Timeline of invoice processing</p>
        </div>
        <div className="text-center py-8">
          <p className="text-destructive">{error}</p>
        </div>
      </Card>
    )
  }

  // Вычисляем пагинацию
  const totalPages = Math.ceil(events.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedEvents = events.slice(startIndex, endIndex)

  if (events.length === 0) {
    return (
      <Card className="p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-foreground">Activity History</h2>
          <p className="text-sm text-muted-foreground mt-1">Timeline of invoice processing</p>
        </div>
        <div className="text-center py-8">
          <p className="text-sm text-muted-foreground">No events found</p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="p-6">
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-foreground">Activity History</h2>
        <p className="text-sm text-muted-foreground mt-1">Timeline of invoice processing</p>
      </div>

      <div className="space-y-4">
        {paginatedEvents.map((event, index) => {
          const Icon = getEventIcon(event.event_type)
          const color = getEventColor(event.event_type)
          const action = getEventAction(event)
          const isLastInPage = index === paginatedEvents.length - 1
          const isLastEvent = startIndex + index === events.length - 1

          return (
            <div key={event.id} className="flex gap-3">
              <div className="relative">
                <div className={`flex h-8 w-8 items-center justify-center rounded-full bg-muted ${color}`}>
                  <Icon className="h-4 w-4" />
                </div>
                {!isLastInPage && !isLastEvent && <div className="absolute left-4 top-8 h-4 w-px bg-border" />}
              </div>
              <div className="flex-1 pt-1">
                <p className="text-sm font-medium text-foreground">{action}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {event.user_name || (event.user_id ? `User ${event.user_id}` : "System")} • {formatTimestamp(event.created_at)}
                </p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Пагинация */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between border-t pt-4">
          <div className="text-sm text-muted-foreground">
            Showing {startIndex + 1} to {Math.min(endIndex, events.length)} of {events.length} events
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Previous
            </Button>
            <div className="text-sm text-muted-foreground">
              Page {currentPage} of {totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
