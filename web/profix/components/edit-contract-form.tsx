"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ArrowLeft, Calendar as CalendarIcon, Save, AlertCircle } from "lucide-react"
import { getContract, updateContract, type ContractResponse, type UpdateContractRequest } from "@/lib/api"

interface EditContractFormProps {
  contractId: number
}

function formatDateForInput(dateString: string): string {
  // Convert YYYY-MM-DD to DD.MM.YYYY
  const date = new Date(dateString)
  const day = String(date.getDate()).padStart(2, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const year = date.getFullYear()
  return `${day}.${month}.${year}`
}

function parseDateInput(dateString: string): string {
  // Convert DD.MM.YYYY to YYYY-MM-DD
  const parts = dateString.split(".")
  if (parts.length !== 3) return ""
  const [day, month, year] = parts
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
}

export function EditContractForm({ contractId }: EditContractFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errorModalOpen, setErrorModalOpen] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string>("")
  
  // Basic Information
  const [vendor, setVendor] = useState("")
  const [amount, setAmount] = useState("")
  const [subscriptionPayment, setSubscriptionPayment] = useState("")
  const [additionalPayments, setAdditionalPayments] = useState("")
  const [billingFrequency, setBillingFrequency] = useState<"MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY" | "ONE_TIME" | "CUSTOM">("MONTHLY")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [contractTerm, setContractTerm] = useState("")
  const [department, setDepartment] = useState("")
  const [paymentTerms, setPaymentTerms] = useState<string | undefined>(undefined)
  const [customPaymentTerms, setCustomPaymentTerms] = useState("")
  const [paymentTermsMode, setPaymentTermsMode] = useState<"preset" | "custom">("preset")
  
  // Tax Information
  const [taxTreatment, setTaxTreatment] = useState("")
  const [taxRate, setTaxRate] = useState("")
  const [taxAmount, setTaxAmount] = useState("")
  
  // Vendor Contact Information
  const [contactName, setContactName] = useState("")
  const [contactEmail, setContactEmail] = useState("")
  const [contactPhone, setContactPhone] = useState("")
  const [taxId, setTaxId] = useState("")
  
  // Contract Description
  const [contractDescription, setContractDescription] = useState("")
  
  // Contract data
  const [contract, setContract] = useState<ContractResponse | null>(null)

  // Load contract data
  useEffect(() => {
    const loadContract = async () => {
      try {
        setIsLoading(true)
        const data = await getContract(contractId)
        setContract(data)
        
        // Populate form fields
        setVendor(data.vendor || "")
        setAmount(data.amount || "")
        setSubscriptionPayment(data.subscription_payment || "")
        setAdditionalPayments(data.additional_payments || "")
        setBillingFrequency(data.billing_frequency)
        setStartDate(formatDateForInput(data.contract_start_date))
        setEndDate(formatDateForInput(data.contract_end_date))
        setContractTerm(data.contract_term || "")
        setDepartment(data.department || "")
        const presetValues = ["Net 30", "Net 15", "Net 60", "Due on Receipt", "2/10 Net 30"]
        const loadedPaymentTerms = data.payment_terms || undefined
        if (loadedPaymentTerms && !presetValues.includes(loadedPaymentTerms)) {
          // Custom payment terms
          setPaymentTermsMode("custom")
          setCustomPaymentTerms(loadedPaymentTerms)
          setPaymentTerms(undefined)
        } else {
          // Preset payment terms
          setPaymentTermsMode("preset")
          setPaymentTerms(loadedPaymentTerms)
          setCustomPaymentTerms("")
        }
        setTaxTreatment(data.tax_treatment || "")
        setTaxRate(data.tax_rate || "")
        setTaxAmount("") // Tax amount is calculated, not stored
        setContactName(data.contact_name || "")
        setContactEmail(data.contact_email || "")
        setContactPhone("") // Contact phone not in schema
        setTaxId(data.tax_id || "")
        setContractDescription(data.contract_description || "")
      } catch (error) {
        console.error("Error loading contract:", error)
        setErrorMessage("Failed to load contract. Please try again.")
        setErrorModalOpen(true)
        router.push("/contracts")
      } finally {
        setIsLoading(false)
      }
    }
    
    loadContract()
  }, [contractId, router])
  
  const handleSave = async () => {
    try {
      setSaving(true)
      
      // Validate required fields
      if (!vendor.trim()) {
        setErrorMessage("Supplier Name is required")
        setErrorModalOpen(true)
        return
      }
      
      if (!amount || parseFloat(amount) <= 0) {
        setErrorMessage("Contract Amount is required and must be greater than 0")
        setErrorModalOpen(true)
        return
      }
      
      if (!startDate) {
        setErrorMessage("Start Date is required")
        setErrorModalOpen(true)
        return
      }
      
      if (!endDate) {
        setErrorMessage("End Date is required")
        setErrorModalOpen(true)
        return
      }
      
      // Parse dates
      const parsedStartDate = parseDateInput(startDate)
      const parsedEndDate = parseDateInput(endDate)
      
      if (!parsedStartDate || !parsedEndDate) {
        setErrorMessage("Invalid date format. Please use DD.MM.YYYY format.")
        setErrorModalOpen(true)
        return
      }
      
      // Prepare update request
      const updateData: UpdateContractRequest = {
        vendor: vendor.trim() || null,
        tax_id: taxId.trim() || null,
        billing_frequency: billingFrequency,
        amount: amount || null,
        subscription_payment: subscriptionPayment ? subscriptionPayment : null,
        additional_payments: additionalPayments ? additionalPayments : null,
        contract_term: contractTerm.trim() || null,
        contract_description: contractDescription.trim() || null,
        department: department.trim() || null,
        tax_rate: taxRate ? taxRate : null,
        tax_treatment: taxTreatment.trim() || null,
        payment_terms: paymentTermsMode === "custom" 
          ? (customPaymentTerms.trim() || null)
          : (paymentTerms?.trim() || null),
        contact_name: contactName.trim() || null,
        contact_email: contactEmail.trim() || null,
        vendor_address: null, // Not in form yet
        contract_start_date: parsedStartDate,
        contract_end_date: parsedEndDate,
      }
      
      await updateContract(contractId, updateData)
      
      // Navigate to contract detail page
      router.push(`/contracts/${contractId}`)
    } catch (error) {
      console.error("Error updating contract:", error)
      const message = error instanceof Error ? error.message : "Failed to update contract. Please try again."
      setErrorMessage(message)
      setErrorModalOpen(true)
    } finally {
      setSaving(false)
    }
  }
  
  const handleCancel = () => {
    router.push(`/contracts/${contractId}`)
  }
  
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <p className="text-muted-foreground">Loading contract...</p>
      </div>
    )
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href={`/contracts/${contractId}`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-semibold text-foreground">Edit Contract</h1>
            <p className="text-muted-foreground mt-1">
              Contract ID: {contractId}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleCancel} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <>
                <Save className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        {/* Basic Information */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-foreground mb-6">Basic Information</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="vendor">
                Supplier Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="vendor"
                placeholder="e.g., Office Supplies Co"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="amount">
                Contract Amount <span className="text-destructive">*</span>
              </Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="subscriptionPayment">
                Subscription Payment
              </Label>
              <Input
                id="subscriptionPayment"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={subscriptionPayment}
                onChange={(e) => setSubscriptionPayment(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Periodic payment amount</p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="additionalPayments">
                Additional Payments
              </Label>
              <Input
                id="additionalPayments"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={additionalPayments}
                onChange={(e) => setAdditionalPayments(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">One-time payment for additional services (added to first period)</p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="billingFrequency">
                Billing Frequency <span className="text-destructive">*</span>
              </Label>
              <Select value={billingFrequency} onValueChange={(value: any) => setBillingFrequency(value)}>
                <SelectTrigger id="billingFrequency">
                  <SelectValue placeholder="Select frequency" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MONTHLY">Monthly</SelectItem>
                  <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                  <SelectItem value="HALF_YEARLY">Semi-annual</SelectItem>
                  <SelectItem value="YEARLY">Yearly</SelectItem>
                  <SelectItem value="ONE_TIME">One Time</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="startDate">
                Start Date <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="startDate"
                  placeholder="dd.mm.yyyy"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="endDate">
                End Date <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="endDate"
                  placeholder="dd.mm.yyyy"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="department">
                Department <span className="text-destructive">*</span>
              </Label>
              <Select value={department} onValueChange={setDepartment}>
                <SelectTrigger id="department">
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Operations">Operations</SelectItem>
                  <SelectItem value="Finance">Finance</SelectItem>
                  <SelectItem value="IT">IT</SelectItem>
                  <SelectItem value="HR">HR</SelectItem>
                  <SelectItem value="Marketing">Marketing</SelectItem>
                  <SelectItem value="Sales">Sales</SelectItem>
                  <SelectItem value="Legal">Legal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="paymentTerms">Payment Terms</Label>
              <Select 
                value={paymentTermsMode === "custom" ? "custom" : (paymentTerms || "")} 
                onValueChange={(value) => {
                  if (value === "custom") {
                    setPaymentTermsMode("custom")
                    setPaymentTerms(undefined)
                  } else {
                    setPaymentTermsMode("preset")
                    setPaymentTerms(value || undefined)
                    setCustomPaymentTerms("")
                  }
                }}
              >
                <SelectTrigger id="paymentTerms">
                  <SelectValue placeholder="Select payment terms" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Net 30">Net 30</SelectItem>
                  <SelectItem value="Net 15">Net 15</SelectItem>
                  <SelectItem value="Net 60">Net 60</SelectItem>
                  <SelectItem value="Due on Receipt">Due on Receipt</SelectItem>
                  <SelectItem value="2/10 Net 30">2/10 Net 30</SelectItem>
                  <SelectItem value="custom">Custom</SelectItem>
                </SelectContent>
              </Select>
              {paymentTermsMode === "custom" && (
                <Input
                  id="customPaymentTerms"
                  placeholder="Enter custom payment terms"
                  value={customPaymentTerms}
                  onChange={(e) => setCustomPaymentTerms(e.target.value)}
                />
              )}
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="contractTerm">Contract Term</Label>
              <Input
                id="contractTerm"
                placeholder="e.g., 12 months"
                value={contractTerm}
                onChange={(e) => setContractTerm(e.target.value)}
              />
            </div>
          </div>
        </Card>

        {/* Tax Information */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-foreground mb-6">Tax Information</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="taxTreatment">Amount Includes Tax</Label>
              <Select value={taxTreatment} onValueChange={setTaxTreatment}>
                <SelectTrigger id="taxTreatment">
                  <SelectValue placeholder="Select option" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="No - Tax Excluded">No - Tax Excluded</SelectItem>
                  <SelectItem value="Yes - Tax Included">Yes - Tax Included</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="taxRate">Tax Rate (%)</Label>
              <Input
                id="taxRate"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="taxAmount">Tax Amount (if fixed)</Label>
              <Input
                id="taxAmount"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={taxAmount}
                onChange={(e) => setTaxAmount(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Leave blank if tax should be calculated based on tax rate
              </p>
            </div>
          </div>
        </Card>

        {/* Vendor Contact Information */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-foreground mb-6">Vendor Contact Information</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="contactName">Contact Name</Label>
              <Input
                id="contactName"
                placeholder="e.g., John Smith"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="contactEmail">Contact Email</Label>
              <Input
                id="contactEmail"
                type="email"
                placeholder="e.g., john@example.com"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="contactPhone">Contact Phone</Label>
              <Input
                id="contactPhone"
                type="tel"
                placeholder="e.g., +1 (555) 123-4567"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="taxId">Tax ID / EIN</Label>
              <Input
                id="taxId"
                placeholder="e.g., 12-3456789"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
              />
            </div>
          </div>
        </Card>

        {/* Contract Description */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-foreground mb-6">Contract Description</h2>
          <div className="space-y-2">
            <Label htmlFor="contractDescription">Description</Label>
            <Textarea
              id="contractDescription"
              placeholder="Enter contract description..."
              value={contractDescription}
              onChange={(e) => setContractDescription(e.target.value)}
              className="min-h-[100px]"
            />
          </div>
        </Card>
      </div>

      {/* Error Dialog */}
      <Dialog open={errorModalOpen} onOpenChange={setErrorModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
              Error
            </DialogTitle>
            <DialogDescription>{errorMessage}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setErrorModalOpen(false)}>OK</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

