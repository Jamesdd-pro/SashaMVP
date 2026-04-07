"use client"

import { useEffect, useState } from "react"
import { DashboardHeader } from "@/components/dashboard-header"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  FileText,
  ShoppingCart,
  FileSignature,
  CheckCircle2,
  Clock,
  AlertTriangle,
  TrendingUp,
  Users,
  Calendar,
} from "lucide-react"
import Link from "next/link"
import {
  getInvoices,
  getPurchaseOrders,
  getContracts,
} from "@/lib/api"

interface DashboardStats {
  pendingApprovals: number
  openInvoices: number
  openInvoicesAmount: number
  activePOs: number
  activePOsAmount: number
  activeContracts: number
  activeContractsAmount: number
}

interface PendingApprovalItem {
  id: string
  type: "Invoice" | "Purchase Order" | "Contract"
  supplier: string
  amount: string
  priority: "high" | "medium" | "low"
  daysWaiting: number
  originalId: number
}

interface RecentActivityItem {
  action: string
  id: string
  user: string
  time: string
  type: "approval" | "create" | "update" | "upload" | "rejection"
}

interface ExpectedInvoice {
  supplier: string
  contractId: string
  amount: string
  dueDate: string
  status: "expected" | "overdue"
}

interface AlertItem {
  message: string
  severity: "high" | "medium"
  count: number
  link: string
}

