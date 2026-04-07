"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Loader2, DollarSign, RefreshCw, Calendar, Building2, FileCheck } from "lucide-react"
import { useContractFilters } from "@/contexts/contract-filters-context"
import { getContracts, type ContractResponse } from "@/lib/api"

const statusConfig = {
  NEW: { label: "New", className: "bg-gray-500 text-white border-transparent rounded-full px-3 py-1" },
  PROCESSING: { label: "Processing", className: "bg-blue-400 text-white border-transparent rounded-full px-3 py-1" },
  PENDING_FOR_APPROVAL: { label: "Pending Approval", className: "bg-yellow-500 text-white border-transparent rounded-full px-3 py-1" },
  APPROVED: { label: "Approved", className: "bg-[var(--primary)] text-white border-transparent rounded-full px-3 py-1" },
  REJECTED: { label: "Rejected", className: "bg-red-500 text-white border-transparent rounded-full px-3 py-1" },
  ACTIVE: { label: "Active", className: "bg-primary text-white border-transparent rounded-full px-3 py-1" },
  EXPIRING_SOON: { label: "Expiring Soon", className: "bg-orange-500 text-white border-transparent rounded-full px-3 py-1" },
  EXPIRED: { label: "Expired", className: "bg-gray-500 text-white border-transparent rounded-full px-3 py-1" },
}

const frequencyLabels = {
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  HALF_YEARLY: "Semi-annual",
  YEARLY: "Yearly",
  ONE_TIME: "One Time",
  CUSTOM: "Custom",
}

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

function formatContractId(id: number): string {
  return `CNT-${String(id).padStart(3, "0")}`
}

function calculateNextInvoiceDate(
  startDate: string,
  endDate: string,
  frequency: "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY" | "ONE_TIME" | "CUSTOM",
  billingIntervalMonths?: number | null
): string | null {
  if (frequency === "ONE_TIME" || frequency === "CUSTOM") {
    return null
  }
  
  const start = new Date(startDate)
  const end = new Date(endDate)
  const now = new Date()
  
  // If contract hasn't started yet, return start date
  if (now < start) {
    return formatDate(startDate)
  }
  
  // If contract has ended, return null
  if (now > end) {
    return null
  }
  
  // Calculate next invoice date based on frequency
  let nextDate = new Date(start)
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
  
  // Find the next invoice date after today
  while (nextDate <= now && nextDate <= end) {
    nextDate = new Date(nextDate)
    nextDate.setMonth(nextDate.getMonth() + monthsToAdd)
  }
  
  // If next date exceeds end date, return null
  if (nextDate > end) {
    return null
  }
  
  return formatDate(nextDate.toISOString())
}

