"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Upload, FileText, CheckCircle2, ArrowRight, Sparkles, Building2, Loader2, X } from "lucide-react"
import Image from "next/image"
import { useAuth } from "@/lib/auth"
import { authenticatedFetch, buildApiUrl } from "@/lib/api"

export default function OnboardingPage() {
  const router = useRouter()
  const { handleCreateTenant } = useAuth()
  const [currentStep, setCurrentStep] = useState(1)
  const [tenantName, setTenantName] = useState("")
  const [tenantLoading, setTenantLoading] = useState(false)
  const [tenantError, setTenantError] = useState<string | null>(null)
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  
  const totalSteps = 2

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      setUploadedFiles((prev) => [...prev, ...files])
      setUploadError(null)
    }
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files)
      setUploadedFiles((prev) => [...prev, ...files])
      setUploadError(null)
      // Reset input so the same files can be selected again
      e.target.value = ""
    }
  }

  const handleRemoveFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleCreateTenantSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTenantLoading(true)
    setTenantError(null)
    
    const result = await handleCreateTenant({ name: tenantName })
    setTenantLoading(false)
    
    if (result.success) {
      setCurrentStep(2)
    } else {
      setTenantError(result.error || "Failed to create tenant")
    }
  }

  const handleContinue = async () => {
    if (uploadedFiles.length === 0) {
      router.push("/dashboard")
      return
    }

    setUploading(true)
    setUploadError(null)

    try {
      // Get tenant_id from localStorage
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (!selectedTenantId) {
        throw new Error("No tenant selected. Please create a tenant first.")
      }

      const formData = new FormData()
      // Add all files
      uploadedFiles.forEach((file) => {
        formData.append("files", file)
      })

      // Add tenant_id as query parameter
      const uploadUrl = new URL(buildApiUrl("/api/invoices/upload"), window.location.origin)
      uploadUrl.searchParams.append("tenant_id", selectedTenantId)

      // Use authenticatedFetch for automatic token refresh on expiration
      const response = await authenticatedFetch(uploadUrl.toString(), {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: "Failed to upload invoices" }))
        throw new Error(errorData.detail || "Failed to upload invoices")
      }

      const result = await response.json()
      console.log("Invoices uploaded:", result)

      // Dispatch event to update invoices table
      window.dispatchEvent(new CustomEvent("invoicesUpdated"))

      // Navigate to dashboard
      router.push("/dashboard")
    } catch (error) {
      console.error("Error uploading invoices:", error)
      setUploadError(error instanceof Error ? error.message : "Failed to upload invoices")
      setUploading(false)
    }
  }

  const handleSkip = () => {
    router.push("/dashboard")
  }

  const getProgressValue = () => {
    if (currentStep === 1) {
      return tenantName ? 50 : 0
    }
    return uploadedFiles.length > 0 ? 100 : 75
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="bg-primary rounded-lg p-2">
            <Image src="/profix-logo-white.svg" alt="Profix" width={100} height={30} className="h-8 w-auto" />
          </div>
          <Button variant="ghost" onClick={handleSkip}>
            Skip for now
          </Button>
        </div>
      </div>

      {/* Progress */}
      <div className="container mx-auto px-6 py-6">
        <div className="max-w-2xl mx-auto space-y-2">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Getting Started</span>
            <span>Step {currentStep} of {totalSteps}</span>
          </div>
          <Progress value={getProgressValue()} className="h-2" />
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-6 pb-12">
        <div className="max-w-2xl mx-auto space-y-8">
          {/* Step 1: Create Tenant */}
          {currentStep === 1 && (
            <>
              {/* Welcome Message */}
              <div className="text-center space-y-4">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-2">
                  <Building2 className="h-8 w-8 text-primary" />
                </div>
                <h1 className="text-4xl font-bold text-foreground">Welcome to Profix!</h1>
                <p className="text-lg text-muted-foreground max-w-xl mx-auto">
                  Let's start by creating your organization. This will help us organize your data and invoices.
                </p>
              </div>

              {/* Create Tenant Form */}
              <Card className="p-8">
                <form onSubmit={handleCreateTenantSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="tenant-name">Organization Name</Label>
                    <Input
                      id="tenant-name"
                      type="text"
                      placeholder="Enter your organization name"
                      value={tenantName}
                      onChange={(e) => setTenantName(e.target.value)}
                      required
                      disabled={tenantLoading}
                      className="text-lg"
                    />
                    <p className="text-sm text-muted-foreground">
                      This name will be used to identify your organization in the system.
                    </p>
                  </div>

                  {tenantError && (
                    <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                      <p className="text-sm text-destructive">{tenantError}</p>
                    </div>
                  )}

                  <div className="flex gap-4 justify-end pt-4">
                    <Button variant="outline" size="lg" onClick={handleSkip} disabled={tenantLoading}>
                      Skip for now
                    </Button>
                    <Button type="submit" size="lg" disabled={!tenantName || tenantLoading} className="min-w-[200px]">
                      {tenantLoading ? "Creating..." : "Continue"}
                      <ArrowRight className="ml-2 h-5 w-5" />
                    </Button>
                  </div>
                </form>
              </Card>
            </>
          )}

          {/* Step 2: Upload Files */}
          {currentStep === 2 && (
            <>
              {/* Welcome Message */}
              <div className="text-center space-y-4">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-2">
                  <Sparkles className="h-8 w-8 text-primary" />
                </div>
                <h1 className="text-4xl font-bold text-foreground">Upload Your Invoices</h1>
                <p className="text-lg text-muted-foreground max-w-xl mx-auto">
                  Our AI will automatically verify, categorize, and analyze them for you.
                </p>
              </div>

          {/* Upload Area */}
          {uploadedFiles.length === 0 ? (
            <Card className="p-8">
              <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
                  isDragging
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <label className="flex flex-col items-center justify-center cursor-pointer">
                  <div className="flex flex-col items-center justify-center">
                    <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mb-4">
                      <Upload className="h-10 w-10 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Upload Your Invoices</h3>
                    <p className="text-muted-foreground mb-1">Drag and drop your invoice files here, or click to browse</p>
                    <p className="text-sm text-muted-foreground">
                      Supports PDF, PNG, JPG, and XLSX files up to 10MB each
                    </p>
                  </div>
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,.png,.jpg,.jpeg,.xlsx"
                    onChange={handleFileInput}
                    multiple
                  />
                </label>
              </div>
            </Card>
          ) : (
            <Card className="p-8">
              <div className="space-y-4">
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {uploadedFiles.map((file, index) => (
                    <div key={index} className="flex items-center gap-3 p-4 rounded-lg border border-border bg-muted/30">
                      <FileText className="h-8 w-8 text-muted-foreground flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => handleRemoveFile(index)}
                        disabled={uploading}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                {/* Area for adding additional files */}
                <div
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragEnter={handleDragEnter}
                  onDragLeave={handleDragLeave}
                  className={`border-2 border-dashed rounded-lg p-4 transition-colors ${
                    isDragging
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-muted/50"
                  }`}
                >
                  <label className="flex flex-col items-center justify-center cursor-pointer">
                    <div className="flex flex-col items-center justify-center">
                      <Upload className="h-6 w-6 text-muted-foreground mb-2" />
                      <p className="text-xs text-foreground text-center">
                        <span className="font-semibold">Drag more files</span> or <span className="font-semibold">click to select</span>
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">PDF, PNG, JPG, XLSX up to 10MB</p>
                    </div>
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.png,.jpg,.jpeg,.xlsx"
                      onChange={handleFileInput}
                      multiple
                    />
                  </label>
                </div>
              </div>
            </Card>
          )}

          {uploadError && (
            <Card className="p-4 border-destructive/20 bg-destructive/10">
              <p className="text-sm text-destructive">{uploadError}</p>
            </Card>
          )}

              {/* Benefits */}
              <div className="grid md:grid-cols-3 gap-4">
                <Card className="p-4 border bg-card">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <CheckCircle2 className="h-5 w-5 text-primary" />
                    </div>
                    <h4 className="font-medium">Auto-Verification</h4>
                    <p className="text-sm text-muted-foreground">AI verifies invoices against POs and budgets</p>
                  </div>
                </Card>
                <Card className="p-4 border bg-card">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <CheckCircle2 className="h-5 w-5 text-primary" />
                    </div>
                    <h4 className="font-medium">USALI Categorization</h4>
                    <p className="text-sm text-muted-foreground">Automatic categorization following standards</p>
                  </div>
                </Card>
                <Card className="p-4 border bg-card">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <CheckCircle2 className="h-5 w-5 text-primary" />
                    </div>
                    <h4 className="font-medium">Instant Insights</h4>
                    <p className="text-sm text-muted-foreground">Get financial forecasts and analytics</p>
                  </div>
                </Card>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-4 justify-center pt-4">
                <Button variant="outline" size="lg" onClick={handleSkip} disabled={uploading}>
                  Skip for now
                </Button>
                <Button 
                  size="lg" 
                  onClick={handleContinue} 
                  disabled={uploading || uploadedFiles.length === 0} 
                  className="min-w-[200px]"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      Continue to Dashboard
                      <ArrowRight className="ml-2 h-5 w-5" />
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