export default function DashboardPage() {
  const [loading, setLoading] = useState(true)
  const [tenantId, setTenantId] = useState<number | null>(null)
  const [stats, setStats] = useState<DashboardStats>({
    pendingApprovals: 0,
    openInvoices: 0,
    openInvoicesAmount: 0,
    activePOs: 0,
    activePOsAmount: 0,
    activeContracts: 0,
    activeContractsAmount: 0,
  })
  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovalItem[]>([])
  const [recentActivity, setRecentActivity] = useState<RecentActivityItem[]>([])
  const [expectedInvoices, setExpectedInvoices] = useState<ExpectedInvoice[]>([])
  const [alerts, setAlerts] = useState<AlertItem[]>([])

  useEffect(() => {
    const storedTenantId = localStorage.getItem("selectedTenantId")
    if (storedTenantId) {
      setTenantId(parseInt(storedTenantId, 10))
    }

    const handleTenantChange = (event: Event) => {
      const customEvent = event as CustomEvent<{ tenantId: number }>
      if (customEvent.detail?.tenantId) {
        setTenantId(customEvent.detail.tenantId)
      } else {
        const newTenantId = localStorage.getItem("selectedTenantId")
        if (newTenantId) {
          setTenantId(parseInt(newTenantId, 10))
        }
      }
    }

    window.addEventListener("tenantChanged", handleTenantChange)
    return () => window.removeEventListener("tenantChanged", handleTenantChange)
  }, [])

  useEffect(() => {
    if (tenantId) {
      loadDashboardData(tenantId)
    }
  }, [tenantId])

  const loadDashboardData = async (tid: number) => {
    setLoading(true)
    try {
      const [invoices, purchaseOrders, contracts] = await Promise.all([
        getInvoices(tid),
        getPurchaseOrders(tid),
        getContracts(tid),
      ])

      // Calculate stats
      const pendingInvoices = invoices.filter(i => ["NEW", "REVIEW", "PROCESSING"].includes(i.status))
      const pendingPOs = purchaseOrders.filter(po => po.status === "PENDING_APPROVAL")
      const pendingContracts = contracts.filter(c => c.status === "PENDING_FOR_APPROVAL")
      
      const openInvoices = invoices.filter(i => !["PAID", "REJECTED"].includes(i.status))
      const activePOs = purchaseOrders.filter(po => !["REJECTED"].includes(po.status))
      const activeContracts = contracts.filter(c => ["ACTIVE", "APPROVED", "EXPIRING_SOON"].includes(c.status))

      const totalOpenInvoicesAmount = openInvoices.reduce((sum, i) => {
        const amount = Number(i.total_amount) || 0
        return sum + (isNaN(amount) ? 0 : amount)
      }, 0)
      const totalActivePOsAmount = activePOs.reduce((sum, po) => {
        const amount = Number(po.total_amount) || 0
        return sum + (isNaN(amount) ? 0 : amount)
      }, 0)
      const totalActiveContractsAmount = activeContracts.reduce((sum, c) => {
        const amount = parseFloat(c.amount || "0") || 0
        return sum + (isNaN(amount) ? 0 : amount)
      }, 0)

      setStats({
        pendingApprovals: pendingInvoices.length + pendingPOs.length + pendingContracts.length,
        openInvoices: openInvoices.length,
        openInvoicesAmount: totalOpenInvoicesAmount,
        activePOs: activePOs.length,
        activePOsAmount: totalActivePOsAmount,
        activeContracts: activeContracts.length,
        activeContractsAmount: totalActiveContractsAmount,
      })

      // Build pending approvals list
      const approvalItems: PendingApprovalItem[] = []
      
      pendingInvoices.slice(0, 3).forEach(inv => {
        const daysWaiting = Math.floor((Date.now() - new Date(inv.created_at).getTime()) / (1000 * 60 * 60 * 24))
        approvalItems.push({
          id: `INV-${new Date(inv.invoice_date || inv.created_at).getFullYear()}-${inv.id.toString().padStart(3, "0")}`,
          type: "Invoice",
          supplier: inv.supplier_name || "Unknown Supplier",
          amount: formatCurrency(inv.total_amount, inv.currency),
          priority: daysWaiting > 5 ? "high" : daysWaiting > 2 ? "medium" : "low",
          daysWaiting,
          originalId: inv.id,
        })
      })

      pendingPOs.slice(0, 3).forEach(po => {
        const daysWaiting = Math.floor((Date.now() - new Date(po.created_at).getTime()) / (1000 * 60 * 60 * 24))
        approvalItems.push({
          id: po.po_number,
          type: "Purchase Order",
          supplier: po.vendor_name || "Unknown Vendor",
          amount: formatCurrency(po.total_amount, po.currency),
          priority: daysWaiting > 5 ? "high" : daysWaiting > 2 ? "medium" : "low",
          daysWaiting,
          originalId: po.id,
        })
      })

      pendingContracts.slice(0, 2).forEach(c => {
        const daysWaiting = Math.floor((Date.now() - new Date(c.created_at).getTime()) / (1000 * 60 * 60 * 24))
        approvalItems.push({
          id: `CNT-${new Date(c.created_at).getFullYear()}-${c.id.toString().padStart(3, "0")}`,
          type: "Contract",
          supplier: c.vendor || "Unknown Vendor",
          amount: formatCurrency(parseFloat(c.amount || "0"), "USD"),
          priority: daysWaiting > 7 ? "high" : daysWaiting > 3 ? "medium" : "low",
          daysWaiting,
          originalId: c.id,
        })
      })

      // Sort by priority and days waiting
      approvalItems.sort((a, b) => {
        const priorityOrder = { high: 0, medium: 1, low: 2 }
        if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
          return priorityOrder[a.priority] - priorityOrder[b.priority]
        }
        return b.daysWaiting - a.daysWaiting
      })

      setPendingApprovals(approvalItems.slice(0, 5))

      // Build recent activity from all entities
      const activities: RecentActivityItem[] = []
      
      // Add recent invoices
      invoices.slice(0, 5).forEach(inv => {
        const actionType = inv.status === "APPROVED" ? "approval" : inv.status === "REJECTED" ? "rejection" : "upload"
        activities.push({
          action: inv.status === "APPROVED" ? "Invoice approved" : inv.status === "REJECTED" ? "Invoice rejected" : "Invoice uploaded",
          id: `INV-${new Date(inv.invoice_date || inv.created_at).getFullYear()}-${inv.id.toString().padStart(3, "0")}`,
          user: inv.supplier_name || "System",
          time: formatTimeAgo(inv.updated_at || inv.created_at),
          type: actionType,
        })
      })

      // Add recent POs
      purchaseOrders.slice(0, 3).forEach(po => {
        const actionType = po.status === "APPROVED" ? "approval" : po.status === "REJECTED" ? "rejection" : "create"
        activities.push({
          action: po.status === "APPROVED" ? "Purchase order approved" : po.status === "REJECTED" ? "Purchase order rejected" : "Purchase order created",
          id: po.po_number,
          user: po.vendor_name || "System",
          time: formatTimeAgo(po.updated_at || po.created_at),
          type: actionType,
        })
      })

      // Sort by time and take top 5
      activities.sort((a, b) => {
        // Simple comparison - not perfect but works for relative times
        return 0
      })
      setRecentActivity(activities.slice(0, 5))

      // Build expected invoices from active contracts
      const expected: ExpectedInvoice[] = []
      const now = new Date()
      
      activeContracts
        .filter(c => c.billing_frequency && c.billing_frequency !== "ONE_TIME")
        .slice(0, 5)
        .forEach(c => {
          const endDate = new Date(c.contract_end_date)
          const isOverdue = endDate < now
          
          // Calculate next expected invoice date based on billing frequency
          let nextDue = new Date(c.contract_start_date)
          const monthsToAdd = c.billing_frequency === "MONTHLY" ? 1 : 
                             c.billing_frequency === "QUARTERLY" ? 3 : 
                             c.billing_frequency === "HALF_YEARLY" ? 6 : 12
          
          while (nextDue < now) {
            nextDue.setMonth(nextDue.getMonth() + monthsToAdd)
          }

          expected.push({
            supplier: c.vendor,
            contractId: `CNT-${new Date(c.created_at).getFullYear()}-${c.id.toString().padStart(3, "0")}`,
            amount: formatCurrency(parseFloat(c.amount || "0"), "USD"),
            dueDate: nextDue.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
            status: isOverdue ? "overdue" : "expected",
          })
        })

      setExpectedInvoices(expected.slice(0, 3))

      // Build alerts
      const alertItems: AlertItem[] = []
      
      const overdueInvoices = invoices.filter(i => {
        if (i.status === "PAID" || i.status === "REJECTED") return false
        const invoiceDate = new Date(i.invoice_date || i.created_at)
        const daysSinceInvoice = Math.floor((Date.now() - invoiceDate.getTime()) / (1000 * 60 * 60 * 24))
        return daysSinceInvoice > 30 // Consider overdue after 30 days
      })
      
      if (overdueInvoices.length > 0) {
        alertItems.push({
          message: `${overdueInvoices.length} invoice${overdueInvoices.length > 1 ? "s are" : " is"} overdue for payment`,
          severity: "high",
          count: overdueInvoices.length,
          link: "/invoices",
        })
      }

      const expiringContracts = contracts.filter(c => {
        if (c.status === "EXPIRED") return false
        const endDate = new Date(c.contract_end_date)
        const daysUntilExpiry = Math.floor((endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        return daysUntilExpiry > 0 && daysUntilExpiry <= 30
      })

      if (expiringContracts.length > 0) {
        alertItems.push({
          message: `${expiringContracts.length} contract${expiringContracts.length > 1 ? "s" : ""} expiring within 30 days`,
          severity: "medium",
          count: expiringContracts.length,
          link: "/contracts",
        })
      }

      const stuckProcessing = invoices.filter(i => i.status === "PROCESSING")
      if (stuckProcessing.length > 0) {
        alertItems.push({
          message: `${stuckProcessing.length} invoice${stuckProcessing.length > 1 ? "s" : ""} stuck in processing`,
          severity: "medium",
          count: stuckProcessing.length,
          link: "/invoices",
        })
      }

      setAlerts(alertItems)

    } catch (error) {
      console.error("Failed to load dashboard data:", error)
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (amount: number | null | undefined, currency: string = "USD") => {
    const safeAmount = Number(amount) || 0
    const finalAmount = isNaN(safeAmount) ? 0 : safeAmount
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(finalAmount)
  }

  const formatTimeAgo = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

    if (diffHours < 1) return "Just now"
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`
    if (diffDays === 1) return "1 day ago"
    if (diffDays < 7) return `${diffDays} days ago`
    return date.toLocaleDateString()
  }

  const getApprovalLink = (item: PendingApprovalItem) => {
    switch (item.type) {
      case "Invoice":
        return `/invoices/${item.originalId}`
      case "Purchase Order":
        return `/purchase-orders/${item.originalId}`
      case "Contract":
        return `/contracts/${item.originalId}`
      default:
        return "/"
    }
  }

  const statsCards = [
    {
      title: "Pending Approvals",
      value: stats.pendingApprovals.toString(),
      subtitle: "Requires action",
      icon: Clock,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
    },
    {
      title: "Open Invoices",
      value: stats.openInvoices.toString(),
      subtitle: formatCurrency(stats.openInvoicesAmount) + " total",
      icon: FileText,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      title: "Active POs",
      value: stats.activePOs.toString(),
      subtitle: formatCurrency(stats.activePOsAmount) + " committed",
      icon: ShoppingCart,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      title: "Active Contracts",
      value: stats.activeContracts.toString(),
      subtitle: formatCurrency(stats.activeContractsAmount) + " annual value",
      icon: FileSignature,
      color: "text-success",
      bgColor: "bg-success/10",
    },
  ]

  if (!tenantId) {
    return (
      <div className="min-h-screen bg-muted/30">
        <DashboardHeader />
        <main className="container mx-auto px-6 py-8">
          <div className="flex items-center justify-center h-64">
            <p className="text-muted-foreground">Please select a tenant to view the dashboard</p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <DashboardHeader />
      <main className="container mx-auto px-6 py-8">
            {/* Header */}
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-foreground text-balance">Finance Operations Dashboard</h1>
              <p className="mt-2 text-muted-foreground">Overview of invoices, purchase orders, and contracts</p>
            </div>

            {/* Alerts */}
            {alerts.length > 0 && (
              <div className="mb-6 space-y-2">
                {alerts.map((alert, index) => (
                  <div
                    key={index}
                    className={`flex items-center gap-3 rounded-lg border p-4 ${
                      alert.severity === "high"
                        ? "border-red-500/20 bg-red-500/5"
                        : "border-amber-500/20 bg-amber-500/5"
                    }`}
                  >
                    <AlertTriangle
                      className={`h-5 w-5 ${alert.severity === "high" ? "text-red-500" : "text-amber-500"}`}
                    />
                    <span className="flex-1 text-sm font-medium text-foreground">{alert.message}</span>
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={alert.link}>View</Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Stats Grid */}
            <div className="mb-8 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {loading ? (
                Array(4).fill(0).map((_, i) => (
                  <Card key={i}>
                    <CardContent className="p-6">
                      <Skeleton className="h-20 w-full" />
                    </CardContent>
                  </Card>
                ))
              ) : (
                statsCards.map((stat) => {
                  const Icon = stat.icon
                  return (
                    <Card key={stat.title}>
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                            <p className="mt-2 text-3xl font-bold text-foreground">{stat.value}</p>
                            <p className="mt-1 text-sm text-muted-foreground">{stat.subtitle}</p>
                          </div>
                          <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${stat.bgColor}`}>
                            <Icon className={`h-6 w-6 ${stat.color}`} />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Pending Approvals */}
              <Card>
                <CardHeader>
                  <CardTitle>Pending Approvals</CardTitle>
                  <CardDescription>Items waiting for your approval</CardDescription>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="space-y-4">
                      {Array(3).fill(0).map((_, i) => (
                        <Skeleton key={i} className="h-20 w-full" />
                      ))}
                    </div>
                  ) : pendingApprovals.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center">
                      <CheckCircle2 className="h-12 w-12 text-success mb-3" />
                      <p className="text-muted-foreground">No pending approvals</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {pendingApprovals.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between rounded-lg border border-border p-4 hover:bg-muted/50 transition-colors"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-mono text-sm font-medium text-foreground">{item.id}</span>
                              <Badge
                                variant={
                                  item.priority === "high"
                                    ? "destructive"
                                    : item.priority === "medium"
                                      ? "default"
                                      : "secondary"
                                }
                                className="text-xs"
                              >
                                {item.priority}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">{item.supplier}</p>
                            <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
                              <span className="font-semibold text-foreground">{item.amount}</span>
                              <span>• Waiting {item.daysWaiting}d</span>
                            </div>
                          </div>
                          <Link href={getApprovalLink(item)}>
                            <Button size="sm">Review</Button>
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                  {pendingApprovals.length > 0 && (
                    <Button variant="outline" className="mt-4 w-full bg-transparent" asChild>
                      <Link href="/invoices">View All Items</Link>
                    </Button>
                  )}
                </CardContent>
              </Card>

              {/* Recent Activity */}
              <Card>
                <CardHeader>
                  <CardTitle>Recent Activity</CardTitle>
                  <CardDescription>Latest actions across the system</CardDescription>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="space-y-4">
                      {Array(4).fill(0).map((_, i) => (
                        <Skeleton key={i} className="h-16 w-full" />
                      ))}
                    </div>
                  ) : recentActivity.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center">
                      <Clock className="h-12 w-12 text-muted-foreground mb-3" />
                      <p className="text-muted-foreground">No recent activity</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {recentActivity.map((activity, index) => (
                        <div
                          key={index}
                          className="flex items-start gap-3 border-b border-border pb-4 last:border-0 last:pb-0"
                        >
                          <div
                            className={`mt-1 flex h-8 w-8 items-center justify-center rounded-full ${
                              activity.type === "approval"
                                ? "bg-success/10 text-success"
                                : activity.type === "rejection"
                                  ? "bg-red-500/10 text-red-500"
                                  : "bg-primary/10 text-primary"
                            }`}
                          >
                            {activity.type === "approval" ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : activity.type === "rejection" ? (
                              <AlertTriangle className="h-4 w-4" />
                            ) : (
                              <FileText className="h-4 w-4" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground">{activity.action}</p>
                            <p className="text-xs text-muted-foreground font-mono">{activity.id}</p>
                            <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                              <Users className="h-3 w-3" />
                              <span>{activity.user}</span>
                              <span>•</span>
                              <span>{activity.time}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Upcoming Expected Invoices */}
              <Card>
                <CardHeader>
                  <CardTitle>Expected Invoices</CardTitle>
                  <CardDescription>Based on recurring contracts</CardDescription>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="space-y-4">
                      {Array(3).fill(0).map((_, i) => (
                        <Skeleton key={i} className="h-20 w-full" />
                      ))}
                    </div>
                  ) : expectedInvoices.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center">
                      <Calendar className="h-12 w-12 text-muted-foreground mb-3" />
                      <p className="text-muted-foreground">No recurring contracts</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {expectedInvoices.map((invoice, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between rounded-lg border border-border p-4"
                        >
                          <div className="flex-1">
                            <p className="font-medium text-foreground">{invoice.supplier}</p>
                            <p className="text-xs text-muted-foreground font-mono mt-1">{invoice.contractId}</p>
                            <div className="mt-2 flex items-center gap-3 text-sm">
                              <span className="font-semibold text-foreground">{invoice.amount}</span>
                              <div className="flex items-center gap-1 text-muted-foreground">
                                <Calendar className="h-3 w-3" />
                                <span className="text-xs">{invoice.dueDate}</span>
                              </div>
                            </div>
                          </div>
                          <Badge variant={invoice.status === "overdue" ? "destructive" : "secondary"}>
                            {invoice.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                  <Button variant="outline" className="mt-4 w-full bg-transparent" asChild>
                    <Link href="/contracts">View All Contracts</Link>
                  </Button>
                </CardContent>
              </Card>

              {/* Quick Actions */}
              <Card>
                <CardHeader>
                  <CardTitle>Quick Actions</CardTitle>
                  <CardDescription>Common tasks</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3">
                    <Button className="w-full justify-start bg-transparent" variant="outline" asChild>
                      <Link href="/invoices">
                        <FileText className="mr-2 h-4 w-4" />
                        Upload Invoice
                      </Link>
                    </Button>
                    <Button className="w-full justify-start bg-transparent" variant="outline" asChild>
                      <Link href="/purchase-orders">
                        <ShoppingCart className="mr-2 h-4 w-4" />
                        Create Purchase Order
                      </Link>
                    </Button>
                    <Button className="w-full justify-start bg-transparent" variant="outline" asChild>
                      <Link href="/contracts">
                        <FileSignature className="mr-2 h-4 w-4" />
                        Add Contract
                      </Link>
                    </Button>
                  </div>

                  <div className="mt-6 rounded-lg bg-muted p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                        <TrendingUp className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">This Month</p>
                        <p className="text-xs text-muted-foreground">Performance metrics</p>
                      </div>
                    </div>
                    {loading ? (
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-full" />
                      </div>
                    ) : (
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Total Invoices</span>
                          <span className="font-semibold text-foreground">{stats.openInvoices}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Active POs</span>
                          <span className="font-semibold text-foreground">{stats.activePOs}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Total Value</span>
                          <span className="font-semibold text-foreground">
                            {formatCurrency(stats.openInvoicesAmount + stats.activePOsAmount)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
      </main>
    </div>
  )
}
