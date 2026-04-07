"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { CheckCircle, X, Loader2, User } from "lucide-react"
import { 
  getPurchaseOrder, 
  approvePurchaseOrder, 
  rejectPurchaseOrder,
  getCurrentUser,
  getPurchaseOrderHistory,
  type PurchaseOrderResponse,
  type UserResponse,
  type PurchaseOrderHistoryResponse
} from "@/lib/api"
import { useRouter } from "next/navigation"

interface PurchaseOrderApprovalWorkflowProps {
  purchaseOrderId: string
}

export function PurchaseOrderApprovalWorkflow({ purchaseOrderId }: PurchaseOrderApprovalWorkflowProps) {
  const router = useRouter()
  const [po, setPo] = useState<PurchaseOrderResponse | null>(null)
  const [currentUser, setCurrentUser] = useState<UserResponse | null>(null)
  const [history, setHistory] = useState<PurchaseOrderHistoryResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [comment, setComment] = useState("")
  const [processing, setProcessing] = useState(false)

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true)
        const [poData, userData, historyData] = await Promise.all([
          getPurchaseOrder(Number(purchaseOrderId)),
          getCurrentUser(),
          getPurchaseOrderHistory(Number(purchaseOrderId)).catch(() => [])
        ])
        setPo(poData)
        setCurrentUser(userData)
        setHistory(historyData)
      } catch (err) {
        console.error("Error loading data:", err)
      } finally {
        setLoading(false)
      }
    }

    if (purchaseOrderId) {
      loadData()
    }
  }, [purchaseOrderId])

  // Check if current user can approve/reject (must be ADMIN or FINANCE_MANAGER for the tenant)
  const canApproveReject = () => {
    if (!currentUser || !po) return false
    
    const participation = currentUser.participations.find(p => p.tenant_id === po.tenant_id)
    if (!participation) return false
    
    // Backend returns "Admin" and "Finance Manager" (from TenantRoleEnum)
    return participation.role === "Admin" || participation.role === "Finance Manager"
  }

  const handleApprove = async () => {
    if (!canApproveReject()) {
      alert("Only ADMIN or FINANCE_MANAGER can approve purchase orders")
      return
    }

    try {
      setProcessing(true)
      await approvePurchaseOrder(Number(purchaseOrderId), { comment: comment.trim() || undefined })
      // Reload the page to show updated status
      router.refresh()
      // Reload purchase order data and history
      const [updatedPo, updatedHistory] = await Promise.all([
        getPurchaseOrder(Number(purchaseOrderId)),
        getPurchaseOrderHistory(Number(purchaseOrderId))
      ])
      setPo(updatedPo)
      setHistory(updatedHistory)
      setComment("")
      
      // Dispatch event to notify lifecycle log to refresh
      window.dispatchEvent(new CustomEvent("purchaseOrderUpdated", {
        detail: { purchaseOrderId: Number(purchaseOrderId) }
      }))
    } catch (err) {
      console.error("Error approving purchase order:", err)
      alert(err instanceof Error ? err.message : "Failed to approve purchase order")
    } finally {
      setProcessing(false)
    }
  }

  const handleReject = async () => {
    if (!canApproveReject()) {
      alert("Only ADMIN or FINANCE_MANAGER can reject purchase orders")
      return
    }

    try {
      setProcessing(true)
      await rejectPurchaseOrder(Number(purchaseOrderId), { comment: comment.trim() || undefined })
      // Reload the page to show updated status
      router.refresh()
      // Reload purchase order data and history
      const [updatedPo, updatedHistory] = await Promise.all([
        getPurchaseOrder(Number(purchaseOrderId)),
        getPurchaseOrderHistory(Number(purchaseOrderId))
      ])
      setPo(updatedPo)
      setHistory(updatedHistory)
      setComment("")
      
      // Dispatch event to notify lifecycle log to refresh
      window.dispatchEvent(new CustomEvent("purchaseOrderUpdated", {
        detail: { purchaseOrderId: Number(purchaseOrderId) }
      }))
    } catch (err) {
      console.error("Error rejecting purchase order:", err)
      alert(err instanceof Error ? err.message : "Failed to reject purchase order")
    } finally {
      setProcessing(false)
    }
  }

  if (loading) {
    return (
      <Card className="p-6 gap-0">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (!po) {
    return (
      <Card className="p-6 gap-0">
        <p className="text-destructive">Purchase order not found</p>
      </Card>
    )
  }

  const isPendingApproval = po.status === "PENDING_APPROVAL"

  // Find the most recent approval/rejection entry from history
  // History is already sorted by date descending (newest first) from the API
  const approvalEntry = history.find(
    entry => entry.new_status === "APPROVED" || entry.new_status === "REJECTED"
  )
  const approverName = approvalEntry?.user_name || (approvalEntry?.user_id ? `User ${approvalEntry.user_id}` : null)
  const approvalDate = approvalEntry?.update_date ? new Date(approvalEntry.update_date) : null

  return (
    <Card className="p-6 gap-0">
      <h2 className="text-lg font-semibold text-foreground mb-4 pb-2.5 border-b">Approval Workflow</h2>
      
      <div className="space-y-4 mt-[10px]">
        {/* First Approver - Completed */}
        <div className="p-4 rounded-lg bg-muted/30 border">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="h-4 w-4 text-green-500" />
            <span className="text-sm font-medium text-foreground">
              {po.ship_to_contact_name || "Requester"}
            </span>
            <Badge variant="secondary" className="text-xs">Completed</Badge>
          </div>
          <p className="text-xs text-muted-foreground mb-2">
            {new Date(po.created_at).toLocaleString()}
          </p>
          <p className="text-sm text-muted-foreground">
            Purchase order submitted
          </p>
        </div>

        {/* Current Approver */}
        {isPendingApproval && (
          <div className="p-4 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
            {canApproveReject() ? (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <div className="h-2 w-2 rounded-full bg-green-500"></div>
                  <span className="text-sm font-medium text-foreground">
                    {currentUser?.full_name || "Approver"}
                  </span>
                  <Badge variant="default" className="bg-green-500 text-white text-xs">Current</Badge>
                </div>
                <p className="text-xs text-muted-foreground mb-4">
                  Awaiting your approval
                </p>
                
                <div className="space-y-3">
                  <Textarea
                    placeholder="Add approval notes or rejection reason..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    className="min-h-[80px]"
                    disabled={processing}
                  />
                  
                  <div className="flex gap-2">
                    <Button
                      onClick={handleApprove}
                      disabled={processing}
                      className="flex-1 bg-green-600 hover:bg-green-700"
                    >
                      {processing ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <CheckCircle className="h-4 w-4 mr-2" />
                      )}
                      Approve
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={handleReject}
                      disabled={processing}
                      className="flex-1"
                    >
                      {processing ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <X className="h-4 w-4 mr-2" />
                      )}
                      Reject
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500"></div>
                <p className="text-sm text-muted-foreground">
                  Waiting for approval
                </p>
              </div>
            )}
          </div>
        )}

        {/* Approved Status */}
        {po.status === "APPROVED" && (
          <div className="p-4 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span className="text-sm font-medium text-foreground">
                {approverName || "Approver"}
              </span>
              <Badge variant="secondary" className="text-xs">Approved</Badge>
            </div>
            <p className="text-xs text-muted-foreground mb-2">
              {approvalDate ? approvalDate.toLocaleString() : new Date(po.updated_at).toLocaleString()}
            </p>
            <p className="text-sm text-muted-foreground">
              Purchase order approved{approvalEntry?.comment ? ` - ${approvalEntry.comment}` : ""}
            </p>
          </div>
        )}

        {/* Rejected Status */}
        {po.status === "REJECTED" && (
          <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
            <div className="flex items-center gap-2 mb-2">
              <X className="h-4 w-4 text-red-500" />
              <span className="text-sm font-medium text-foreground">
                {approverName || "Approver"}
              </span>
              <Badge variant="destructive" className="text-xs">Rejected</Badge>
            </div>
            <p className="text-xs text-muted-foreground mb-2">
              {approvalDate ? approvalDate.toLocaleString() : new Date(po.updated_at).toLocaleString()}
            </p>
            <p className="text-sm text-muted-foreground">
              Purchase order rejected{approvalEntry?.comment ? ` - ${approvalEntry.comment}` : ""}
            </p>
          </div>
        )}
      </div>
    </Card>
  )
}