export function ContractCards() {
  const { filters } = useContractFilters()
  const [contracts, setContracts] = useState<ContractResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadContracts = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (!selectedTenantId) {
        setError("No tenant selected")
        setLoading(false)
        return
      }

      const data = await getContracts(Number(selectedTenantId))
      setContracts(data)
    } catch (err) {
      console.error("Error loading contracts:", err)
      setError(err instanceof Error ? err.message : "Error loading contracts")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadContracts()
    
    // Reload when tenant changes
    const handleTenantChange = () => {
      loadContracts()
    }
    
    // Reload when contracts are updated
    const handleContractsUpdated = () => {
      loadContracts()
    }
    
    window.addEventListener("tenantChanged", handleTenantChange)
    window.addEventListener("contractsUpdated", handleContractsUpdated)
    return () => {
      window.removeEventListener("tenantChanged", handleTenantChange)
      window.removeEventListener("contractsUpdated", handleContractsUpdated)
    }
  }, [])

  // Check if any contracts are in processing state (NEW or PROCESSING status)
  const hasProcessingContracts = contracts.some(
    (contract) => contract.status === "NEW" || contract.status === "PROCESSING"
  )

  // Auto-refresh effect: poll every 3 seconds when there are processing contracts
  useEffect(() => {
    if (!hasProcessingContracts) return

    const interval = setInterval(() => {
      loadContracts()
    }, 3000) // Poll every 3 seconds

    return () => clearInterval(interval)
  }, [hasProcessingContracts, loadContracts])

  // Filter contracts
  const filteredContracts = contracts.filter((contract) => {
    // Search query filter
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase()
      const matchesSearch =
        contract.vendor?.toLowerCase().includes(query)
      if (!matchesSearch) return false
    }

    // Supplier filter
    if (filters.supplierFilter !== "all") {
      if (contract.vendor !== filters.supplierFilter) {
        return false
      }
    }

    // Department filter
    if (filters.departmentFilter !== "all") {
      if (contract.department !== filters.departmentFilter) {
        return false
      }
    }

    return true
  })

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center justify-center py-12">
          <FileCheck className="h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-sm text-muted-foreground mb-2">Error loading contracts</p>
          <p className="text-xs text-muted-foreground">{error}</p>
        </div>
      </Card>
    )
  }

  if (filteredContracts.length === 0 && contracts.length === 0) {
    return (
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center justify-center py-12">
          <FileCheck className="h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-sm text-muted-foreground">
            No contracts found
          </p>
        </div>
      </Card>
    )
  }

  if (filteredContracts.length === 0 && contracts.length > 0) {
    return (
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center justify-center py-12">
          <FileCheck className="h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-sm text-muted-foreground">
            No contracts match your filters
          </p>
        </div>
      </Card>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {filteredContracts.map((contract) => {
        const statusConfig_item = statusConfig[contract.status] || statusConfig.ACTIVE
        const nextInvoiceDate = calculateNextInvoiceDate(
          contract.contract_start_date,
          contract.contract_end_date,
          contract.billing_frequency,
          contract.billing_interval_months || null
        )
        
        return (
          <Link key={contract.id} href={`/contracts/${contract.id}`}>
            <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer h-full flex flex-col">
              {/* Header with title, ID, and status */}
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h3 className="text-xl font-bold text-foreground mb-1">
                    {contract.vendor || <span className="text-muted-foreground italic">No vendor</span>}
                  </h3>
                  <p className="text-sm text-muted-foreground">{contract.id ? formatContractId(contract.id) : "No ID"}</p>
                </div>
                <Badge className={statusConfig_item.className}>
                  {statusConfig_item.label}
                </Badge>
              </div>

              {/* Contract details with labels */}
              <div className="space-y-4 flex-1">
                <div className="flex items-start gap-3">
                  <DollarSign className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-xs text-muted-foreground mb-0.5">Contract Amount</p>
                    <p className="text-sm font-semibold text-foreground">
                      {contract.amount ? formatCurrency(contract.amount) : <span className="text-muted-foreground italic">No data</span>}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <RefreshCw className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-xs text-muted-foreground mb-0.5">Frequency</p>
                    <p className="text-sm font-semibold text-foreground">
                      {contract.billing_frequency && frequencyLabels[contract.billing_frequency] 
                        ? frequencyLabels[contract.billing_frequency] 
                        : <span className="text-muted-foreground italic">No data</span>}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Calendar className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-xs text-muted-foreground mb-0.5">Next Expected Invoice</p>
                    <p className="text-sm font-semibold text-foreground">
                      {nextInvoiceDate ? nextInvoiceDate : <span className="text-muted-foreground italic">No data</span>}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Building2 className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-xs text-muted-foreground mb-0.5">Department</p>
                    <p className="text-sm font-semibold text-foreground">
                      {contract.department ? contract.department : <span className="text-muted-foreground italic">No data</span>}
                    </p>
                  </div>
                </div>

                {/* Contract Period in separate box */}
                <div className="mt-4 pt-4 border-t">
                  <div className="bg-muted/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground mb-1">Contract Period</p>
                    <p className="text-sm font-semibold text-foreground">
                      {contract.contract_start_date && contract.contract_end_date
                        ? `${formatDate(contract.contract_start_date)} - ${formatDate(contract.contract_end_date)}`
                        : <span className="text-muted-foreground italic">No data</span>}
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </Link>
        )
      })}
    </div>
  )
}

