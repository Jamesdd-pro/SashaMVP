"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { DashboardHeader } from "@/components/dashboard-header"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
  Calendar,
  Users,
  DollarSign,
  Download,
  TrendingUp,
  TrendingDown,
  Search,
  RotateCcw,
  AlertTriangle,
  AlertCircle,
  Edit,
  MapPin,
} from "lucide-react"
import Link from "next/link"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

type PayrollEntry = {
  id: string
  employeeId: string
  employeeName: string
  department: string
  position: string
  regularHours: number
  overtimeHours: number
  regularRate: number
  overtimeRate: number
  grossPay: number
  employerCharges: number
  netPay: number
  usaliCategory: string
}

type DepartmentMapping = {
  department: string
  usaliCategory: string
  accountCode: string
  accountName: string
}

type CostEntry = {
  department: string
  usaliCategory: string
  accountCode: string
  accountName: string
  grossWages: number
  employerCharges: number
  totalCost: number
  source: string
  period: string
  entity: string
}

type AuditLogEntry = {
  id: string
  action: string
  timestamp: string
  userName: string
  details?: string
}

export default function PayrollDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState("summary")
  const [searchQuery, setSearchQuery] = useState("")
  const [showPreviewDialog, setShowPreviewDialog] = useState(false)

  const [payrollData] = useState({
    id: params.id,
    fileName: "payroll_jan_2026.xlsx",
    uploadDate: "2026-01-13 09:30",
    uploadedBy: "Sarah Johnson",
    period: "January 2026",
    entity: "Property A",
    status: "needs_review",
    notes: "",
  })

  const [entries] = useState<PayrollEntry[]>([
    {
      id: "1",
      employeeId: "EMP001",
      employeeName: "John Smith",
      department: "Housekeeping",
      position: "Room Attendant",
      regularHours: 160,
      overtimeHours: 8,
      regularRate: 18.5,
      overtimeRate: 27.75,
      grossPay: 3182,
      employerCharges: 636.4,
      netPay: 2545.6,
      usaliCategory: "Housekeeping Labor",
    },
    {
      id: "2",
      employeeId: "EMP002",
      employeeName: "Maria Garcia",
      department: "Housekeeping",
      position: "Housekeeping Supervisor",
      regularHours: 160,
      overtimeHours: 0,
      regularRate: 25,
      overtimeRate: 37.5,
      grossPay: 4000,
      employerCharges: 800,
      netPay: 3200,
      usaliCategory: "Housekeeping Labor",
    },
    {
      id: "3",
      employeeId: "EMP003",
      employeeName: "David Chen",
      department: "Food & Beverage",
      position: "Line Cook",
      regularHours: 160,
      overtimeHours: 12,
      regularRate: 22,
      overtimeRate: 33,
      grossPay: 3916,
      employerCharges: 783.2,
      netPay: 3132.8,
      usaliCategory: "F&B Labor",
    },
    {
      id: "4",
      employeeId: "EMP004",
      employeeName: "Sarah Johnson",
      department: "Front Office",
      position: "Front Desk Agent",
      regularHours: 160,
      overtimeHours: 4,
      regularRate: 20,
      overtimeRate: 30,
      grossPay: 3320,
      employerCharges: 664,
      netPay: 2656,
      usaliCategory: "Rooms Labor",
    },
    {
      id: "5",
      employeeId: "EMP005",
      employeeName: "Michael Brown",
      department: "Maintenance",
      position: "Maintenance Technician",
      regularHours: 160,
      overtimeHours: 16,
      regularRate: 24,
      overtimeRate: 36,
      grossPay: 4416,
      employerCharges: 883.2,
      netPay: 3532.8,
      usaliCategory: "Property Maintenance",
    },
  ])

  const [departmentMappings] = useState<DepartmentMapping[]>([
    {
      department: "Housekeeping",
      usaliCategory: "Housekeeping Labor",
      accountCode: "5100",
      accountName: "Housekeeping Salaries & Wages",
    },
    {
      department: "Food & Beverage",
      usaliCategory: "F&B Labor",
      accountCode: "5200",
      accountName: "F&B Salaries & Wages",
    },
    {
      department: "Front Office",
      usaliCategory: "Rooms Labor",
      accountCode: "5300",
      accountName: "Front Office Salaries & Wages",
    },
    {
      department: "Maintenance",
      usaliCategory: "Property Maintenance",
      accountCode: "5400",
      accountName: "Maintenance Salaries & Wages",
    },
  ])

  const [auditLog] = useState<AuditLogEntry[]>([
    {
      id: "1",
      action: "Created",
      timestamp: "2026-01-13 09:25",
      userName: "Sarah Johnson",
      details: "Payroll run created for January 2026",
    },
    {
      id: "2",
      action: "Uploaded",
      timestamp: "2026-01-13 09:30",
      userName: "Sarah Johnson",
      details: "File: payroll_jan_2026.xlsx (5 entries)",
    },
    {
      id: "3",
      action: "Submitted for Review",
      timestamp: "2026-01-13 09:32",
      userName: "Sarah Johnson",
      details: "Payroll submitted for approval",
    },
  ])

  const totalGrossPay = entries.reduce((sum, entry) => sum + entry.grossPay, 0)
  const totalEmployerCharges = entries.reduce((sum, entry) => sum + entry.employerCharges, 0)
  const totalCostToCompany = totalGrossPay + totalEmployerCharges
  const totalNetPay = entries.reduce((sum, entry) => sum + entry.netPay, 0)
  const totalEmployees = entries.length

  const previousMonthTotal = 21450
  const variance = totalCostToCompany - previousMonthTotal
  const variancePercent = (variance / previousMonthTotal) * 100

  const filteredEntries = entries.filter(
    (entry) =>
      entry.employeeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.employeeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.department.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const handleApprove = () => {
    toast({
      title: "Payroll Approved",
      description: "Payroll has been approved and is ready to post.",
    })
    setTimeout(() => {
      router.push("/payroll")
    }, 1500)
  }

  const handleReject = () => {
    toast({
      title: "Payroll Rejected",
      description: "Payroll has been rejected and returned for corrections.",
      variant: "destructive",
    })
    setTimeout(() => {
      router.push("/payroll")
    }, 1500)
  }

  const generateCostEntries = (): CostEntry[] => {
    const departmentTotals = entries.reduce(
      (acc, entry) => {
        if (!acc[entry.department]) {
          acc[entry.department] = {
            grossWages: 0,
            employerCharges: 0,
          }
        }
        acc[entry.department].grossWages += entry.grossPay
        acc[entry.department].employerCharges += entry.employerCharges
        return acc
      },
      {} as Record<string, { grossWages: number; employerCharges: number }>,
    )

    const costEntries: CostEntry[] = []

    Object.entries(departmentTotals).forEach(([department, totals]) => {
      const mapping = departmentMappings.find((m) => m.department === department)
      if (mapping) {
        costEntries.push({
          department,
          usaliCategory: mapping.usaliCategory,
          accountCode: mapping.accountCode,
          accountName: mapping.accountName,
          grossWages: totals.grossWages,
          employerCharges: totals.employerCharges,
          totalCost: totals.grossWages + totals.employerCharges,
          source: "Payroll",
          period: payrollData.period,
          entity: payrollData.entity,
        })
      }
    })

    return costEntries
  }

  const costEntries = generateCostEntries()
  const totalCostEntries = costEntries.reduce((sum, entry) => sum + entry.totalCost, 0)

  const handlePost = () => {
    console.log("[v0] Posting payroll to costs:", costEntries)

    toast({
      title: "Payroll posted into costs",
      description: `Successfully created ${costEntries.length} cost entries totaling €${totalCostEntries.toLocaleString()}.`,
    })

    setShowPreviewDialog(false)

    setTimeout(() => {
      router.push("/payroll")
    }, 1500)
  }

  const handleReopen = () => {
    toast({
      title: "Payroll Reopened",
      description: "Payroll has been reopened for editing.",
    })
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "draft":
        return (
          <Badge variant="secondary" className="bg-gray-100 text-gray-700">
            Draft
          </Badge>
        )
      case "needs_review":
        return (
          <Badge variant="secondary" className="bg-yellow-100 text-yellow-700">
            Needs Review
          </Badge>
        )
      case "approved":
        return (
          <Badge variant="secondary" className="bg-green-100 text-green-700">
            Approved
          </Badge>
        )
      case "posted":
        return (
          <Badge variant="secondary" className="bg-blue-100 text-blue-700">
            Posted
          </Badge>
        )
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const generateWarnings = () => {
    const warnings = []

    const unmappedDepartments = entries.filter((entry) => {
      return !departmentMappings.find((m) => m.department === entry.department)
    })
    if (unmappedDepartments.length > 0) {
      const uniqueDepts = [...new Set(unmappedDepartments.map((e) => e.department))]
      warnings.push({
        type: "error",
        icon: AlertCircle,
        title: "Unmapped departments",
        description: `${uniqueDepts.length} department(s) not mapped to USALI categories: ${uniqueDepts.join(", ")}`,
        count: unmappedDepartments.length,
        action: "Assign department mapping",
        actionType: "mapping",
      })
    }

    const missingCharges = entries.filter((entry) => !entry.employerCharges || entry.employerCharges === 0)
    if (missingCharges.length > 0) {
      warnings.push({
        type: "warning",
        icon: AlertTriangle,
        title: "Missing employer charges",
        description: `${missingCharges.length} employee(s) have no employer charges recorded`,
        count: missingCharges.length,
        action: "Edit lines",
        actionType: "edit",
      })
    }

    const negativeAmounts = entries.filter((entry) => entry.grossPay < 0 || entry.employerCharges < 0)
    if (negativeAmounts.length > 0) {
      warnings.push({
        type: "error",
        icon: AlertCircle,
        title: "Negative amounts detected",
        description: `${negativeAmounts.length} employee(s) have negative wages or charges`,
        count: negativeAmounts.length,
        action: "Edit lines",
        actionType: "edit",
      })
    }

    const previousMonthByDept = {
      Housekeeping: 7500,
      "Food & Beverage": 4200,
      "Front Office": 3500,
      Maintenance: 4800,
    }

    const currentByDept = entries.reduce(
      (acc, entry) => {
        if (!acc[entry.department]) {
          acc[entry.department] = 0
        }
        acc[entry.department] += entry.grossPay + entry.employerCharges
        return acc
      },
      {} as Record<string, number>,
    )

    const largeVarianceDepts = Object.entries(currentByDept).filter(([dept, current]) => {
      const previous = previousMonthByDept[dept as keyof typeof previousMonthByDept] || 0
      const variancePercent = previous > 0 ? ((current - previous) / previous) * 100 : 0
      return Math.abs(variancePercent) > 20
    })

    if (largeVarianceDepts.length > 0) {
      const deptNames = largeVarianceDepts.map(([dept]) => dept).join(", ")
      warnings.push({
        type: "info",
        icon: TrendingUp,
        title: "Large variance detected",
        description: `${largeVarianceDepts.length} department(s) have >20% variance vs last month: ${deptNames}`,
        count: largeVarianceDepts.length,
        action: "Review details",
        actionType: "review",
      })
    }

    return warnings
  }

  const warnings = generateWarnings()

  const handleWarningAction = (actionType: string) => {
    switch (actionType) {
      case "mapping":
        setActiveTab("mapping")
        toast({
          title: "Navigate to Mapping",
          description: "Review and update department mappings in the Mapping tab.",
        })
        break
      case "edit":
        setActiveTab("lines")
        toast({
          title: "Navigate to Lines",
          description: "Review and edit payroll lines in the Lines tab.",
        })
        break
      case "review":
        setActiveTab("summary")
        toast({
          title: "Review Summary",
          description: "Check the department summary for variance details.",
        })
        break
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <div className="px-8 py-8 space-y-6 animate-in fade-in duration-500">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/payroll">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-foreground">Payroll Run</h1>
                {getStatusBadge(payrollData.status)}
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                {payrollData.period} • {payrollData.entity}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            {payrollData.status === "needs_review" && (
              <>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="outline"
                      className="text-red-600 hover:text-red-700 border-red-200 bg-transparent"
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      Reject
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Reject Payroll</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to reject this payroll submission? It will be returned for
                        corrections.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleReject} className="bg-red-600 hover:bg-red-700">
                        Reject
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button className="bg-green-600 hover:bg-green-700">
                      <CheckCircle2 className="h-4 w-4 mr-2" />
                      Approve
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Approve Payroll</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to approve this payroll submission?
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleApprove} className="bg-green-600 hover:bg-green-700">
                        Approve
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}
            {payrollData.status === "approved" && (
              <>
                <Button variant="outline" onClick={handleReopen}>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Reopen
                </Button>
                <Dialog open={showPreviewDialog} onOpenChange={setShowPreviewDialog}>
                  <DialogTrigger asChild>
                    <Button className="bg-primary hover:bg-primary/90">
                      <CheckCircle2 className="h-4 w-4 mr-2" />
                      Post
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
                    <DialogHeader>
                      <DialogTitle>Preview Posting to Costs</DialogTitle>
                      <DialogDescription>
                        Review the cost entries that will be created when posting this payroll.
                      </DialogDescription>
                    </DialogHeader>

                    <div className="flex-1 overflow-y-auto py-4">
                      <div className="grid grid-cols-3 gap-4 mb-6">
                        <Card className="p-4">
                          <p className="text-xs text-muted-foreground mb-1">Total Cost Entries</p>
                          <p className="text-2xl font-bold text-foreground">{costEntries.length}</p>
                        </Card>
                        <Card className="p-4">
                          <p className="text-xs text-muted-foreground mb-1">Total Amount</p>
                          <p className="text-2xl font-bold text-foreground">€{totalCostEntries.toLocaleString()}</p>
                        </Card>
                        <Card className="p-4">
                          <p className="text-xs text-muted-foreground mb-1">Period</p>
                          <p className="text-lg font-semibold text-foreground">{payrollData.period}</p>
                        </Card>
                      </div>

                      <Card>
                        <div className="p-4 border-b bg-muted/50">
                          <h3 className="font-semibold text-foreground">Cost Entries to be Created</h3>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b bg-muted/30">
                                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Department</th>
                                <th className="px-4 py-3 text-left font-medium text-muted-foreground">USALI Category</th>
                                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Account Code</th>
                                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Gross Wages</th>
                                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Employer Charges</th>
                                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Total Cost</th>
                              </tr>
                            </thead>
                            <tbody>
                              {costEntries.map((entry, index) => (
                                <tr key={index} className="border-b hover:bg-muted/30">
                                  <td className="px-4 py-3 font-medium text-foreground">{entry.department}</td>
                                  <td className="px-4 py-3 text-muted-foreground">{entry.usaliCategory}</td>
                                  <td className="px-4 py-3">
                                    <span className="font-mono text-xs bg-muted px-2 py-1 rounded">
                                      {entry.accountCode}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-right text-foreground">
                                    €{entry.grossWages.toLocaleString()}
                                  </td>
                                  <td className="px-4 py-3 text-right text-foreground">
                                    €{entry.employerCharges.toLocaleString()}
                                  </td>
                                  <td className="px-4 py-3 text-right font-semibold text-foreground">
                                    €{entry.totalCost.toLocaleString()}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </Card>
                    </div>

                    <DialogFooter className="border-t pt-4">
                      <Button variant="outline" onClick={() => setShowPreviewDialog(false)}>
                        Cancel
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button className="bg-primary hover:bg-primary/90">Confirm & Post</Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Confirm Posting</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to post {costEntries.length} cost entries totaling €
                              {totalCostEntries.toLocaleString()}?
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={handlePost}>Post to Costs</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </>
            )}
            {payrollData.status === "posted" && (
              <Button variant="outline" onClick={handleReopen}>
                <RotateCcw className="h-4 w-4 mr-2" />
                Reopen
              </Button>
            )}
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="summary">Summary</TabsTrigger>
            <TabsTrigger value="lines">Lines</TabsTrigger>
            <TabsTrigger value="mapping">Mapping</TabsTrigger>
            <TabsTrigger value="audit">Audit Log</TabsTrigger>
          </TabsList>

          {/* Summary Tab */}
          <TabsContent value="summary" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                    <DollarSign className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total Gross Wages</p>
                    <p className="text-xl font-bold text-foreground">€{totalGrossPay.toLocaleString()}</p>
                  </div>
                </div>
              </Card>
              <Card className="p-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center">
                    <DollarSign className="h-5 w-5 text-orange-600" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total Employer Charges</p>
                    <p className="text-xl font-bold text-foreground">€{totalEmployerCharges.toLocaleString()}</p>
                  </div>
                </div>
              </Card>
              <Card className="p-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center">
                    <DollarSign className="h-5 w-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total Cost to Company</p>
                    <p className="text-xl font-bold text-foreground">€{totalCostToCompany.toLocaleString()}</p>
                  </div>
                </div>
              </Card>
              <Card className="p-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`h-10 w-10 rounded-full ${variance >= 0 ? "bg-red-100" : "bg-green-100"} flex items-center justify-center`}
                  >
                    {variance >= 0 ? (
                      <TrendingUp className="h-5 w-5 text-red-600" />
                    ) : (
                      <TrendingDown className="h-5 w-5 text-green-600" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Variance vs Prev Month</p>
                    <p className={`text-xl font-bold ${variance >= 0 ? "text-red-600" : "text-green-600"}`}>
                      {variance >= 0 ? "+" : ""}€{variance.toLocaleString()} ({variancePercent.toFixed(1)}%)
                    </p>
                  </div>
                </div>
              </Card>
            </div>

            {warnings.length > 0 && (
              <Card className="border-l-4 border-l-orange-500">
                <div className="p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <AlertTriangle className="h-5 w-5 text-orange-600" />
                    <h2 className="text-lg font-semibold text-foreground">Review Warnings ({warnings.length})</h2>
                  </div>
                  <div className="space-y-3">
                    {warnings.map((warning, index) => {
                      const Icon = warning.icon
                      return (
                        <Alert
                          key={index}
                          className={`${
                            warning.type === "error"
                              ? "border-red-200 bg-red-50"
                              : warning.type === "warning"
                                ? "border-orange-200 bg-orange-50"
                                : "border-blue-200 bg-blue-50"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-start gap-3">
                              <Icon
                                className={`h-5 w-5 mt-0.5 ${
                                  warning.type === "error"
                                    ? "text-red-600"
                                    : warning.type === "warning"
                                      ? "text-orange-600"
                                      : "text-blue-600"
                                }`}
                              />
                              <div className="flex-1">
                                <AlertTitle className="mb-1 text-foreground font-semibold">
                                  {warning.title}
                                  <Badge
                                    variant="secondary"
                                    className={`ml-2 ${
                                      warning.type === "error"
                                        ? "bg-red-100 text-red-700"
                                        : warning.type === "warning"
                                          ? "bg-orange-100 text-orange-700"
                                          : "bg-blue-100 text-blue-700"
                                    }`}
                                  >
                                    {warning.count} {warning.count === 1 ? "row" : "rows"}
                                  </Badge>
                                </AlertTitle>
                                <AlertDescription className="text-sm">{warning.description}</AlertDescription>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleWarningAction(warning.actionType)}
                              className="shrink-0"
                            >
                              {warning.actionType === "mapping" && <MapPin className="h-3 w-3 mr-1" />}
                              {warning.actionType === "edit" && <Edit className="h-3 w-3 mr-1" />}
                              {warning.action}
                            </Button>
                          </div>
                        </Alert>
                      )
                    })}
                  </div>
                </div>
              </Card>
            )}

            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4 text-foreground">Payroll Details</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">File Name</p>
                    <p className="text-sm font-medium text-foreground">{payrollData.fileName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Upload Date</p>
                    <p className="text-sm font-medium text-foreground">{payrollData.uploadDate}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Uploaded By</p>
                    <p className="text-sm font-medium text-foreground">{payrollData.uploadedBy}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Total Employees</p>
                    <p className="text-sm font-medium text-foreground">{totalEmployees}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Previous Month</p>
                    <p className="text-sm font-medium text-foreground">€{previousMonthTotal.toLocaleString()}</p>
                  </div>
                </div>
              </div>
            </Card>

            <Card>
              <div className="p-6 border-b">
                <h2 className="text-lg font-semibold text-foreground">Summary by Department</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Department</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Employees</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Gross Wages</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Employer Charges</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Total Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(
                      entries.reduce(
                        (acc, entry) => {
                          if (!acc[entry.department]) {
                            acc[entry.department] = { count: 0, grossPay: 0, employerCharges: 0 }
                          }
                          acc[entry.department].count++
                          acc[entry.department].grossPay += entry.grossPay
                          acc[entry.department].employerCharges += entry.employerCharges
                          return acc
                        },
                        {} as Record<string, { count: number; grossPay: number; employerCharges: number }>,
                      ),
                    ).map(([dept, data]) => (
                      <tr key={dept} className="border-b hover:bg-muted/50">
                        <td className="px-4 py-3 font-medium text-foreground">{dept}</td>
                        <td className="px-4 py-3 text-right text-foreground">{data.count}</td>
                        <td className="px-4 py-3 text-right text-foreground">€{data.grossPay.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right text-foreground">€{data.employerCharges.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-medium text-foreground">
                          €{(data.grossPay + data.employerCharges).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>

          {/* Lines Tab */}
          <TabsContent value="lines" className="space-y-4">
            <Card className="p-4">
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by employee name, ID, or department..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                />
              </div>
            </Card>

            <Card>
              <div className="p-6 border-b">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-foreground">Payroll Lines</h2>
                  <p className="text-sm text-muted-foreground">
                    Showing {filteredEntries.length} of {entries.length} entries
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Employee</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Department</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Position</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Regular Hrs</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">OT Hrs</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Gross Pay</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Employer Charges</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Net Pay</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">USALI Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEntries.map((entry) => (
                      <tr key={entry.id} className="border-b hover:bg-muted/50">
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-medium text-foreground">{entry.employeeName}</p>
                            <p className="text-xs text-muted-foreground">{entry.employeeId}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{entry.department}</td>
                        <td className="px-4 py-3 text-muted-foreground">{entry.position}</td>
                        <td className="px-4 py-3 text-right text-foreground">{entry.regularHours}</td>
                        <td className="px-4 py-3 text-right text-foreground">{entry.overtimeHours}</td>
                        <td className="px-4 py-3 text-right font-medium text-foreground">
                          €{entry.grossPay.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right text-orange-600">
                          €{entry.employerCharges.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-green-600">
                          €{entry.netPay.toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="secondary" className="text-xs">
                            {entry.usaliCategory}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-muted/30 font-semibold">
                    <tr className="border-t-2">
                      <td colSpan={5} className="px-4 py-3 text-right text-foreground">
                        Total ({filteredEntries.length} entries):
                      </td>
                      <td className="px-4 py-3 text-right text-foreground">
                        €{filteredEntries.reduce((sum, entry) => sum + entry.grossPay, 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-foreground">
                        €{filteredEntries.reduce((sum, entry) => sum + entry.employerCharges, 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-foreground">
                        €{filteredEntries.reduce((sum, entry) => sum + entry.netPay, 0).toLocaleString()}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>
          </TabsContent>

          {/* Mapping Tab */}
          <TabsContent value="mapping" className="space-y-4">
            <Card>
              <div className="p-6 border-b">
                <h2 className="text-lg font-semibold text-foreground">Department Mapping</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Configure how payroll departments map to USALI categories
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Department</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">USALI Category</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Account Code</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Account Name</th>
                    </tr>
                  </thead>
                  <tbody>
                    {departmentMappings.map((mapping) => (
                      <tr key={mapping.department} className="border-b hover:bg-muted/50">
                        <td className="px-4 py-3 font-medium text-foreground">{mapping.department}</td>
                        <td className="px-4 py-3">
                          <Badge variant="secondary" className="text-xs">
                            {mapping.usaliCategory}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-foreground font-mono">{mapping.accountCode}</td>
                        <td className="px-4 py-3 text-muted-foreground">{mapping.accountName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <div className="p-6 border-b">
                <h2 className="text-lg font-semibold text-foreground">Employer Charges Mapping</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  How employer charges are allocated to the chart of accounts
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Charge Type</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Account Code</th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">Account Name</th>
                      <th className="px-4 py-3 text-right font-medium text-muted-foreground">Percentage</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b hover:bg-muted/50">
                      <td className="px-4 py-3 font-medium text-foreground">Employer Payroll Taxes</td>
                      <td className="px-4 py-3 font-mono text-foreground">5500</td>
                      <td className="px-4 py-3 text-muted-foreground">Payroll Taxes & Benefits</td>
                      <td className="px-4 py-3 text-right text-foreground">20%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>

          {/* Audit Log Tab */}
          <TabsContent value="audit" className="space-y-4">
            <Card>
              <div className="p-6 border-b">
                <h2 className="text-lg font-semibold text-foreground">Audit Log</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Complete history of actions performed on this payroll run
                </p>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {auditLog.map((log, index) => (
                    <div key={log.id} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <div className="h-3 w-3 rounded-full bg-primary" />
                        </div>
                        {index < auditLog.length - 1 && <div className="w-0.5 flex-1 bg-border mt-2" />}
                      </div>
                      <div className="flex-1 pb-8">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-foreground">{log.action}</p>
                            {log.details && <p className="text-sm text-muted-foreground mt-1">{log.details}</p>}
                          </div>
                          <div className="text-right text-sm">
                            <p className="text-foreground">{log.userName}</p>
                            <p className="text-muted-foreground">{log.timestamp}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
