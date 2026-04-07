"use client"

import { Button } from "@/components/ui/button"
import { Upload } from "lucide-react"
import { useEffect, useState } from "react"
import { getContracts, type ContractResponse } from "@/lib/api"
import { UploadContractDialog } from "@/components/upload-contract-dialog"

export function ContractListHeader() {
  const [activeCount, setActiveCount] = useState<number | null>(null)
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)

  const loadActiveCount = async () => {
    try {
      const selectedTenantId = localStorage.getItem("selectedTenantId")
      if (!selectedTenantId) return

      const contracts = await getContracts(Number(selectedTenantId))
      const activeContracts = contracts.filter(
        (c) => c.status === "ACTIVE" || c.status === "EXPIRING_SOON" || c.status === "APPROVED"
      )
      setActiveCount(activeContracts.length)
    } catch (error) {
      console.error("Error loading contract count:", error)
    }
  }

  useEffect(() => {
    loadActiveCount()

    // Listen for contract updates
    const handleContractsUpdated = () => {
      loadActiveCount()
    }
    window.addEventListener("contractsUpdated", handleContractsUpdated)
    return () => window.removeEventListener("contractsUpdated", handleContractsUpdated)
  }, [])

  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-foreground mb-2">Contracts</h1>
          <p className="text-muted-foreground">
            {activeCount !== null ? `${activeCount} active contracts` : "Loading..."}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={() => setUploadDialogOpen(true)} className="bg-primary hover:bg-primary/90 text-primary-foreground">
            <Upload className="h-4 w-4 mr-2" />
            Upload Contract
          </Button>
        </div>
      </div>
      <UploadContractDialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen} />
    </>
  )
}

