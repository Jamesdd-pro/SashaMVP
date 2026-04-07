"use client"

import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { Building2, RefreshCw, FileText, Percent, Calendar, DollarSign, Users, Receipt, CreditCard } from "lucide-react"
import { getContract, type ContractResponse } from "@/lib/api"
import { Loader2 } from "lucide-react"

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

function calculateContractTerm(startDate: string, endDate: string): string {
  const start = new Date(startDate)
  const end = new Date(endDate)
  const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth())
  return `${months} months`
}

const frequencyLabels = {
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  HALF_YEARLY: "Semi-annual",
  YEARLY: "Yearly",
  ONE_TIME: "One Time",
  CUSTOM: "Custom",
}

export function ContractDetails({ contractId }: { contractId: string }) {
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

    // Listen for contract updates
    const handleContractUpdated = (event: CustomEvent) => {
      if (event.detail?.contractId === Number(contractId)) {
        loadContract()
      }
    }

    window.addEventListener("contractUpdated", handleContractUpdated as EventListener)
    return () => {
      window.removeEventListener("contractUpdated", handleContractUpdated as EventListener)
    }
  }, [contractId])

  // Auto-refresh when contract is processing
  useEffect(() => {
    if (!contract || (contract.status !== "NEW" && contract.status !== "PROCESSING")) {
      return
    }

    const interval = setInterval(async () => {
      try {
        const data = await getContract(Number(contractId))
        const previousStatus = contract.status
        setContract(data)
        // If status changed, dispatch event to notify other components
        if (data.status !== previousStatus) {
          window.dispatchEvent(new CustomEvent("contractUpdated", {
            detail: { contractId: Number(contractId) }
          }))
        }
      } catch (error) {
        console.error("Error refreshing contract:", error)
      }
    }, 3000) // Poll every 3 seconds

    return () => clearInterval(interval)
  }, [contractId, contract?.status])

  if (loading || !contract) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  const contractTerm = calculateContractTerm(contract.contract_start_date, contract.contract_end_date)

  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold text-foreground mb-6">Contract Details</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Column */}
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <Building2 className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-xs text-muted-foreground mb-1">Vendor</p>
              <p className="text-sm font-semibold text-foreground">{contract.vendor}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <RefreshCw className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-xs text-muted-foreground mb-1">Billing Frequency</p>
              <p className="text-sm font-semibold text-foreground">{frequencyLabels[contract.billing_frequency]}</p>
            </div>
          </div>

          {contract.tax_id && (
            <div className="flex items-start gap-3">
              <FileText className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-1">Tax ID</p>
                <p className="text-sm font-semibold text-foreground">{contract.tax_id}</p>
              </div>
            </div>
          )}

          {contract.tax_rate && (
            <div className="flex items-start gap-3">
              <Percent className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-1">Tax Rate</p>
                <p className="text-sm font-semibold text-foreground">{parseFloat(contract.tax_rate).toFixed(1)}%</p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3">
            <Calendar className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-xs text-muted-foreground mb-1">Contract Period</p>
              <p className="text-sm font-semibold text-foreground">
                {formatDate(contract.contract_start_date)} - {formatDate(contract.contract_end_date)}
              </p>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <DollarSign className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-xs text-muted-foreground mb-1">Contract Amount</p>
              <p className="text-sm font-semibold text-foreground">{formatCurrency(contract.amount)}</p>
            </div>
          </div>

          {contract.subscription_payment && (
            <div className="flex items-start gap-3">
              <DollarSign className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-1">Subscription Payment</p>
                <p className="text-sm font-semibold text-foreground">{formatCurrency(contract.subscription_payment)}</p>
              </div>
            </div>
          )}

          {contract.additional_payments && parseFloat(contract.additional_payments) > 0 && (
            <div className="flex items-start gap-3">
              <DollarSign className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-1">Additional Payments</p>
                <p className="text-sm font-semibold text-foreground">{formatCurrency(contract.additional_payments)}</p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3">
            <Calendar className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-xs text-muted-foreground mb-1">Contract Term</p>
              <p className="text-sm font-semibold text-foreground">{contractTerm}</p>
            </div>
          </div>

          {contract.department && (
            <div className="flex items-start gap-3">
              <Users className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-1">Department</p>
                <p className="text-sm font-semibold text-foreground">{contract.department}</p>
              </div>
            </div>
          )}

          {contract.tax_treatment && (
            <div className="flex items-start gap-3">
              <Receipt className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-1">Tax Treatment</p>
                <p className="text-sm font-semibold text-foreground">{contract.tax_treatment}</p>
              </div>
            </div>
          )}

          {contract.payment_terms && (
            <div className="flex items-start gap-3">
              <CreditCard className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-1">Payment Terms</p>
                <p className="text-sm font-semibold text-foreground">{contract.payment_terms}</p>
              </div>
            </div>
          )}
        </div>
      </div>

    </Card>
  )
}

