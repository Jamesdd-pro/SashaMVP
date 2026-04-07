"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FileText, Loader2, ShoppingCart, FileCheck } from "lucide-react"
import {
  getInvoiceLinkedPurchaseOrders,
  getInvoiceLinkedContracts,
  type InvoiceLinkedPurchaseOrderResponse,
  type InvoiceLinkedContractResponse,
} from "@/lib/api"

interface InvoiceLinkedDocumentsProps {
  invoiceId: string
}

function formatDate(dateString: string | null): string {
  if (!dateString) return "N/A"
  const date = new Date(dateString)
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
}

function formatCurrency(amount: number | null, currency: string = "EUR"): string {
  if (amount === null) return "N/A"
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

function getStatusColor(status: string | null): string {
  if (!status) return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200"
  const statusLower = status.toLowerCase()
  if (statusLower === "approved") return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
  if (statusLower === "rejected") return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
  if (statusLower === "pending_approval") return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
  if (statusLower === "draft") return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
  if (statusLower === "active") return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
  if (statusLower === "expired") return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
  return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200"
}

export function InvoiceLinkedDocuments({ invoiceId }: InvoiceLinkedDocumentsProps) {
  const [linkedPurchaseOrders, setLinkedPurchaseOrders] = useState<InvoiceLinkedPurchaseOrderResponse[]>([])
  const [linkedContracts, setLinkedContracts] = useState<InvoiceLinkedContractResponse[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true)
        console.log(`Loading linked documents for invoice ${invoiceId}`)
        const [poData, contractData] = await Promise.all([
          getInvoiceLinkedPurchaseOrders(Number(invoiceId)),
          getInvoiceLinkedContracts(Number(invoiceId))
        ])
        console.log(`Loaded ${poData.length} purchase orders and ${contractData.length} contracts for invoice ${invoiceId}`)
        setLinkedPurchaseOrders(poData)
        setLinkedContracts(contractData)
      } catch (err) {
        console.error("Error loading linked documents:", err)
        // Set empty arrays on error to show empty state
        setLinkedPurchaseOrders([])
        setLinkedContracts([])
      } finally {
        setLoading(false)
      }
    }

    if (invoiceId) {
      loadData()
    }
  }, [invoiceId])

  if (loading) {
    return (
      <Card className="p-6 gap-0">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  return (
    <Card className="p-6 gap-0">
      <div className="flex items-center justify-between mb-4 pb-2.5 border-b">
        <h3 className="text-lg font-semibold">Linked Documents</h3>
      </div>

      <div className="mt-[10px] space-y-6">
        {/* Purchase Orders Section */}
        <div>
          <h4 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
            <ShoppingCart className="h-4 w-4" />
            Purchase Orders
          </h4>
          {linkedPurchaseOrders.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground bg-gray-50 dark:bg-gray-900 rounded-lg">
              <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No linked purchase orders</p>
            </div>
          ) : (
            <div className="space-y-3">
              {linkedPurchaseOrders.map((linkedPO) => (
                <div
                  key={linkedPO.id}
                  className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm p-4"
                >
                  <Link 
                    href={`/purchase-orders/${linkedPO.purchase_order_id}`}
                    className="flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <FileText className="h-5 w-5 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                          {linkedPO.po_number}
                        </p>
                        {linkedPO.match_percentage !== null && (
                          <Badge className="text-xs font-semibold bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 border-0 px-2 py-0.5 rounded-full">
                            {Math.round(linkedPO.match_percentage)}% match
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                        <span>{formatDate(linkedPO.order_date)}</span>
                        <span>{formatCurrency(linkedPO.total_amount, linkedPO.currency)}</span>
                      </div>
                    </div>
                    <Badge className={`text-xs font-semibold border-0 px-2 py-0.5 rounded-full ${getStatusColor(linkedPO.status)}`}>
                      {linkedPO.status.replace("_", " ").toUpperCase()}
                    </Badge>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Contracts Section */}
        <div>
          <h4 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
            <FileCheck className="h-4 w-4" />
            Contracts
          </h4>
          {linkedContracts.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground bg-gray-50 dark:bg-gray-900 rounded-lg">
              <FileCheck className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No linked contracts</p>
            </div>
          ) : (
            <div className="space-y-3">
              {linkedContracts.map((linkedContract) => (
                <div
                  key={linkedContract.id}
                  className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm p-4"
                >
                  <Link 
                    href={`/contracts/${linkedContract.contract_id}`}
                    className="flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <FileCheck className="h-5 w-5 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                          {linkedContract.vendor}
                        </p>
                        {linkedContract.match_percentage !== null && (
                          <Badge className="text-xs font-semibold bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 border-0 px-2 py-0.5 rounded-full">
                            {Math.round(linkedContract.match_percentage)}% match
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                        <span>{formatCurrency(parseFloat(linkedContract.amount || "0"), "EUR")}</span>
                        <span>{formatDate(linkedContract.contract_start_date)} - {formatDate(linkedContract.contract_end_date)}</span>
                      </div>
                    </div>
                    <Badge className={`text-xs font-semibold border-0 px-2 py-0.5 rounded-full ${getStatusColor(linkedContract.status)}`}>
                      {linkedContract.status.replace("_", " ").toUpperCase()}
                    </Badge>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

