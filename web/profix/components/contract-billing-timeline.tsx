"use client"

import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Clock, CheckCircle2, AlertCircle, Loader2 } from "lucide-react"
import { getContract, type ContractResponse } from "@/lib/api"
import Link from "next/link"

function formatDate(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

function formatCurrency(amount: string): string {
  const numAmount = parseFloat(amount)
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numAmount)
}

function formatMonthYear(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" })
}

function calculateInvoiceDates(
  startDate: string,
  endDate: string,
  frequency: "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY" | "ONE_TIME" | "CUSTOM",
  contractAmount: string,
  subscriptionPayment?: string | null,
  additionalPayments?: string | null,
  billingIntervalMonths?: number | null
): Array<{
  month: string
  dueDate: string
  status: "upcoming" | "paid" | "overdue"
  invoiceId?: string
  amount: string
}> {
  if (frequency === "ONE_TIME" || frequency === "CUSTOM") {
    return []
  }

  const start = new Date(startDate)
  const end = new Date(endDate)
  const now = new Date()
  
  const invoices: Array<{
    month: string
    dueDate: string
    status: "upcoming" | "paid" | "overdue"
    invoiceId?: string
    amount: string
  }> = []

  let currentDate = new Date(start)
  let monthsToAdd = 0

  switch (frequency) {
    case "MONTHLY":
      monthsToAdd = 1
      break
    case "QUARTERLY":
      monthsToAdd = 3
      break
    case "HALF_YEARLY":
      monthsToAdd = 6
      break
    case "YEARLY":
      monthsToAdd = 12
      break
  }

  // Use subscription payment if available, otherwise fall back to contract amount
  const periodicAmount = subscriptionPayment && parseFloat(subscriptionPayment) > 0 
    ? subscriptionPayment 
    : contractAmount
  
  // Parse additional payments amount
  const additionalAmount = additionalPayments ? parseFloat(additionalPayments) : 0

  let invoiceNumber = 0
  let isFirstInvoice = true
  
  while (currentDate <= end) {
    const dueDate = new Date(currentDate)
    dueDate.setDate(15) // Due on 15th of each period

    // Only create invoice if the due date is within the contract period
    if (dueDate <= end) {
      let status: "upcoming" | "paid" | "overdue" = "upcoming"
      if (dueDate < now) {
        // Past due - mark as overdue for now (in real app, check if invoice exists)
        status = "overdue"
      }

      // Calculate amount: periodic payment + additional payments (only for first invoice)
      let invoiceAmount = parseFloat(periodicAmount)
      if (isFirstInvoice && additionalAmount > 0) {
        invoiceAmount += additionalAmount
      }

      invoices.push({
        month: formatMonthYear(currentDate.toISOString()),
        dueDate: dueDate.toISOString(),
        status,
        amount: invoiceAmount.toFixed(2),
      })
      
      isFirstInvoice = false
    }

    // Move to next period
    currentDate = new Date(currentDate)
    currentDate.setMonth(currentDate.getMonth() + monthsToAdd)
    
    // Break if next period would be after contract end
    if (currentDate > end) {
      break
    }
    
    invoiceNumber++
  }

  // Reverse to show most recent first, then sort by due date
  return invoices.reverse().sort((a, b) => new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime())
}

export function ContractBillingTimeline({ contractId }: { contractId: string }) {
  const [contract, setContract] = useState<ContractResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadContract() {
      try {
        setLoading(true)
        const data = await getContract(Number(contractId))
        setContract(data)
      } catch (error) {
        console.error("Error loading contract:", error)
      } finally {
        setLoading(false)
      }
    }

    loadContract()
  }, [contractId])

  if (loading || !contract) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  const invoices = calculateInvoiceDates(
    contract.contract_start_date,
    contract.contract_end_date,
    contract.billing_frequency,
    contract.amount,
    contract.subscription_payment || null,
    contract.additional_payments || null,
    contract.billing_interval_months || null
  )

  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold text-foreground mb-6">Billing Timeline</h2>
      
      <div className="space-y-4">
        {invoices.map((invoice, index) => {
          const isLast = index === invoices.length - 1
          const statusConfig = {
            upcoming: {
              icon: Clock,
              className: "bg-muted text-muted-foreground",
              badgeClass: "bg-green-50 text-green-700 border-green-200",
              label: "Upcoming",
            },
            paid: {
              icon: CheckCircle2,
              className: "bg-green-500 text-white",
              badgeClass: "bg-green-50 text-green-700 border-green-200",
              label: "Paid",
            },
            overdue: {
              icon: AlertCircle,
              className: "bg-red-500 text-white",
              badgeClass: "bg-red-50 text-red-700 border-red-200",
              label: "Overdue",
            },
          }

          const config = statusConfig[invoice.status]
          const Icon = config.icon

          return (
            <div key={invoice.dueDate} className="flex gap-4">
              {/* Timeline line */}
              <div className="flex flex-col items-center">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${config.className} flex-shrink-0`}>
                  <Icon className="h-5 w-5" />
                </div>
                {!isLast && <div className="w-0.5 h-full bg-border mt-2" />}
              </div>

              {/* Content */}
              <div className={`flex-1 pb-4 ${invoice.status === "overdue" ? "bg-red-50/50 p-4 rounded-lg" : ""}`}>
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-semibold text-foreground">{invoice.month}</p>
                      <Badge variant="outline" className={config.badgeClass}>
                        {config.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Due: {formatDate(invoice.dueDate)}
                      {invoice.invoiceId && ` • ${invoice.invoiceId}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-foreground">{formatCurrency(invoice.amount)}</p>
                    {invoice.status === "paid" && invoice.invoiceId && (
                      <Link 
                        href={`/invoices/${invoice.invoiceId}`}
                        className="text-xs text-primary hover:underline mt-1 inline-block"
                      >
                        View Invoice →
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Legend */}
      <div className="mt-6 pt-6 border-t">
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-green-500" />
            <span>Paid</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-muted" />
            <span>Upcoming</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            <span>Missing/Overdue</span>
          </div>
        </div>
      </div>
    </Card>
  )
}

