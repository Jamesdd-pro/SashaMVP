"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { DashboardHeader } from "@/components/dashboard-header"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Plus, Trash2, Save, Loader2 } from "lucide-react"
import Link from "next/link"
import { useToast } from "@/hooks/use-toast"

type PayrollLine = {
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
}

export default function ManualPayrollPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [isSaving, setIsSaving] = useState(false)
  const [period, setPeriod] = useState("")
  const [entity, setEntity] = useState("")
  const [lines, setLines] = useState<PayrollLine[]>([
    {
      id: "1",
      employeeId: "",
      employeeName: "",
      department: "",
      position: "",
      regularHours: 160,
      overtimeHours: 0,
      regularRate: 0,
      overtimeRate: 0,
      grossPay: 0,
      employerCharges: 0,
    },
  ])

  const departments = [
    "Housekeeping",
    "Food & Beverage",
    "Front Office",
    "Maintenance",
    "Administration",
    "Sales & Marketing",
  ]

  const addLine = () => {
    setLines([
      ...lines,
      {
        id: String(Date.now()),
        employeeId: "",
        employeeName: "",
        department: "",
        position: "",
        regularHours: 160,
        overtimeHours: 0,
        regularRate: 0,
        overtimeRate: 0,
        grossPay: 0,
        employerCharges: 0,
      },
    ])
  }

  const removeLine = (id: string) => {
    if (lines.length > 1) {
      setLines(lines.filter((line) => line.id !== id))
    }
  }

  const updateLine = (id: string, field: keyof PayrollLine, value: string | number) => {
    setLines(
      lines.map((line) => {
        if (line.id === id) {
          const updated = { ...line, [field]: value }
          // Recalculate gross pay
          const regularPay = updated.regularHours * updated.regularRate
          const overtimePay = updated.overtimeHours * updated.overtimeRate
          updated.grossPay = regularPay + overtimePay
          // Calculate employer charges (20% of gross)
          updated.employerCharges = updated.grossPay * 0.2
          return updated
        }
        return line
      }),
    )
  }

  const totalGrossPay = lines.reduce((sum, line) => sum + line.grossPay, 0)
  const totalEmployerCharges = lines.reduce((sum, line) => sum + line.employerCharges, 0)
  const totalCost = totalGrossPay + totalEmployerCharges

  const handleSave = async () => {
    if (!period || !entity) {
      toast({
        title: "Missing information",
        description: "Please select a period and entity.",
        variant: "destructive",
      })
      return
    }

    const validLines = lines.filter(
      (line) => line.employeeName && line.department && line.grossPay > 0,
    )

    if (validLines.length === 0) {
      toast({
        title: "No valid entries",
        description: "Please add at least one employee with wages.",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1500))
    setIsSaving(false)

    toast({
      title: "Payroll saved",
      description: `Successfully created payroll for ${period} with ${validLines.length} employees.`,
    })

    router.push("/payroll")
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
              <h1 className="text-2xl font-bold text-foreground">Create Manual Payroll</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Enter payroll data manually for a specific period
              </p>
            </div>
          </div>
          <Button onClick={handleSave} disabled={isSaving} className="bg-primary hover:bg-primary/90">
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Payroll
              </>
            )}
          </Button>
        </div>

        {/* Period Selection */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4 text-foreground">Payroll Information</h2>
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="period">Period</Label>
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger id="period">
                  <SelectValue placeholder="Select period" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="January 2026">January 2026</SelectItem>
                  <SelectItem value="February 2026">February 2026</SelectItem>
                  <SelectItem value="March 2026">March 2026</SelectItem>
                  <SelectItem value="December 2025">December 2025</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="entity">Entity</Label>
              <Select value={entity} onValueChange={setEntity}>
                <SelectTrigger id="entity">
                  <SelectValue placeholder="Select entity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Grand Hotel Downtown">Grand Hotel Downtown</SelectItem>
                  <SelectItem value="Boutique Inn & Spa">Boutique Inn & Spa</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        {/* Payroll Lines */}
        <Card>
          <div className="p-6 border-b">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Payroll Lines</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Add employees and their wages for this pay period
                </p>
              </div>
              <Button variant="outline" onClick={addLine}>
                <Plus className="h-4 w-4 mr-2" />
                Add Line
              </Button>
            </div>
          </div>
          <div className="p-6 space-y-4">
            {lines.map((line, index) => (
              <div
                key={line.id}
                className="grid grid-cols-12 gap-4 p-4 bg-muted/30 rounded-lg items-end"
              >
                <div className="col-span-2 space-y-2">
                  <Label className="text-xs">Employee Name</Label>
                  <Input
                    placeholder="Name"
                    value={line.employeeName}
                    onChange={(e) => updateLine(line.id, "employeeName", e.target.value)}
                  />
                </div>
                <div className="col-span-2 space-y-2">
                  <Label className="text-xs">Department</Label>
                  <Select
                    value={line.department}
                    onValueChange={(value) => updateLine(line.id, "department", value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept} value={dept}>
                          {dept}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-1 space-y-2">
                  <Label className="text-xs">Reg. Hrs</Label>
                  <Input
                    type="number"
                    value={line.regularHours}
                    onChange={(e) => updateLine(line.id, "regularHours", Number(e.target.value))}
                  />
                </div>
                <div className="col-span-1 space-y-2">
                  <Label className="text-xs">Reg. Rate</Label>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="€/hr"
                    value={line.regularRate || ""}
                    onChange={(e) => updateLine(line.id, "regularRate", Number(e.target.value))}
                  />
                </div>
                <div className="col-span-1 space-y-2">
                  <Label className="text-xs">OT Hrs</Label>
                  <Input
                    type="number"
                    value={line.overtimeHours}
                    onChange={(e) => updateLine(line.id, "overtimeHours", Number(e.target.value))}
                  />
                </div>
                <div className="col-span-1 space-y-2">
                  <Label className="text-xs">OT Rate</Label>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="€/hr"
                    value={line.overtimeRate || ""}
                    onChange={(e) => updateLine(line.id, "overtimeRate", Number(e.target.value))}
                  />
                </div>
                <div className="col-span-1 space-y-2">
                  <Label className="text-xs">Gross Pay</Label>
                  <div className="h-10 px-3 py-2 bg-muted rounded-md text-sm font-medium">
                    €{line.grossPay.toLocaleString()}
                  </div>
                </div>
                <div className="col-span-1 space-y-2">
                  <Label className="text-xs">Employer</Label>
                  <div className="h-10 px-3 py-2 bg-muted rounded-md text-sm font-medium text-orange-600">
                    €{line.employerCharges.toLocaleString()}
                  </div>
                </div>
                <div className="col-span-1 space-y-2">
                  <Label className="text-xs">Total</Label>
                  <div className="h-10 px-3 py-2 bg-primary/10 rounded-md text-sm font-semibold text-primary">
                    €{(line.grossPay + line.employerCharges).toLocaleString()}
                  </div>
                </div>
                <div className="col-span-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeLine(line.id)}
                    disabled={lines.length === 1}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Summary */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4 text-foreground">Summary</h2>
          <div className="grid grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-muted-foreground">Number of Employees</p>
              <p className="text-2xl font-bold text-foreground">
                {lines.filter((l) => l.employeeName).length}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Gross Pay</p>
              <p className="text-2xl font-bold text-foreground">€{totalGrossPay.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Employer Charges</p>
              <p className="text-2xl font-bold text-orange-600">
                €{totalEmployerCharges.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Cost to Company</p>
              <p className="text-2xl font-bold text-primary">€{totalCost.toLocaleString()}</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
