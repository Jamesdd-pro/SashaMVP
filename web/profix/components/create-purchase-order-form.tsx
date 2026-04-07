"use client"

import { useState, useEffect, useRef } from "react"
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
import { ArrowLeft, X, FileText, Check, Calendar as CalendarIcon, Plus, Save, Trash2, AlertCircle } from "lucide-react"
import { createPurchaseOrder, getPurchaseOrder, updatePurchaseOrder, buildApiUrl, authenticatedFetch, updateAddressPreset } from "@/lib/api"

interface LineItem {
  id: number
  itemNumber: string
  description: string
  quantity: number
  unitPrice: number
  total: number
}


interface ShipToPreset {
  id: number
  name: string
  street_address?: string
  city?: string
  state?: string
  postal_code?: string
  country?: string
  contact_name?: string
  contact_phone?: string
  department?: string
  company_name?: string
  tenant_id: number
  created_at: string
  updated_at: string
}

function formatDate(d: Date): string {
  const day = String(d.getDate()).padStart(2, "0")
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const year = d.getFullYear()
  return `${day}.${month}.${year}`
}

function formatErrorMessage(error: string): string {
  // Handle duplicate PO number error (per tenant)
  if (error.includes("duplicate key") || error.includes("UniqueViolationError") || error.includes("already exists")) {
    // The error format is: Key (po_number, tenant_id)=(PO_NUMBER, TENANT_ID) already exists
    // We need to extract just the PO number (first value in the tuple)
    const poMatch = error.match(/\(po_number[^)]*\)=\(([^,]+)/)
    if (poMatch) {
      const poNumber = poMatch[1].trim()
      return `A purchase order with PO Number "${poNumber}" already exists for this hotel. Please use a different PO Number.`
    }
    return "A purchase order with this PO Number already exists for this hotel. Please use a different PO Number."
  }
  
  // Handle validation errors
  if (error.includes("validation") || error.includes("required")) {
    return "Please check all required fields are filled correctly."
  }
  
  // Handle network errors
  if (error.includes("network") || error.includes("fetch")) {
    return "Network error. Please check your connection and try again."
  }
  
  // Return original error if no specific pattern matches
  return error.length > 200 ? error.substring(0, 200) + "..." : error
}

interface CreatePurchaseOrderFormProps {
  purchaseOrderId?: number
}

