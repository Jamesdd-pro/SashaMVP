"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { AlertCircle, CheckCircle } from "lucide-react"

export function InvoiceReviewData() {
  const [formData, setFormData] = useState({
    vendor: "Ecolab Cleaning Supplies",
    invoiceNumber: "ECO-2024-5678",
    amount: "1820.50",
    vat: "182.05",
    currency: "EUR",
    date: "2024-01-14",
    dueDate: "2024-02-14",
    category: "housekeeping",
    subcategory: "cleaning-supplies",
    glCode: "6200-150",
  })

  const [confidence, setConfidence] = useState({
    vendor: 0.98,
    invoiceNumber: 0.95,
    amount: 0.99,
    vat: 0.92,
    date: 0.97,
    dueDate: 0.92,
    category: 0.72,
    subcategory: 0.68,
    glCode: 0.65,
  })

  const needsAttention = (field: keyof typeof confidence) => confidence[field] < 0.8

  const getBorderClass = (field: keyof typeof confidence) => {
    if (confidence[field] >= 0.9) return "border-success/50 focus-within:border-success"
    if (confidence[field] >= 0.8) return "border-border"
    return "border-warning focus-within:border-warning"
  }

  return (
    <Card className="p-6">
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-foreground">Extracted Fields</h2>
        <p className="text-sm text-muted-foreground mt-1">Review and edit extracted invoice information</p>
      </div>

      <div className="space-y-6">
        {/* Basic Information */}
        <div className="space-y-4">
          <h3 className="text-sm font-medium text-foreground">Basic Information</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="vendor" className="flex items-center gap-2">
                Vendor Name
                {needsAttention("vendor") && <AlertCircle className="h-3 w-3 text-warning" />}
              </Label>
              <div className={`relative border rounded-md ${getBorderClass("vendor")}`}>
                <Input
                  id="vendor"
                  value={formData.vendor}
                  onChange={(e) => setFormData({ ...formData, vendor: e.target.value })}
                  className="border-0 focus-visible:ring-0"
                />
                <Badge
                  variant={confidence.vendor >= 0.9 ? "default" : confidence.vendor >= 0.8 ? "secondary" : "outline"}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 text-xs ${
                    confidence.vendor < 0.8 ? "bg-warning/10 text-warning border-warning/20" : ""
                  }`}
                >
                  {confidence.vendor >= 0.9 && <CheckCircle className="h-3 w-3 mr-1" />}
                  {Math.round(confidence.vendor * 100)}%
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="invoiceNumber" className="flex items-center gap-2">
                Invoice Number
                {needsAttention("invoiceNumber") && <AlertCircle className="h-3 w-3 text-warning" />}
              </Label>
              <div className={`relative border rounded-md ${getBorderClass("invoiceNumber")}`}>
                <Input
                  id="invoiceNumber"
                  value={formData.invoiceNumber}
                  onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                  className="border-0 focus-visible:ring-0"
                />
                <Badge
                  variant={
                    confidence.invoiceNumber >= 0.9
                      ? "default"
                      : confidence.invoiceNumber >= 0.8
                        ? "secondary"
                        : "outline"
                  }
                  className={`absolute right-2 top-1/2 -translate-y-1/2 text-xs ${
                    confidence.invoiceNumber < 0.8 ? "bg-warning/10 text-warning border-warning/20" : ""
                  }`}
                >
                  {confidence.invoiceNumber >= 0.9 && <CheckCircle className="h-3 w-3 mr-1" />}
                  {Math.round(confidence.invoiceNumber * 100)}%
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="date" className="flex items-center gap-2">
                Invoice Date
                {needsAttention("date") && <AlertCircle className="h-3 w-3 text-warning" />}
              </Label>
              <div className={`relative border rounded-md ${getBorderClass("date")}`}>
                <Input
                  id="date"
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="border-0 focus-visible:ring-0"
                />
                <Badge
                  variant={confidence.date >= 0.9 ? "default" : confidence.date >= 0.8 ? "secondary" : "outline"}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 text-xs ${
                    confidence.date < 0.8 ? "bg-warning/10 text-warning border-warning/20" : ""
                  }`}
                >
                  {confidence.date >= 0.9 && <CheckCircle className="h-3 w-3 mr-1" />}
                  {Math.round(confidence.date * 100)}%
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dueDate" className="flex items-center gap-2">
                Due Date
                {needsAttention("dueDate") && <AlertCircle className="h-3 w-3 text-warning" />}
              </Label>
              <div className={`relative border rounded-md ${getBorderClass("dueDate")}`}>
                <Input
                  id="dueDate"
                  type="date"
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                  className="border-0 focus-visible:ring-0"
                />
                <Badge
                  variant={confidence.dueDate >= 0.9 ? "default" : confidence.dueDate >= 0.8 ? "secondary" : "outline"}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 text-xs ${
                    confidence.dueDate < 0.8 ? "bg-warning/10 text-warning border-warning/20" : ""
                  }`}
                >
                  {confidence.dueDate >= 0.9 && <CheckCircle className="h-3 w-3 mr-1" />}
                  {Math.round(confidence.dueDate * 100)}%
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* Financial Information */}
        <div className="space-y-4 pt-4 border-t border-border">
          <h3 className="text-sm font-medium text-foreground">Financial Information</h3>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="amount" className="flex items-center gap-2">
                Total Amount
                {needsAttention("amount") && <AlertCircle className="h-3 w-3 text-warning" />}
              </Label>
              <div className={`relative border rounded-md ${getBorderClass("amount")}`}>
                <Input
                  id="amount"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="border-0 focus-visible:ring-0"
                />
                <Badge
                  variant={confidence.amount >= 0.9 ? "default" : confidence.amount >= 0.8 ? "secondary" : "outline"}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 text-xs ${
                    confidence.amount < 0.8 ? "bg-warning/10 text-warning border-warning/20" : ""
                  }`}
                >
                  {confidence.amount >= 0.9 && <CheckCircle className="h-3 w-3 mr-1" />}
                  {Math.round(confidence.amount * 100)}%
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="vat" className="flex items-center gap-2">
                VAT Amount
                {needsAttention("vat") && <AlertCircle className="h-3 w-3 text-warning" />}
              </Label>
              <div className={`relative border rounded-md ${getBorderClass("vat")}`}>
                <Input
                  id="vat"
                  value={formData.vat}
                  onChange={(e) => setFormData({ ...formData, vat: e.target.value })}
                  className="border-0 focus-visible:ring-0"
                />
                <Badge
                  variant={confidence.vat >= 0.9 ? "default" : confidence.vat >= 0.8 ? "secondary" : "outline"}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 text-xs ${
                    confidence.vat < 0.8 ? "bg-warning/10 text-warning border-warning/20" : ""
                  }`}
                >
                  {confidence.vat >= 0.9 && <CheckCircle className="h-3 w-3 mr-1" />}
                  {Math.round(confidence.vat * 100)}%
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="currency">Currency</Label>
              <Select
                value={formData.currency}
                onValueChange={(value) => setFormData({ ...formData, currency: value })}
              >
                <SelectTrigger id="currency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EUR">USD</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem>
                  <SelectItem value="GBP">GBP</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* USALI Classification */}
        <div className="space-y-4 pt-4 border-t border-border">
          <h3 className="text-sm font-medium text-foreground">USALI Classification</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="category" className="flex items-center gap-2">
                Category
                {needsAttention("category") && <AlertCircle className="h-3 w-3 text-warning" />}
              </Label>
              <div className={`relative border rounded-md ${getBorderClass("category")}`}>
                <Select
                  value={formData.category}
                  onValueChange={(value) => setFormData({ ...formData, category: value })}
                >
                  <SelectTrigger id="category" className="border-0 focus-visible:ring-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rooms">Rooms</SelectItem>
                    <SelectItem value="food-beverage">Food & Beverage</SelectItem>
                    <SelectItem value="housekeeping">Housekeeping</SelectItem>
                    <SelectItem value="utilities">Utilities</SelectItem>
                    <SelectItem value="maintenance">Property Maintenance</SelectItem>
                    <SelectItem value="admin">Administrative</SelectItem>
                    <SelectItem value="marketing">Marketing</SelectItem>
                  </SelectContent>
                </Select>
                <Badge
                  variant={
                    confidence.category >= 0.9 ? "default" : confidence.category >= 0.8 ? "secondary" : "outline"
                  }
                  className={`absolute right-10 top-1/2 -translate-y-1/2 text-xs ${
                    confidence.category < 0.8 ? "bg-warning/10 text-warning border-warning/20" : ""
                  }`}
                >
                  {confidence.category >= 0.9 && <CheckCircle className="h-3 w-3 mr-1" />}
                  {Math.round(confidence.category * 100)}%
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="subcategory" className="flex items-center gap-2">
                Subcategory
                {needsAttention("subcategory") && <AlertCircle className="h-3 w-3 text-warning" />}
              </Label>
              <div className={`relative border rounded-md ${getBorderClass("subcategory")}`}>
                <Select
                  value={formData.subcategory}
                  onValueChange={(value) => setFormData({ ...formData, subcategory: value })}
                >
                  <SelectTrigger id="subcategory" className="border-0 focus-visible:ring-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cleaning-supplies">Cleaning Supplies</SelectItem>
                    <SelectItem value="laundry">Laundry</SelectItem>
                    <SelectItem value="guest-supplies">Guest Supplies</SelectItem>
                  </SelectContent>
                </Select>
                <Badge
                  variant={
                    confidence.subcategory >= 0.9 ? "default" : confidence.subcategory >= 0.8 ? "secondary" : "outline"
                  }
                  className={`absolute right-10 top-1/2 -translate-y-1/2 text-xs ${
                    confidence.subcategory < 0.8 ? "bg-warning/10 text-warning border-warning/20" : ""
                  }`}
                >
                  {confidence.subcategory >= 0.9 && <CheckCircle className="h-3 w-3 mr-1" />}
                  {Math.round(confidence.subcategory * 100)}%
                </Badge>
              </div>
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="glCode" className="flex items-center gap-2">
                GL Code
                {needsAttention("glCode") && <AlertCircle className="h-3 w-3 text-warning" />}
              </Label>
              <div className={`relative border rounded-md ${getBorderClass("glCode")}`}>
                <Input
                  id="glCode"
                  value={formData.glCode}
                  onChange={(e) => setFormData({ ...formData, glCode: e.target.value })}
                  className="border-0 focus-visible:ring-0"
                />
                <Badge
                  variant={confidence.glCode >= 0.9 ? "default" : confidence.glCode >= 0.8 ? "secondary" : "outline"}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 text-xs ${
                    confidence.glCode < 0.8 ? "bg-warning/10 text-warning border-warning/20" : ""
                  }`}
                >
                  {confidence.glCode >= 0.9 && <CheckCircle className="h-3 w-3 mr-1" />}
                  {Math.round(confidence.glCode * 100)}%
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}
