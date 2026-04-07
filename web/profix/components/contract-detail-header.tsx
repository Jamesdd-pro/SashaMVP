"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Edit, Download, CheckCircle, X } from "lucide-react"
import { getContract, approveContract, rejectContract, type ContractResponse } from "@/lib/api"
import { Loader2 } from "lucide-react"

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

function formatContractId(id: number): string {
  return `CNT-${String(id).padStart(3, "0")}`
}

export function ContractDetailHeader({ contractId }: { contractId: string }) {
  const router = useRouter()
  const [contract, setContract] = useState<ContractResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [updatingStatus, setUpdatingStatus] = useState(false)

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

  const handleApprove = async () => {
    if (!contract) return

    try {
      setUpdatingStatus(true)
      const updatedContract = await approveContract(Number(contractId), {})
      setContract(updatedContract)
      // Dispatch event to notify activity log to refresh
      window.dispatchEvent(new CustomEvent("contractUpdated", {
        detail: { contractId: Number(contractId) }
      }))
      router.refresh()
    } catch (err) {
      console.error("Error approving contract:", err)
      alert(err instanceof Error ? err.message : "Failed to approve contract")
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handleReject = async () => {
    if (!contract) return

    try {
      setUpdatingStatus(true)
      const updatedContract = await rejectContract(Number(contractId), {})
      setContract(updatedContract)
      // Dispatch event to notify activity log to refresh
      window.dispatchEvent(new CustomEvent("contractUpdated", {
        detail: { contractId: Number(contractId) }
      }))
      router.refresh()
    } catch (err) {
      console.error("Error rejecting contract:", err)
      alert(err instanceof Error ? err.message : "Failed to reject contract")
    } finally {
      setUpdatingStatus(false)
    }
  }

  if (loading || !contract) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const status = statusConfig[contract.status] || statusConfig.ACTIVE

  return (
    <div className="space-y-4">
      {/* Back link */}
      <Link href="/contracts" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Contracts
      </Link>

      {/* Header with title, status, and actions */}
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold text-foreground">{contract.vendor}</h1>
            <Badge className={status.className}>{status.label}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">Contract ID: {formatContractId(contract.id)}</p>
        </div>

        <div className="flex items-center gap-3">
          {contract.status === "PENDING_FOR_APPROVAL" && (
            <>
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={updatingStatus}
              >
                {updatingStatus ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <X className="h-4 w-4 mr-2" />
                    Reject
                  </>
                )}
              </Button>
              <Button
                onClick={handleApprove}
                disabled={updatingStatus}
              >
                {updatingStatus ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Approve
                  </>
                )}
              </Button>
            </>
          )}
          <Button
            variant="outline"
            onClick={() => router.push(`/contracts/${contractId}/edit`)}
          >
            <Edit className="h-4 w-4 mr-2" />
            Edit Contract
          </Button>
          <Button variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Download PDF
          </Button>
        </div>
      </div>
    </div>
  )
}

