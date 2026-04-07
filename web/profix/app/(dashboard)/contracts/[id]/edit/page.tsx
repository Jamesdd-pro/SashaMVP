"use client"

import { use } from "react"
import { EditContractForm } from "@/components/edit-contract-form"
import { DashboardHeader } from "@/components/dashboard-header"

export default function EditContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const contractId = parseInt(id, 10)

  if (isNaN(contractId)) {
    return (
      <div className="min-h-screen bg-muted/30">
        <DashboardHeader />
        <main className="container mx-auto px-4 py-8">
          <p className="text-destructive">Invalid contract ID</p>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <DashboardHeader />

      <main className="container mx-auto px-4 py-8 space-y-6">
        <EditContractForm contractId={contractId} />
      </main>
    </div>
  )
}

