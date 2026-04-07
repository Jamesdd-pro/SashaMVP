"use client"

import { use } from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { DashboardHeader } from "@/components/dashboard-header"
import { ContractDetailHeader } from "@/components/contract-detail-header"
import { ContractDetails } from "@/components/contract-details"
import { ContractContactInformation } from "@/components/contract-contact-information"
import { ContractDocuments } from "@/components/contract-documents"
import { ContractBillingTimeline } from "@/components/contract-billing-timeline"
import { ContractActivityLog } from "@/components/contract-activity-log"
import { ContractLinkedInvoices } from "@/components/contract-linked-invoices"
import { getContract } from "@/lib/api"
import { Loader2 } from "lucide-react"

export default function ContractDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [isChecking, setIsChecking] = useState(true)

  useEffect(() => {
    async function checkContract() {
      try {
        setIsChecking(true)
        await getContract(Number(id))
        setIsChecking(false)
      } catch (err: any) {
        router.push("/contracts?error=" + encodeURIComponent(err?.message || "Failed to load contract"))
      }
    }

    if (id) {
      checkContract()
    }
  }, [id, router])

  if (isChecking) {
    return (
      <div className="min-h-screen bg-muted/30">
        <DashboardHeader />
        <main className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <DashboardHeader />

      <main className="container mx-auto px-4 py-8 space-y-6">
        <ContractDetailHeader contractId={id} />

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left Column - Main Content */}
          <div className="lg:col-span-2 space-y-6">
            <ContractDetails contractId={id} />
            <ContractContactInformation contractId={id} />
            <ContractBillingTimeline contractId={id} />
          </div>

              {/* Right Column - Sidebar */}
              <div className="space-y-6">
                <ContractDocuments contractId={id} />
                <ContractLinkedInvoices contractId={id} />
                <ContractActivityLog contractId={id} />
              </div>
        </div>
      </main>
    </div>
  )
}

