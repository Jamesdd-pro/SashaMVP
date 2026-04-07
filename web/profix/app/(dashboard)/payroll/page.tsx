"use client"

import { useState } from "react"
import { DashboardHeader } from "@/components/dashboard-header"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, FileText } from "lucide-react"
import Link from "next/link"
import { AddPayrollWizard } from "@/components/add-payroll-wizard"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useRouter } from "next/navigation"

type PayrollStatus = "draft" | "needs_review" | "approved" | "posted"
type PayrollSource = "excel" | "manual"

type PayrollRun = {
  id: string
  period: string
  entity: string
  status: PayrollStatus
  source: PayrollSource
  totalCost: number
  uploadedBy: string
  updatedAt: string
}

export default function PayrollPage() {
  const router = useRouter()
  const [yearFilter, setYearFilter] = useState<string>("2026")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [entityFilter, setEntityFilter] = useState<string>("all")

  const [payrollRuns] = useState<PayrollRun[]>([
    {
      id: "1",
      period: "January 2026",
      entity: "Grand Hotel Downtown",
      status: "posted",
      source: "excel",
      totalCost: 185000,
      uploadedBy: "Sarah Johnson",
      updatedAt: "2026-01-13 09:30",
    },
    {
      id: "2",
      period: "December 2025",
      entity: "Grand Hotel Downtown",
      status: "approved",
      source: "excel",
      totalCost: 178500,
      uploadedBy: "Sarah Johnson",
      updatedAt: "2025-12-28 14:15",
    },
    {
      id: "3",
      period: "November 2025",
      entity: "Boutique Inn & Spa",
      status: "needs_review",
      source: "manual",
      totalCost: 145000,
      uploadedBy: "Michael Chen",
      updatedAt: "2025-11-30 11:45",
    },
  ])

  const filteredPayrollRuns = payrollRuns.filter((run) => {
    const matchesYear = yearFilter === "all" || run.period.includes(yearFilter)
    const matchesStatus = statusFilter === "all" || run.status === statusFilter
    const matchesEntity = entityFilter === "all" || run.entity === entityFilter
    return matchesYear && matchesStatus && matchesEntity
  })

  const getStatusBadge = (status: PayrollStatus) => {
    switch (status) {
      case "draft":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
            <FileText className="h-3 w-3" />
            Draft
          </span>
        )
      case "needs_review":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
            <AlertCircle className="h-3 w-3" />
            Needs review
          </span>
        )
      case "approved":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
            <CheckCircle2 className="h-3 w-3" />
            Approved
          </span>
        )
      case "posted":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
            <CheckCircle2 className="h-3 w-3" />
            Posted
          </span>
        )
    }
  }

  const getSourceBadge = (source: PayrollSource) => {
    if (source === "excel") {
      return (
        <span className="text-xs text-muted-foreground flex items-center gap-1">
          <FileSpreadsheet className="h-3 w-3" />
          Excel
        </span>
      )
    }
    return (
      <span className="text-xs text-muted-foreground flex items-center gap-1">
        <FileText className="h-3 w-3" />
        Manual
      </span>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader />

      <div className="px-8 py-8 space-y-8 animate-in fade-in duration-500">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h1 className="text-4xl font-bold tracking-tight text-foreground">Payroll</h1>
            <p className="text-muted-foreground text-lg">Manage payroll runs and labor costs</p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/payroll/manual">
              <Button variant="outline" className="border-border hover:bg-muted bg-transparent">
                <FileText className="h-4 w-4 mr-2" />
                Create Payroll
              </Button>
            </Link>
            <AddPayrollWizard>
              <Button className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm">
                <Upload className="h-4 w-4 mr-2" />
                Add Payroll from Excel
              </Button>
            </AddPayrollWizard>
          </div>
        </div>

        <Card className="border-border shadow-sm">
          <div className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <label className="text-sm font-medium text-foreground mb-2 block">Year</label>
                <Select value={yearFilter} onValueChange={setYearFilter}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All years</SelectItem>
                    <SelectItem value="2026">2026</SelectItem>
                    <SelectItem value="2025">2025</SelectItem>
                    <SelectItem value="2024">2024</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <label className="text-sm font-medium text-foreground mb-2 block">Status</label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="needs_review">Needs review</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="posted">Posted</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <label className="text-sm font-medium text-foreground mb-2 block">Entity</label>
                <Select value={entityFilter} onValueChange={setEntityFilter}>
                  <SelectTrigger className="w-[240px]">
                    <SelectValue placeholder="Select entity" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All entities</SelectItem>
                    <SelectItem value="Grand Hotel Downtown">Grand Hotel Downtown</SelectItem>
                    <SelectItem value="Boutique Inn & Spa">Boutique Inn & Spa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </Card>

        {filteredPayrollRuns.length === 0 ? (
          <Card className="border-border shadow-sm">
            <div className="flex flex-col items-center justify-center py-16 px-8 text-center">
              <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <FileSpreadsheet className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold text-foreground mb-2">No payroll runs yet</h3>
              <p className="text-muted-foreground max-w-md mb-6 leading-relaxed">
                Upload your first payroll file to start tracking labor costs and understand how they impact your
                profitability. It takes less than 60 seconds.
              </p>
              <div className="flex items-center gap-3">
                <Link href="/payroll/manual">
                  <Button variant="outline" className="border-border hover:bg-muted bg-transparent">
                    <FileText className="h-4 w-4 mr-2" />
                    Create Payroll
                  </Button>
                </Link>
                <AddPayrollWizard>
                  <Button className="bg-primary hover:bg-primary/90 text-primary-foreground">
                    <Upload className="h-4 w-4 mr-2" />
                    Upload from Excel
                  </Button>
                </AddPayrollWizard>
              </div>
            </div>
          </Card>
        ) : (
          <Card className="border-border shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Period</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Entity</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Status</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Source</th>
                    <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Total cost</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Uploaded by</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Updated at</th>
                    <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayrollRuns.map((run) => (
                    <tr
                      key={run.id}
                      className="border-b border-border hover:bg-muted/50 transition-colors cursor-pointer"
                      onClick={() => router.push(`/payroll/${run.id}`)}
                    >
                      <td className="px-6 py-4">
                        <span className="text-sm font-medium text-foreground">{run.period}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-foreground">{run.entity}</span>
                      </td>
                      <td className="px-6 py-4">{getStatusBadge(run.status)}</td>
                      <td className="px-6 py-4">{getSourceBadge(run.source)}</td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-sm font-semibold text-foreground">
                          €{run.totalCost.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-muted-foreground">{run.uploadedBy}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs text-muted-foreground">{run.updatedAt}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link href={`/payroll/${run.id}`} onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="sm" className="hover:bg-muted text-foreground">
                            View
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
