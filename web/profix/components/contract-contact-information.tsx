"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Loader2, MapPin } from "lucide-react"
import { getContract, type ContractResponse } from "@/lib/api"

interface ContractContactInformationProps {
  contractId: string
}

export function ContractContactInformation({ contractId }: ContractContactInformationProps) {
  const [contract, setContract] = useState<ContractResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadContract() {
      try {
        setLoading(true)
        const data = await getContract(Number(contractId))
        setContract(data)
      } catch (err) {
        console.error("Error loading contract:", err)
      } finally {
        setLoading(false)
      }
    }

    if (contractId) {
      loadContract()
    }
  }, [contractId])

  if (loading) {
    return (
      <Card className="p-6 gap-0">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (!contract) {
    return (
      <Card className="p-6 gap-0">
        <p className="text-destructive">Contract not found</p>
      </Card>
    )
  }

  return (
    <Card className="p-6 gap-0">
      <h2 className="text-lg font-semibold text-foreground mb-4 pb-2.5 border-b">Contact Information</h2>
      <div className="grid gap-6 md:grid-cols-2 mt-[10px]">
        {/* Contact Person */}
        <div>
          <p className="text-xs text-muted-foreground mb-2">Contact Person</p>
          {contract.contact_name ? (
            <>
              <p className="text-base font-semibold text-foreground mb-1">
                {contract.contact_name}
              </p>
              {contract.contact_email && (
                <p className="text-sm text-muted-foreground">{contract.contact_email}</p>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">N/A</p>
          )}
        </div>

        {/* Vendor Address */}
        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">Vendor Address</p>
          </div>
          {contract.vendor_address ? (
            <p className="text-base font-semibold text-foreground">
              {contract.vendor_address}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">N/A</p>
          )}
        </div>
      </div>
    </Card>
  )
}