export function CreatePurchaseOrderForm({ purchaseOrderId }: CreatePurchaseOrderFormProps = {}) {
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [poStatus, setPoStatus] = useState<"DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | null>(null)
  const [date, setDate] = useState(formatDate(new Date()))
  const [poNumber, setPONumber] = useState("")
  const [snNumber, setSNNumber] = useState("")
  const [category, setCategory] = useState<string>("")
  const [errorModalOpen, setErrorModalOpen] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string>("")
  
  // Ship To Information
  const [hotelName, setHotelName] = useState("")
  const [shipAddress, setShipAddress] = useState("")
  const [shipPostCode, setShipPostCode] = useState("")
  const [shipCity, setShipCity] = useState("")
  const [department, setDepartment] = useState("")
  const [requestorName, setRequestorName] = useState("")
  const [requestorPhone, setRequestorPhone] = useState("")
  
  // Line Items
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { id: 1, itemNumber: "", description: "", quantity: 0, unitPrice: 0, total: 0 },
  ])
  const [nextItemId, setNextItemId] = useState(2)
  // Track raw input strings for unit prices to allow typing "0.80"
  const unitPriceInputs = useRef<Record<number, string>>({})
  
  // Summary
  const [shipping, setShipping] = useState(0)
  const [other, setOther] = useState(0)
  const [comments, setComments] = useState("")
  
  // Ship To Presets
  const [shipToPresets, setShipToPresets] = useState<ShipToPreset[]>([])
  const [selectedShipToPresetId, setSelectedShipToPresetId] = useState<string>("")
  const [isSaveShipToDialogOpen, setIsSaveShipToDialogOpen] = useState(false)
  const [shipToPresetName, setShipToPresetName] = useState("")
  const [shipToPresetDisplayName, setShipToPresetDisplayName] = useState("")
  const [shipToFieldsModified, setShipToFieldsModified] = useState(false)
  
  const updateLineItem = (id: number, field: keyof LineItem, value: string | number) => {
    setLineItems(items =>
      items.map(item => {
        if (item.id === id) {
          const updated = { ...item, [field]: value }
          if (field === "quantity" || field === "unitPrice") {
            updated.total = updated.quantity * updated.unitPrice
          }
          return updated
        }
        return item
      })
    )
  }
  
  const addLineItem = () => {
    setLineItems(items => [
      ...items,
      { id: nextItemId, itemNumber: "", description: "", quantity: 0, unitPrice: 0, total: 0 }
    ])
    setNextItemId(id => id + 1)
  }
  
  const deleteLineItem = (id: number) => {
    setLineItems(items => items.filter(item => item.id !== id))
  }
  
  const subtotal = lineItems.reduce((sum, item) => sum + item.total, 0)
  const total = subtotal + shipping + other
  
  // Load purchase order data if editing
  useEffect(() => {
    const loadPurchaseOrder = async () => {
      if (!purchaseOrderId) {
        return
      }
      
      setIsLoading(true)
      try {
        const po = await getPurchaseOrder(purchaseOrderId)
        setIsEditing(true)
        setPoStatus(po.status)
        
        // Check if PO is approved or rejected - if so, don't allow editing
        if (po.status === "APPROVED" || po.status === "REJECTED") {
          setErrorMessage(`This purchase order has been ${po.status.toLowerCase()} and cannot be edited. Only DRAFT and PENDING_APPROVAL purchase orders can be edited.`)
          setErrorModalOpen(true)
          router.push("/purchase-orders")
          return
        }
        
        // Parse date from YYYY-MM-DD to DD.MM.YYYY
        if (po.order_date) {
          const dateParts = po.order_date.split("-")
          if (dateParts.length === 3) {
            setDate(`${dateParts[2]}.${dateParts[1]}.${dateParts[0]}`)
          }
        }
        
        setPONumber(po.po_number || "")
        setSNNumber(po.sn_number || "")
        setCategory(po.category || "")
        
        // Ship-to information
        setHotelName(po.ship_to_name || "")
        setShipAddress(po.ship_to_street_address || "")
        setShipPostCode(po.ship_to_postal_code || "")
        setShipCity(po.ship_to_city || "")
        setDepartment(po.ship_to_department || "")
        setRequestorName(po.ship_to_contact_name || "")
        setRequestorPhone(po.ship_to_contact_phone || "")
        
        // Line items
        if (po.items && po.items.lineItems && Array.isArray(po.items.lineItems)) {
          const items = po.items.lineItems.map((item: any, index: number) => ({
            id: index + 1,
            itemNumber: item.itemNumber || "",
            description: item.description || "",
            quantity: item.quantity || 0,
            unitPrice: item.unitPrice || 0,
            total: item.total || 0,
          }))
          setLineItems(items.length > 0 ? items : [{ id: 1, itemNumber: "", description: "", quantity: 0, unitPrice: 0, total: 0 }])
          setNextItemId(items.length + 1)
        }
        
        // Summary
        if (po.items) {
          setShipping(po.items.shipping || 0)
          setOther(po.items.other || 0)
        }
        setComments(po.notes || "")
      } catch (error) {
        console.error("Error loading purchase order:", error)
        setErrorMessage("Failed to load purchase order. Please try again.")
        setErrorModalOpen(true)
        router.push("/purchase-orders")
      } finally {
        setIsLoading(false)
      }
    }
    
    loadPurchaseOrder()
  }, [purchaseOrderId, router])
  
  // Load ship-to presets on mount
  useEffect(() => {
    const loadShipToPresets = async () => {
      try {
        const selectedTenantId = localStorage.getItem("selectedTenantId")
        if (!selectedTenantId) {
          return
        }

        const url = new URL(buildApiUrl("/api/purchase-orders/address-presets"), window.location.origin)
        url.searchParams.append("tenant_id", selectedTenantId)

        const response = await authenticatedFetch(url.toString(), {
          method: "GET",
        })

        if (response.ok) {
          const presets = await response.json()
          // Backend returns array directly
          if (Array.isArray(presets)) {
            setShipToPresets(presets)
          } else {
            console.warn("Unexpected ship-to preset response format:", presets)
            setShipToPresets([])
          }
        } else {
          const errorText = await response.text().catch(() => "Failed to load ship-to presets")
          let error: any
          try {
            error = JSON.parse(errorText)
          } catch {
            error = { detail: errorText || "Failed to load ship-to presets" }
          }
          console.error("Error loading ship-to presets:", {
            status: response.status,
            statusText: response.statusText,
            error: error,
            errorText: errorText
          })
          setShipToPresets([])
        }
      } catch (error) {
        console.error("Error loading ship-to presets:", {
          error: error,
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined
        })
        setShipToPresets([])
      }
    }
    loadShipToPresets()
  }, [])
  
  // Apply selected ship-to preset
  const handleShipToPresetSelect = (presetId: string) => {
    if (presetId === "no-preset") {
      // Clear form when "Choose Preset" is selected
      clearShipToFields()
      setShipToFieldsModified(false)
      return
    }
    
    setSelectedShipToPresetId(presetId)
    setShipToFieldsModified(false)
    if (presetId) {
      const preset = shipToPresets.find(p => p.id.toString() === presetId)
      if (preset) {
        setShipToPresetDisplayName(preset.name || "")
        setHotelName(preset.company_name || "") // Load hotel name from preset
        setShipAddress(preset.street_address || "")
        setShipPostCode(preset.postal_code || "")
        setShipCity(preset.city || "")
        setDepartment(preset.department || "")
        setRequestorName(preset.contact_name || "")
        setRequestorPhone(preset.contact_phone || "")
      }
    }
  }
  
  // Mark ship-to fields as modified when manually edited
  const markShipToFieldsModified = () => {
    if (selectedShipToPresetId) {
      setShipToFieldsModified(true)
    }
  }
  
  // Clear ship-to preset selection when fields are manually edited
  const clearShipToPresetSelection = () => {
    if (selectedShipToPresetId) {
      setSelectedShipToPresetId("")
      setShipToFieldsModified(false)
    }
  }
  
  // Clear all ship-to information fields
  const clearShipToFields = () => {
    setShipToPresetDisplayName("")
    setHotelName("")
    setShipAddress("")
    setShipPostCode("")
    setShipCity("")
    setDepartment("")
    setRequestorName("")
    setRequestorPhone("")
    setSelectedShipToPresetId("")
  }
  
  // Update existing ship-to preset (no dialog needed)
  const handleUpdateShipToPreset = async () => {
    if (!selectedShipToPresetId || !shipToFieldsModified) {
      return
    }
    
    try {
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (!selectedTenantId) {
        setErrorMessage("No tenant selected. Please select a tenant first.")
        setErrorModalOpen(true)
        return
      }

      const updatedPreset = await updateAddressPreset(
        Number(selectedTenantId),
        Number(selectedShipToPresetId),
        {
          name: shipToPresetDisplayName || undefined,
          company_name: hotelName || "",
          street_address: shipAddress || "",
          postal_code: shipPostCode || "",
          city: shipCity || "",
          contact_name: requestorName || "",
          contact_phone: requestorPhone || "",
          department: department || "",
        }
      )
      console.log("Address preset updated:", updatedPreset)
      const preset = updatedPreset as ShipToPreset
      // Update preset in list
      setShipToPresets(shipToPresets.map(p => p.id === preset.id ? preset : p))
      setShipToFieldsModified(false)
    } catch (error) {
      console.error("Error updating ship-to preset:", error)
      const message = error instanceof Error ? error.message : "Failed to update preset. Please try again."
      setErrorMessage(formatErrorMessage(message))
      setErrorModalOpen(true)
    }
  }

  // Save new ship-to preset (requires dialog for name)
  const handleSaveShipToPreset = async () => {
    if (!shipToPresetName.trim()) {
      return
    }
    
    try {
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (!selectedTenantId) {
        setErrorMessage("No tenant selected. Please select a tenant first.")
        setErrorModalOpen(true)
        return
      }

      const url = new URL(buildApiUrl("/api/purchase-orders/address-presets"), window.location.origin)
      url.searchParams.append("tenant_id", selectedTenantId)

      const response = await authenticatedFetch(url.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: shipToPresetName.trim(),
          company_name: hotelName && hotelName.trim() ? hotelName.trim() : "",
          street_address: shipAddress && shipAddress.trim() ? shipAddress.trim() : "",
          postal_code: shipPostCode && shipPostCode.trim() ? shipPostCode.trim() : "",
          city: shipCity && shipCity.trim() ? shipCity.trim() : "",
          contact_name: requestorName && requestorName.trim() ? requestorName.trim() : "",
          contact_phone: requestorPhone && requestorPhone.trim() ? requestorPhone.trim() : "",
          department: department && department.trim() ? department.trim() : "",
        }),
      })

      if (response.ok) {
        const preset = await response.json()
        console.log("Address preset saved:", preset)
        // Add new preset to list
        if (preset && preset.id) {
          setShipToPresets([...shipToPresets, preset])
          // Always select the newly created preset
          setSelectedShipToPresetId(preset.id.toString())
          // Populate display name from the created preset
          setShipToPresetDisplayName(preset.name || shipToPresetName.trim() || "")
          setShipToFieldsModified(false)
          setIsSaveShipToDialogOpen(false)
          setShipToPresetName("")
        } else {
          console.error("Invalid preset response:", preset)
          setErrorMessage("Failed to save preset: Invalid response from server")
        setErrorModalOpen(true)
        }
      } else {
        const errorText = await response.text()
        let error
        try {
          error = JSON.parse(errorText)
        } catch {
          error = { detail: errorText || "Failed to save preset" }
        }
        console.error("Error saving ship-to preset:", error)
        setErrorMessage(formatErrorMessage("Failed to save preset: " + (error.detail || "Unknown error")))
        setErrorModalOpen(true)
      }
    } catch (error) {
      console.error("Error saving ship-to preset:", error)
      const message = error instanceof Error ? error.message : "Failed to save preset. Please try again."
      setErrorMessage(formatErrorMessage(message))
      setErrorModalOpen(true)
    }
  }
  
  const handleCancel = () => {
    router.push("/purchase-orders")
  }
  
  // Validation function for submit for approval
  const validateForApproval = (): { isValid: boolean; errorMessage: string } => {
    // Validate header information
    if (!date) {
      return { isValid: false, errorMessage: "Please enter a date" }
    }
    
    // Validate date format
    const dateParts = date.split(".")
    if (dateParts.length !== 3) {
      return { isValid: false, errorMessage: "Invalid date format. Please use DD.MM.YYYY format." }
    }
    
    if (!category) {
      return { isValid: false, errorMessage: "Please select a category" }
    }
    
    // Validate ship-to information
    if (!hotelName.trim()) {
      return { isValid: false, errorMessage: "Please enter ship-to hotel name" }
    }
    
    if (!shipAddress.trim()) {
      return { isValid: false, errorMessage: "Please enter ship-to street address" }
    }
    
    if (!shipCity.trim()) {
      return { isValid: false, errorMessage: "Please enter ship-to city" }
    }
    
    if (!department.trim()) {
      return { isValid: false, errorMessage: "Please enter ship-to department" }
    }
    
    if (!requestorName.trim()) {
      return { isValid: false, errorMessage: "Please enter requestor name" }
    }
    
    // Requestor phone is optional, so we skip validation
    
    // Validate summary - shipping and other should default to 0 if not set
    const shippingValue = shipping ?? 0
    const otherValue = other ?? 0
    if (isNaN(shippingValue) || shippingValue < 0) {
      return { isValid: false, errorMessage: "Please enter a valid shipping amount (0 or greater)" }
    }
    
    if (isNaN(otherValue) || otherValue < 0) {
      return { isValid: false, errorMessage: "Please enter a valid other amount (0 or greater)" }
    }
    
    // Validate line items - at least 1 item with valid data
    const validItems = lineItems.filter(item => 
      item.description && item.description.trim() && 
      item.quantity > 0 && 
      item.unitPrice > 0
    )
    
    if (validItems.length === 0) {
      return { isValid: false, errorMessage: "Please add at least one line item with description, quantity > 0, and unit price > 0" }
    }
    
    return { isValid: true, errorMessage: "" }
  }
  
  // Check if form is valid for approval (for button disable state)
  const isFormValidForApproval = (): boolean => {
    return validateForApproval().isValid
  }

  const handleSaveDraft = async () => {
    try {
      // Get tenant_id from localStorage
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (!selectedTenantId) {
        setErrorMessage("No tenant selected. Please select a tenant first.")
        setErrorModalOpen(true)
        return
      }

      // Minimal validation for draft - only check date format if date is provided
      // Allow saving drafts with incomplete data
      let orderDate: string
      if (date) {
        const dateParts = date.split(".")
        if (dateParts.length !== 3) {
          setErrorMessage("Invalid date format. Please use DD.MM.YYYY format.")
          setErrorModalOpen(true)
          return
        }
        const [day, month, year] = dateParts
        orderDate = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
      } else {
        // Use today's date if not provided
        const today = new Date()
        orderDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
      }

      // Prepare items array
      const items = {
        lineItems: lineItems.map(item => ({
          itemNumber: item.itemNumber,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          total: item.total,
        })),
        shipping,
        other,
      }

      // Create purchase order with DRAFT status
      // PO number will be auto-generated by backend
      const purchaseOrderData: any = {
        sn_number: snNumber && snNumber.trim() ? snNumber.trim() : undefined,
        order_date: orderDate,
        total_amount: total,
        currency: "EUR",
        items,
        notes: comments || undefined,
        status: "DRAFT",
        // Vendor information - now comes from linked invoices, so set to undefined
        vendor_name: undefined,
        vendor_contact_name: undefined,
        vendor_email: undefined,
        vendor_phone: undefined,
        vendor_address: undefined,
        // Ship-to information (stored directly)
        ship_to_name: hotelName || undefined,
        ship_to_street_address: shipAddress || undefined,
        ship_to_city: shipCity || undefined,
        ship_to_postal_code: shipPostCode || undefined,
        ship_to_contact_name: requestorName || undefined,
        ship_to_contact_phone: requestorPhone || undefined,
        ship_to_department: department || undefined,
        category: category && category.trim() ? category.trim() : null,
      }
      
      let result
      if (isEditing && purchaseOrderId) {
        // Update existing purchase order as draft
        // Remove po_number from update data since it cannot be changed
        const { po_number, ...updateData } = purchaseOrderData
        result = await updatePurchaseOrder(purchaseOrderId, updateData)
        console.log("Purchase order updated as draft:", result)
      } else {
        // Create new purchase order as draft
        result = await createPurchaseOrder(parseInt(selectedTenantId), purchaseOrderData)
        console.log("Purchase order saved as draft:", result)
      }

      // Navigate to purchase orders list
      router.push("/purchase-orders")
    } catch (error) {
      console.error("Error saving draft:", error)
      const message = error instanceof Error ? error.message : "Failed to save draft. Please try again."
      setErrorMessage(formatErrorMessage(message))
      setErrorModalOpen(true)
    }
  }
  
  const handleSubmit = async () => {
    try {
      // Get tenant_id from localStorage
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (!selectedTenantId) {
        setErrorMessage("No tenant selected. Please select a tenant first.")
        setErrorModalOpen(true)
        return
      }

      // Validate all required fields for approval
      const validation = validateForApproval()
      if (!validation.isValid) {
        setErrorMessage(validation.errorMessage)
        setErrorModalOpen(true)
        return
      }

      // Parse date from DD.MM.YYYY format
      const dateParts = date.split(".")
      if (dateParts.length !== 3) {
        setErrorMessage("Invalid date format. Please use DD.MM.YYYY format.")
        setErrorModalOpen(true)
        return
      }
      const [day, month, year] = dateParts
      const orderDate = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`

      // Prepare items array
      const items = {
        lineItems: lineItems.map(item => ({
          itemNumber: item.itemNumber,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          total: item.total,
        })),
        shipping,
        other,
      }

      // Combine vendor address fields
      // Create purchase order with PENDING_APPROVAL status
      // PO number will be auto-generated by backend
      const purchaseOrderData: any = {
        sn_number: snNumber && snNumber.trim() ? snNumber.trim() : undefined,
        order_date: orderDate,
        total_amount: total,
        currency: "EUR",
        items,
        notes: comments || undefined,
        status: "PENDING_APPROVAL" as const,
        // Vendor information - now comes from linked invoices, so set to undefined
        vendor_name: undefined,
        vendor_contact_name: undefined,
        vendor_email: undefined,
        vendor_phone: undefined,
        vendor_address: undefined,
        // Ship-to information (stored directly)
        ship_to_name: hotelName || undefined,
        ship_to_street_address: shipAddress || undefined,
        ship_to_city: shipCity || undefined,
        ship_to_postal_code: shipPostCode || undefined,
        ship_to_contact_name: requestorName || undefined,
        ship_to_contact_phone: requestorPhone || undefined,
        ship_to_department: department || undefined,
        category: category && category.trim() ? category.trim() : null,
      }

      console.log("Submitting purchase order:", purchaseOrderData)

      let result
      if (isEditing && purchaseOrderId) {
        // Update existing purchase order
        // Remove po_number from update data since it cannot be changed
        const { po_number, ...updateData } = purchaseOrderData
        result = await updatePurchaseOrder(purchaseOrderId, updateData)
        console.log("Purchase order updated successfully:", result)
      } else {
        // Create new purchase order
        result = await createPurchaseOrder(parseInt(selectedTenantId), purchaseOrderData)
        console.log("Purchase order created successfully:", result)
      }

      // Navigate to purchase orders list
      router.push("/purchase-orders")
    } catch (error) {
      console.error("Error submitting for approval:", error)
      const message = error instanceof Error ? error.message : "Failed to submit for approval. Please try again."
      setErrorMessage(formatErrorMessage(message))
      setErrorModalOpen(true)
    }
  }
  
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <p className="text-muted-foreground">Loading purchase order...</p>
      </div>
    )
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link href="/purchase-orders">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-semibold text-foreground">
            {isEditing ? "Edit Purchase Order" : "Create New Purchase Order"}
          </h1>
          <p className="text-muted-foreground mt-1">
            {isEditing 
              ? "Update the purchase order details below."
              : "Fill in all required fields to create a complete purchase order. PO Number will be auto-generated."}
          </p>
        </div>
      </div>
      
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column - Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Purchase Order Details */}
          <Card className="p-6 gap-0">
            <h2 className="text-lg font-semibold text-foreground mb-4 pb-2.5 border-b">Purchase Order Details</h2>
            <div className="mt-[10px] grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="date">
                  Date <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="date"
                    placeholder="dd.mm.yyyy"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="snNumber">SN Number</Label>
                <Input
                  id="snNumber"
                  placeholder="Serial number (optional)"
                  value={snNumber}
                  onChange={(e) => setSNNumber(e.target.value)}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="category">
                  Category <span className="text-destructive">*</span>
                </Label>
                <Select value={category || undefined} onValueChange={(value) => setCategory(value || "")}>
                  <SelectTrigger id="category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="office-supplies">Office Supplies</SelectItem>
                    <SelectItem value="hardware">Hardware</SelectItem>
                    <SelectItem value="stationery">Stationery</SelectItem>
                    <SelectItem value="utilities">Utilities</SelectItem>
                    <SelectItem value="transportation">Transportation</SelectItem>
                    <SelectItem value="services">Services</SelectItem>
                    <SelectItem value="catering">Catering</SelectItem>
                    <SelectItem value="software">Software</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </Card>
          
          {/* Ship To Information */}
          <Card className="p-6 gap-0">
            <div className="flex items-center justify-between mb-4 pb-2.5 border-b">
              <h2 className="text-lg font-semibold text-foreground">Ship To Information</h2>
              <div className="flex items-center gap-2">
                <Select value={selectedShipToPresetId || "no-preset"} onValueChange={handleShipToPresetSelect}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Choose preset" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="no-preset">
                      Choose Preset
                    </SelectItem>
                    {shipToPresets.length === 0 ? (
                        <SelectItem value="no-presets" disabled>
                          No presets available
                        </SelectItem>
                      ) : (
                        shipToPresets.map((preset) => (
                          <SelectItem key={preset.id} value={preset.id.toString()}>
                            {preset.name}
                          </SelectItem>
                        ))
                      )}
                  </SelectContent>
                </Select>
                {selectedShipToPresetId ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!shipToFieldsModified}
                      onClick={handleUpdateShipToPreset}
                    >
                      <Save className="h-4 w-4 mr-1.5" />
                      Update Preset
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!shipToFieldsModified}
                      onClick={() => {
                        setShipToPresetName(shipToPresetDisplayName || "")
                        setIsSaveShipToDialogOpen(true)
                      }}
                    >
                      <Save className="h-4 w-4 mr-1.5" />
                      Save as New
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShipToPresetName(shipToPresetDisplayName || "")
                      setIsSaveShipToDialogOpen(true)
                    }}
                  >
                    <Save className="h-4 w-4 mr-1.5" />
                    Save Preset
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearShipToFields}
                >
                  <Trash2 className="h-4 w-4 mr-1.5" />
                  Clear
                </Button>
              </div>
            </div>
            {selectedShipToPresetId && (
              <div className="mb-4">
                <div className="space-y-2">
                  <Label htmlFor="shipToPresetDisplayName">
                    Preset Name
                  </Label>
                  <Input
                    id="shipToPresetDisplayName"
                    placeholder="Preset name"
                    value={shipToPresetDisplayName}
                    onChange={(e) => {
                      setShipToPresetDisplayName(e.target.value)
                      markShipToFieldsModified()
                    }}
                  />
                </div>
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="hotelName">
                  Company Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="hotelName"
                  placeholder="Company name"
                  value={hotelName}
                  onChange={(e) => {
                    setHotelName(e.target.value)
                    markShipToFieldsModified()
                  }}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="shipAddress">
                  Address <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="shipAddress"
                  placeholder="Street address"
                  value={shipAddress}
                  onChange={(e) => {
                    setShipAddress(e.target.value)
                    markShipToFieldsModified()
                  }}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="shipPostCode">Post Code</Label>
                <Input
                  id="shipPostCode"
                  placeholder="Postal code"
                  value={shipPostCode}
                  onChange={(e) => {
                    setShipPostCode(e.target.value)
                    markShipToFieldsModified()
                  }}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="shipCity">
                  City <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="shipCity"
                  placeholder="City"
                  value={shipCity}
                  onChange={(e) => {
                    setShipCity(e.target.value)
                    markShipToFieldsModified()
                  }}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="department">
                  Department <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={department}
                  onValueChange={(value) => {
                    setDepartment(value)
                    markShipToFieldsModified()
                  }}
                >
                  <SelectTrigger id="department" className="w-full">
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="operations">Operations</SelectItem>
                    <SelectItem value="it">IT</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="facilities">Facilities</SelectItem>
                    <SelectItem value="marketing">Marketing</SelectItem>
                    <SelectItem value="hr">HR</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="requestorName">
                  Requestor Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="requestorName"
                  placeholder="Your name"
                  value={requestorName}
                  onChange={(e) => {
                    setRequestorName(e.target.value)
                    markShipToFieldsModified()
                  }}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="requestorPhone">Requestor Phone</Label>
                <Input
                  id="requestorPhone"
                  placeholder="Your phone number"
                  value={requestorPhone}
                  onChange={(e) => {
                    setRequestorPhone(e.target.value)
                    markShipToFieldsModified()
                  }}
                />
              </div>
            </div>
          </Card>
          
          {/* Save Ship To Preset Dialog */}
          <Dialog open={isSaveShipToDialogOpen} onOpenChange={setIsSaveShipToDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Save Ship To Preset</DialogTitle>
                <DialogDescription>
                  {selectedShipToPresetId && shipToFieldsModified 
                    ? "Enter a name to save the current information as a new preset. The original preset will remain unchanged."
                    : "Enter a name for this ship-to preset. You can use it later to quickly fill in ship-to information."}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="shipToPresetName">
                    Preset Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="shipToPresetName"
                    placeholder="e.g., Main Office, Warehouse Location"
                    value={shipToPresetName}
                    onChange={(e) => setShipToPresetName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && shipToPresetName.trim()) {
                        handleSaveShipToPreset()
                      }
                    }}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsSaveShipToDialogOpen(false)
                    setShipToPresetName("")
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveShipToPreset}
                  disabled={!shipToPresetName.trim()}
                >
                  Save Preset
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          
          {/* Line Items */}
          <Card className="p-6 gap-0">
            <h2 className="text-lg font-semibold text-foreground mb-4 pb-2.5 border-b">Line Items</h2>
            <div className="mt-[10px]">
              <p className="text-sm text-muted-foreground mb-4">
                Enter item details. Totals calculate automatically.
              </p>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-3 text-sm font-medium text-muted-foreground">#</th>
                    <th className="text-left py-2 px-3 text-sm font-medium text-muted-foreground">Item Number</th>
                    <th className="text-left py-2 px-3 text-sm font-medium text-muted-foreground">
                      Description <span className="text-destructive">*</span>
                    </th>
                    <th className="text-left py-2 px-3 text-sm font-medium text-muted-foreground">
                      Quantity <span className="text-destructive">*</span>
                    </th>
                    <th className="text-left py-2 px-3 text-sm font-medium text-muted-foreground">
                      Unit Price <span className="text-destructive">*</span>
                    </th>
                    <th className="text-left py-2 px-3 text-sm font-medium text-muted-foreground">Total</th>
                    <th className="text-left py-2 px-3 text-sm font-medium text-muted-foreground w-12"></th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((item, index) => (
                    <tr key={item.id} className="border-b">
                      <td className="py-3 px-3 text-sm">{index + 1}</td>
                      <td className="py-3 px-3">
                        <Input
                          placeholder="Item #"
                          value={item.itemNumber}
                          onChange={(e) => updateLineItem(item.id, "itemNumber", e.target.value)}
                          className="w-full"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <Input
                          placeholder="Description"
                          value={item.description}
                          onChange={(e) => updateLineItem(item.id, "description", e.target.value)}
                          className="w-full"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <Input
                          type="number"
                          placeholder="Qty"
                          value={item.quantity || ""}
                          onChange={(e) => updateLineItem(item.id, "quantity", parseFloat(e.target.value) || 0)}
                          className="w-full"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={unitPriceInputs.current[item.id] !== undefined 
                            ? unitPriceInputs.current[item.id]
                            : (item.unitPrice === 0 ? "" : item.unitPrice.toString())
                          }
                          onChange={(e) => {
                            const val = e.target.value.trim()
                            // Store raw input string
                            unitPriceInputs.current[item.id] = val
                            
                            // Allow empty string
                            if (val === "") {
                              updateLineItem(item.id, "unitPrice", 0)
                              return
                            }
                            // Allow typing decimal numbers including "0.", "0.8", "0.80"
                            if (/^\d*\.?\d*$/.test(val)) {
                              // Parse the number (allows "0.", "0.8", "0.80" etc.)
                              const num = parseFloat(val)
                              if (!isNaN(num)) {
                                updateLineItem(item.id, "unitPrice", num)
                              } else if (val === ".") {
                                // Allow just "." while typing
                                updateLineItem(item.id, "unitPrice", 0)
                              }
                            }
                            // If invalid format, ignore the input
                          }}
                          onBlur={(e) => {
                            // Format the value properly on blur and clear raw input
                            const val = e.target.value.trim()
                            if (val === "" || val === ".") {
                              updateLineItem(item.id, "unitPrice", 0)
                              delete unitPriceInputs.current[item.id]
                            } else {
                              const num = parseFloat(val)
                              updateLineItem(item.id, "unitPrice", isNaN(num) ? 0 : num)
                              delete unitPriceInputs.current[item.id]
                            }
                          }}
                          className="w-full"
                        />
                      </td>
                      <td className="py-3 px-3 text-sm font-medium">
                        ${item.total.toFixed(2)}
                      </td>
                      <td className="py-3 px-1">
                        {lineItems.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteLineItem(item.id)}
                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-2">
              <Button
                type="button"
                variant="outline"
                onClick={addLineItem}
                className="w-full"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Add Item
              </Button>
            </div>
            </div>
          </Card>
          
          {/* Comments */}
          <Card className="p-6 gap-0">
            <h2 className="text-lg font-semibold text-foreground mb-4 pb-2.5 border-b">
              Comments or Special Instructions
            </h2>
            <div className="mt-[10px]">
              <Textarea
                placeholder="Enter any special instructions, delivery notes, or additional comments..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="min-h-[120px]"
              />
            </div>
          </Card>
        </div>
        
        {/* Right Column - Summary */}
        <div className="space-y-6">
          <Card className="p-6 sticky top-[88px] z-20">
            <h2 className="text-lg font-semibold text-foreground mb-4">Summary</h2>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Subtotal</span>
                <span className="text-sm font-medium">${subtotal.toFixed(2)}</span>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="shipping">Shipping</Label>
                <Input
                  id="shipping"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={shipping || ""}
                  onChange={(e) => setShipping(parseFloat(e.target.value) || 0)}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="other">Other</Label>
                <Input
                  id="other"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={other || ""}
                  onChange={(e) => setOther(parseFloat(e.target.value) || 0)}
                />
              </div>
              
              <div className="flex justify-between items-center pt-4 border-t">
                <span className="font-semibold">Total</span>
                <span className="text-lg font-bold">${total.toFixed(2)}</span>
              </div>
            </div>
            
            {/* Action Buttons */}
            <div className="mt-6 space-y-3">
              <Button
                variant="outline"
                className="w-full"
                onClick={handleCancel}
              >
                <X className="h-4 w-4 mr-1.5" />
                Cancel
              </Button>
              
              <Button
                variant="outline"
                className="w-full"
                onClick={handleSaveDraft}
              >
                <FileText className="h-4 w-4 mr-1.5" />
                Save as Draft
              </Button>
              
              <Button
                className="w-full"
                onClick={handleSubmit}
                disabled={!isFormValidForApproval()}
                title={!isFormValidForApproval() ? "Please fill all required fields: header info, vendor, ship-to, summary, and at least 1 line item" : ""}
              >
                <Check className="h-4 w-4 mr-1.5" />
                Submit for Approval
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Error Modal */}
      <Dialog open={errorModalOpen} onOpenChange={setErrorModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
                <AlertCircle className="h-5 w-5 text-destructive" />
              </div>
              <DialogTitle>Error</DialogTitle>
            </div>
            <DialogDescription className="pt-2">
              {errorMessage}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setErrorModalOpen(false)} className="w-full sm:w-auto">
              OK
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

