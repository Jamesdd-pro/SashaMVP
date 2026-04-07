"use client"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { CheckCircle, DollarSign } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"

export function InvoiceReviewActions() {
  const router = useRouter()
  const [isVerifying, setIsVerifying] = useState(false)
  const [isMarkingPaid, setIsMarkingPaid] = useState(false)

  const handleVerify = async () => {
    setIsVerifying(true)
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1000))
    // Update invoice status to "verified"
    router.push("/invoices")
  }

  const handleMarkPaid = async () => {
    setIsMarkingPaid(true)
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1000))
    // Update invoice status to "paid"
    router.push("/invoices")
  }

  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4">Review Actions</h2>
      <div className="space-y-3">
        <Button className="w-full" size="lg" onClick={handleVerify} disabled={isVerifying}>
          <CheckCircle className="h-5 w-5 mr-2" />
          {isVerifying ? "Verifying..." : "Verify Invoice"}
        </Button>
        <Button
          variant="outline"
          className="w-full bg-transparent"
          size="lg"
          onClick={handleMarkPaid}
          disabled={isMarkingPaid}
        >
          <DollarSign className="h-5 w-5 mr-2" />
          {isMarkingPaid ? "Processing..." : "Mark as Paid"}
        </Button>
        <p className="text-xs text-muted-foreground text-center pt-2">
          Verifying will mark this invoice as reviewed and move it to the verified queue. Marking as paid will update
          the payment status.
        </p>
      </div>
    </Card>
  )
}
