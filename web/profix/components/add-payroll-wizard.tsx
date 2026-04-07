"use client"

import * as React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Upload, FileSpreadsheet, CheckCircle2, Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface AddPayrollWizardProps {
  children: React.ReactNode
}

export function AddPayrollWizard({ children }: AddPayrollWizardProps) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(1)
  const [isUploading, setIsUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [period, setPeriod] = useState("")
  const [entity, setEntity] = useState("")
  const { toast } = useToast()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedFile(file)
    }
  }

  const handleUpload = async () => {
    if (!selectedFile || !period || !entity) {
      toast({
        title: "Missing information",
        description: "Please fill in all required fields and select a file.",
        variant: "destructive",
      })
      return
    }

    setIsUploading(true)
    
    // Simulate upload
    await new Promise((resolve) => setTimeout(resolve, 2000))
    
    setIsUploading(false)
    setStep(3)
    
    toast({
      title: "Payroll uploaded",
      description: `Successfully uploaded payroll for ${period}.`,
    })

    // Reset and close after success
    setTimeout(() => {
      setOpen(false)
      setStep(1)
      setSelectedFile(null)
      setPeriod("")
      setEntity("")
    }, 1500)
  }

  const handleClose = () => {
    setOpen(false)
    setStep(1)
    setSelectedFile(null)
    setPeriod("")
    setEntity("")
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {step === 1 && "Upload Payroll from Excel"}
            {step === 2 && "Configure Payroll"}
            {step === 3 && "Upload Complete"}
          </DialogTitle>
          <DialogDescription>
            {step === 1 && "Select an Excel file containing your payroll data."}
            {step === 2 && "Configure the payroll period and entity."}
            {step === 3 && "Your payroll has been successfully uploaded."}
          </DialogDescription>
        </DialogHeader>

        {step === 1 && (
          <div className="space-y-4 py-4">
            <div
              className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary/50 transition-colors cursor-pointer"
              onClick={() => document.getElementById("file-upload")?.click()}
            >
              {selectedFile ? (
                <div className="flex flex-col items-center gap-2">
                  <FileSpreadsheet className="h-12 w-12 text-green-600" />
                  <p className="font-medium text-foreground">{selectedFile.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="h-12 w-12 text-muted-foreground" />
                  <p className="font-medium text-foreground">Click to upload or drag and drop</p>
                  <p className="text-sm text-muted-foreground">Excel files (.xlsx, .xls)</p>
                </div>
              )}
              <input
                id="file-upload"
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
            <div className="text-center">
              <Button variant="link" size="sm" className="text-muted-foreground">
                Download template
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="period">Payroll Period</Label>
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger id="period">
                  <SelectValue placeholder="Select period" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="January 2026">January 2026</SelectItem>
                  <SelectItem value="February 2026">February 2026</SelectItem>
                  <SelectItem value="March 2026">March 2026</SelectItem>
                  <SelectItem value="December 2025">December 2025</SelectItem>
                  <SelectItem value="November 2025">November 2025</SelectItem>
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
            {selectedFile && (
              <div className="p-3 bg-muted/50 rounded-lg flex items-center gap-3">
                <FileSpreadsheet className="h-5 w-5 text-muted-foreground" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">{selectedFile.name}</p>
                  <p className="text-xs text-muted-foreground">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="py-8 text-center">
            <div className="mx-auto h-16 w-16 rounded-full bg-green-100 flex items-center justify-center mb-4">
              <CheckCircle2 className="h-8 w-8 text-green-600" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Upload Successful</h3>
            <p className="text-sm text-muted-foreground">
              Your payroll for {period} has been uploaded and is ready for review.
            </p>
          </div>
        )}

        <DialogFooter>
          {step === 1 && (
            <>
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button onClick={() => setStep(2)} disabled={!selectedFile}>
                Next
              </Button>
            </>
          )}
          {step === 2 && (
            <>
              <Button variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button onClick={handleUpload} disabled={isUploading || !period || !entity}>
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  "Upload"
                )}
              </Button>
            </>
          )}
          {step === 3 && (
            <Button onClick={handleClose}>Done</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
