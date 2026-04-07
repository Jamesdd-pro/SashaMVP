"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ShoppingCart, MoreHorizontal, Loader2, Edit } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { usePurchaseOrderFilters } from "@/contexts/purchase-order-filters-context"
import { getPurchaseOrders, deletePurchaseOrder, type PurchaseOrderResponse } from "@/lib/api"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

// Map backend status to frontend status
const mapStatus = (status: string): "approved" | "pending" | "in-review" | "rejected" => {
  switch (status) {
    case "APPROVED":
      return "approved"
    case "PENDING_APPROVAL":
      return "pending"
    case "DRAFT":
      return "in-review"
    case "REJECTED":
      return "rejected"
    default:
      return "pending"
  }
}

const statusConfig = {
  approved: { label: "Approved", variant: "default" as const, className: "bg-[var(--primary)] text-white border-transparent" },
  pending: { label: "Pending Approval", variant: "secondary" as const, className: "bg-yellow-500 text-white border-transparent" },
  "in-review": { label: "Draft", variant: "default" as const, className: "bg-blue-500 text-white border-transparent" },
  rejected: { label: "Rejected", variant: "destructive" as const, className: undefined },
}

export function PurchaseOrderTable() {
  const router = useRouter()
  const { filters } = usePurchaseOrderFilters()
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [poToDelete, setPoToDelete] = useState<{ id: number; poNumber: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 15

  const loadPurchaseOrders = async () => {
    try {
      setLoading(true)
      setError(null)
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (!selectedTenantId) {
        setError("No tenant selected")
        setLoading(false)
        return
      }

      const data = await getPurchaseOrders(Number(selectedTenantId))
      setPurchaseOrders(data)
    } catch (err) {
      console.error("Error loading purchase orders:", err)
      setError(err instanceof Error ? err.message : "Error loading purchase orders")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPurchaseOrders()

    // Listen for tenant changes
    const handleTenantChange = () => {
      loadPurchaseOrders()
    }
    
    window.addEventListener("tenantChanged", handleTenantChange)
    window.addEventListener("storage", handleTenantChange)

    return () => {
      window.removeEventListener("tenantChanged", handleTenantChange)
      window.removeEventListener("storage", handleTenantChange)
    }
  }, [])

  const handleDeleteClick = (po: { id: number; poNumber: string }) => {
    setPoToDelete(po)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!poToDelete) return

    setDeleting(true)
    try {
      await deletePurchaseOrder(poToDelete.id)
      // Reload purchase orders after deletion
      await loadPurchaseOrders()
      setDeleteDialogOpen(false)
      setPoToDelete(null)
    } catch (error) {
      console.error("Error deleting purchase order:", error)
      setError(error instanceof Error ? error.message : "Failed to delete purchase order")
    } finally {
      setDeleting(false)
    }
  }

  // Map backend data to frontend display format
  const mappedPOs = purchaseOrders.map((po) => {
    // Extract lineItems count from items JSON
    let itemsCount = 0
    if (po.items && typeof po.items === 'object') {
      if (Array.isArray(po.items)) {
        itemsCount = po.items.length
      } else if (po.items.lineItems && Array.isArray(po.items.lineItems)) {
        itemsCount = po.items.lineItems.length
      }
    }
    
    // Convert total_amount to number (it comes as string from backend)
    const totalAmount = typeof po.total_amount === 'number' 
      ? po.total_amount 
      : parseFloat(String(po.total_amount)) || 0
    
    // Format department name (capitalize first letter)
    const formatDepartment = (dept: string | undefined): string => {
      if (!dept) return "N/A"
      const deptMap: Record<string, string> = {
        operations: "Operations",
        it: "IT",
        admin: "Admin",
        facilities: "Facilities",
        marketing: "Marketing",
        hr: "HR",
      }
      return deptMap[dept.toLowerCase()] || dept.charAt(0).toUpperCase() + dept.slice(1)
    }
    
    // Format category name (capitalize and format)
    const formatCategory = (cat: string | undefined): string => {
      if (!cat) return "N/A"
      const catMap: Record<string, string> = {
        "office-supplies": "Office Supplies",
        "hardware": "Hardware",
        "stationery": "Stationery",
        "utilities": "Utilities",
        "transportation": "Transportation",
        "services": "Services",
        "catering": "Catering",
        "software": "Software",
      }
      return catMap[cat.toLowerCase()] || cat.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
    }

    return {
      id: po.id,
      poNumber: po.po_number,
      requester: po.ship_to_contact_name || "N/A",
      items: itemsCount > 0 ? `${itemsCount} item${itemsCount !== 1 ? 's' : ''}` : "0 items",
      department: formatDepartment(po.ship_to_department),
      category: formatCategory(po.category),
      estTotal: `${po.currency || "EUR"} ${totalAmount.toFixed(2)}`,
      status: mapStatus(po.status),
      rawStatus: po.status as "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED",
      orderDate: po.order_date,
    }
  })

  // Filter logic
  const filteredPOs = mappedPOs.filter((po) => {
    // Search query filter
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase()
      const matchesSearch = 
        po.poNumber?.toLowerCase().includes(query) ||
        po.requester?.toLowerCase().includes(query)
      if (!matchesSearch) return false
    }
    
    // Department filter
    if (filters.departmentFilter !== "all") {
      if (po.department?.toLowerCase() !== filters.departmentFilter.toLowerCase()) {
        return false
      }
    }
    
    // Category filter
    if (filters.categoryFilter !== "all") {
      if (po.category?.toLowerCase() !== filters.categoryFilter.toLowerCase()) {
        return false
      }
    }
    
    // Status filter
    if (filters.statusFilter !== "all") {
      if (po.status?.toLowerCase() !== filters.statusFilter.toLowerCase()) {
        return false
      }
    }
    
    return true
  })

  // Pagination logic
  const totalPages = Math.ceil(filteredPOs.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedPOs = filteredPOs.slice(startIndex, endIndex)

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [filters.searchQuery, filters.departmentFilter, filters.categoryFilter, filters.statusFilter])

  if (loading) {
    return (
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 className="h-8 w-8 text-muted-foreground mb-4 animate-spin" />
          <p className="text-sm text-muted-foreground">Loading purchase orders...</p>
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center justify-center py-12">
          <ShoppingCart className="h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-sm text-muted-foreground mb-2">Error loading purchase orders</p>
          <p className="text-xs text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" onClick={loadPurchaseOrders} className="mt-4">
            Retry
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden">
      {paginatedPOs.length === 0 && filteredPOs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12">
          <ShoppingCart className="h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-sm text-muted-foreground">
            {purchaseOrders.length === 0 
              ? "No purchase orders found" 
              : "No purchase orders match your filters"}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full table-fixed">
            <colgroup>
              <col className="w-[140px]" />
              <col className="w-[120px]" />
              <col className="w-[80px]" />
              <col className="w-[120px] hidden md:table-column" />
              <col className="w-[100px] hidden lg:table-column" />
              <col className="w-[120px]" />
              <col className="w-[130px]" />
              <col className="w-[80px]" />
            </colgroup>
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="px-3 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  PO Number
                </th>
                <th className="px-3 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Requester
                </th>
                <th className="px-3 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Items
                </th>
                <th className="px-3 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider hidden md:table-cell">
                  Department
                </th>
                <th className="px-3 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider hidden lg:table-cell">
                  Category
                </th>
                <th className="px-3 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Est. Total
                </th>
                <th className="px-3 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Status
                </th>
                <th className="px-3 py-4 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {paginatedPOs.map((po) => {
                const status = statusConfig[po.status as keyof typeof statusConfig] || statusConfig.pending
                // DRAFT POs go to edit page, others go to details page
                const handleRowClick = () => {
                  if (po.rawStatus === "DRAFT") {
                    router.push(`/purchase-orders/${po.id}/edit`)
                  } else {
                    router.push(`/purchase-orders/${po.id}`)
                  }
                }
                return (
                  <tr
                    key={po.id}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={handleRowClick}
                  >
                    <td className="px-3 py-4">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex h-8 w-8 items-center justify-center rounded bg-muted shrink-0">
                          <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <span className="text-sm font-medium text-foreground truncate">{po.poNumber}</span>
                      </div>
                    </td>
                    <td className="px-3 py-4">
                      <span className="text-sm text-foreground truncate block">{po.requester}</span>
                    </td>
                    <td className="px-3 py-4">
                      <span className="text-sm text-muted-foreground">{po.items}</span>
                    </td>
                    <td className="px-3 py-4 hidden md:table-cell">
                      <span className="text-sm text-foreground truncate block">{po.department}</span>
                    </td>
                    <td className="px-3 py-4 hidden lg:table-cell">
                      <span className="text-sm text-foreground truncate block">{po.category}</span>
                    </td>
                    <td className="px-3 py-4">
                      <span className="text-sm font-medium text-foreground">{po.estTotal}</span>
                    </td>
                    <td className="px-3 py-4">
                      <Badge 
                        variant={status.variant} 
                        className={status.className || ""}
                      >
                        {status.label}
                      </Badge>
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex items-center justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-8 w-8 p-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Open menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                            {po.rawStatus !== "DRAFT" && (
                              <DropdownMenuItem 
                                onSelect={(e) => {
                                  e.preventDefault()
                                  router.push(`/purchase-orders/${po.id}`)
                                }}
                              >
                                View Details
                              </DropdownMenuItem>
                            )}
                            {(po.rawStatus === "DRAFT" || po.rawStatus === "PENDING_APPROVAL") && (
                              <DropdownMenuItem 
                                onSelect={(e) => {
                                  e.preventDefault()
                                  router.push(`/purchase-orders/${po.id}/edit`)
                                }}
                              >
                                Edit
                              </DropdownMenuItem>
                            )}
                            {po.rawStatus === "DRAFT" && (
                              <DropdownMenuItem 
                                className="text-destructive focus:text-destructive"
                                onSelect={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  handleDeleteClick({ id: po.id, poNumber: po.poNumber })
                                }}
                              >
                                Delete
                              </DropdownMenuItem>
                            )}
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
      )}

      {filteredPOs.length > 0 && (
        <div className="flex items-center justify-between px-6 py-4 border-t border-border">
          <p className="text-sm text-muted-foreground">
            Showing {startIndex + 1}-{Math.min(endIndex, filteredPOs.length)} of {filteredPOs.length} purchase order{filteredPOs.length !== 1 ? "s" : ""}
            {filteredPOs.length !== purchaseOrders.length && (
              <span className="ml-1">(filtered from {purchaseOrders.length} total)</span>
            )}
          </p>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {currentPage} of {totalPages}
            </span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Purchase Order</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete purchase order <strong>{poToDelete?.poNumber}</strong>? 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

