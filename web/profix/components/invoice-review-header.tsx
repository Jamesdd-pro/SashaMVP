"use client"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, AlertTriangle } from "lucide-react"
import { useRouter } from "next/navigation"

interface InvoiceReviewHeaderProps {
  invoiceId: string
}

export function InvoiceReviewHeader({ invoiceId }: InvoiceReviewHeaderProps) {
  const router = useRouter()

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground">Review Invoice</h1>
            <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">
              <AlertTriangle className="h-3 w-3 mr-1" />
              Needs Verification
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">Invoice ID: {invoiceId}</p>
        </div>
      </div>
    </div>
  )
}
