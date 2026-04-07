"use client"

import type React from "react"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Progress } from "@/components/ui/progress"
import {
  Upload,
  FileText,
  CheckCircle,
  AlertCircle,
  Loader2,
  Eye,
  X,
  Building2,
  Calendar,
  DollarSign,
  Tag,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface InvoiceData {
  vendor: string
  invoiceNumber: string
  date: string
  amount: string
  category: string
  description: string
  confidence: number
}

type VerificationStatus = "idle" | "uploading" | "processing" | "verified" | "needs-review"

const usaliCategories = [
  "Food & Beverage",
  "Rooms",
  "Housekeeping",
  "Property Maintenance",
  "Utilities",
  "Administrative",
  "Marketing",
  "Other Operating Expenses",
]

export function InvoiceVerifier() {
  const [status, setStatus] = useState<VerificationStatus>("idle")
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [invoiceData, setInvoiceData] = useState<InvoiceData>({
    vendor: "",
    invoiceNumber: "",
    date: "",
    amount: "",
    category: "",
    description: "",
    confidence: 0,
  })

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
      setStatus("idle")

      // Create preview URL for images and PDFs
      const url = URL.createObjectURL(selectedFile)
      setPreviewUrl(url)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile) {
      setFile(droppedFile)
      setStatus("idle")

      const url = URL.createObjectURL(droppedFile)
      setPreviewUrl(url)
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }

  const processInvoice = async () => {
    if (!file) return

    setStatus("uploading")

    // Simulate upload
    await new Promise((resolve) => setTimeout(resolve, 1000))

    setStatus("processing")

    // Simulate AI processing
    await new Promise((resolve) => setTimeout(resolve, 2000))

    // Mock extracted data
    const mockData: InvoiceData = {
      vendor: "Sysco Food Services",
      invoiceNumber: "INV-2024-" + Math.floor(Math.random() * 1000),
      date: new Date().toISOString().split("T")[0],
      amount: (Math.random() * 5000 + 500).toFixed(2),
      category: "Food & Beverage",
      description: "Monthly food and beverage supplies",
      confidence: Math.floor(Math.random() * 30) + 70,
    }

    setInvoiceData(mockData)
    setStatus(mockData.confidence >= 80 ? "verified" : "needs-review")
  }

  const clearInvoice = () => {
    setFile(null)
    setPreviewUrl(null)
    setStatus("idle")
    setInvoiceData({
      vendor: "",
      invoiceNumber: "",
      date: "",
      amount: "",
      category: "",
      description: "",
      confidence: 0,
    })
  }

  const saveInvoice = () => {
    console.log("Saving invoice:", invoiceData)
    // Here you would typically save to a database
    alert("Invoice saved successfully!")
  }

  const getStatusConfig = () => {
    switch (status) {
      case "uploading":
        return {
          icon: Loader2,
          label: "Uploading...",
          color: "text-primary",
          bgColor: "bg-primary/10",
          animate: true,
        }
      case "processing":
        return {
          icon: Loader2,
          label: "Processing with AI...",
          color: "text-primary",
          bgColor: "bg-primary/10",
          animate: true,
        }
      case "verified":
        return {
          icon: CheckCircle,
          label: "Verified",
          color: "text-success",
          bgColor: "bg-success/10",
        }
      case "needs-review":
        return {
          icon: AlertCircle,
          label: "Needs Review",
          color: "text-warning",
          bgColor: "bg-warning/10",
        }
      default:
        return null
    }
  }

  const statusConfig = getStatusConfig()

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Upload Section */}
      <Card className="border-border/50 shadow-sm">
        <div className="p-6 border-b border-border/50">
          <h2 className="text-2xl font-bold text-foreground">Upload Invoice</h2>
          <p className="text-sm text-muted-foreground mt-1">Upload an invoice for AI-powered verification</p>
        </div>

        <div className="p-6 space-y-6">
          {/* File Upload Area */}
          {!file ? (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              className="relative border-2 border-dashed border-border rounded-xl p-12 text-center hover:border-primary/50 transition-colors cursor-pointer group"
            >
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={handleFileChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <div className="space-y-4">
                <div className="flex justify-center">
                  <div className="rounded-full bg-primary/10 p-4 group-hover:bg-primary/20 transition-colors">
                    <Upload className="h-8 w-8 text-primary" />
                  </div>
                </div>
                <div>
                  <p className="text-base font-medium text-foreground">Drop your invoice here or click to browse</p>
                  <p className="text-sm text-muted-foreground mt-1">Supports PDF, PNG, JPG (Max 10MB)</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* File Preview */}
              <div className="relative border border-border rounded-xl p-4 bg-muted/30">
                <Button variant="ghost" size="icon" onClick={clearInvoice} className="absolute top-2 right-2 h-8 w-8">
                  <X className="h-4 w-4" />
                </Button>

                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                    <FileText className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                    <p className="text-xs text-muted-foreground mt-1">{(file.size / 1024).toFixed(2)} KB</p>
                  </div>
                </div>

                {previewUrl && file.type.startsWith("image/") && (
                  <div className="mt-4 rounded-lg overflow-hidden border border-border">
                    <img src={previewUrl || "/placeholder.svg"} alt="Invoice preview" className="w-full h-auto" />
                  </div>
                )}
              </div>

              {/* Status Badge */}
              {statusConfig && (
                <div className={cn("flex items-center gap-3 p-4 rounded-xl", statusConfig.bgColor)}>
                  <statusConfig.icon
                    className={cn("h-5 w-5", statusConfig.color, statusConfig.animate && "animate-spin")}
                  />
                  <span className={cn("text-sm font-medium", statusConfig.color)}>{statusConfig.label}</span>
                  {status === "processing" && <Progress value={66} className="flex-1 ml-auto max-w-[120px]" />}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3">
                {status === "idle" && (
                  <Button onClick={processInvoice} className="flex-1 gap-2">
                    <Loader2 className="h-4 w-4" />
                    Process Invoice
                  </Button>
                )}
                {(status === "verified" || status === "needs-review") && (
                  <>
                    <Button onClick={saveInvoice} className="flex-1 gap-2">
                      <CheckCircle className="h-4 w-4" />
                      Save Invoice
                    </Button>
                    <Button variant="outline" onClick={clearInvoice}>
                      Clear
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Extracted Data Section */}
      <Card className="border-border/50 shadow-sm">
        <div className="p-6 border-b border-border/50">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-foreground">Extracted Data</h2>
              <p className="text-sm text-muted-foreground mt-1">AI-extracted invoice information</p>
            </div>
            {invoiceData.confidence > 0 && (
              <Badge
                variant="outline"
                className={cn(
                  invoiceData.confidence >= 80
                    ? "bg-success/10 text-success border-success/20"
                    : "bg-warning/10 text-warning border-warning/20",
                )}
              >
                {invoiceData.confidence}% Confidence
              </Badge>
            )}
          </div>
        </div>

        <div className="p-6">
          {status === "idle" || status === "uploading" || status === "processing" ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="rounded-full bg-muted/50 p-6 mb-4">
                <Eye className="h-12 w-12 text-muted-foreground" />
              </div>
              <p className="text-base font-medium text-foreground">No data yet</p>
              <p className="text-sm text-muted-foreground mt-1">Upload and process an invoice to see extracted data</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Vendor */}
              <div className="space-y-2">
                <Label htmlFor="vendor" className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  Vendor Name
                </Label>
                <Input
                  id="vendor"
                  value={invoiceData.vendor}
                  onChange={(e) => setInvoiceData({ ...invoiceData, vendor: e.target.value })}
                  placeholder="Enter vendor name"
                />
              </div>

              {/* Invoice Number */}
              <div className="space-y-2">
                <Label htmlFor="invoiceNumber" className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  Invoice Number
                </Label>
                <Input
                  id="invoiceNumber"
                  value={invoiceData.invoiceNumber}
                  onChange={(e) => setInvoiceData({ ...invoiceData, invoiceNumber: e.target.value })}
                  placeholder="Enter invoice number"
                />
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                {/* Date */}
                <div className="space-y-2">
                  <Label htmlFor="date" className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    Date
                  </Label>
                  <Input
                    id="date"
                    type="date"
                    value={invoiceData.date}
                    onChange={(e) => setInvoiceData({ ...invoiceData, date: e.target.value })}
                  />
                </div>

                {/* Amount */}
                <div className="space-y-2">
                  <Label htmlFor="amount" className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    Amount
                  </Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    value={invoiceData.amount}
                    onChange={(e) => setInvoiceData({ ...invoiceData, amount: e.target.value })}
                    placeholder="0.00"
                  />
                </div>
              </div>

              {/* Category */}
              <div className="space-y-2">
                <Label htmlFor="category" className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-muted-foreground" />
                  USALI Category
                </Label>
                <Select
                  value={invoiceData.category}
                  onValueChange={(value) => setInvoiceData({ ...invoiceData, category: value })}
                >
                  <SelectTrigger id="category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {usaliCategories.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={invoiceData.description}
                  onChange={(e) => setInvoiceData({ ...invoiceData, description: e.target.value })}
                  placeholder="Enter invoice description"
                  rows={3}
                />
              </div>

              <Separator />

              {/* Confidence Meter */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">AI Confidence Score</Label>
                  <span className="text-sm font-mono font-semibold text-foreground">{invoiceData.confidence}%</span>
                </div>
                <Progress value={invoiceData.confidence} className="h-3" />
                <p className="text-xs text-muted-foreground">
                  {invoiceData.confidence >= 80
                    ? "High confidence - data appears accurate"
                    : "Low confidence - please review carefully"}
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
