"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Loader2, Building2 } from "lucide-react"
import { getLinkedInvoices, type LinkedInvoiceResponse } from "@/lib/api"

interface PurchaseOrderVendorInformationProps {
  purchaseOrderId?: string | null
}

export function PurchaseOrderVendorInformation({ purchaseOrderId }: PurchaseOrderVendorInformationProps) {
  const [linkedInvoices, setLinkedInvoices] = useState<LinkedInvoiceResponse[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadLinkedInvoices() {
      try {
        setLoading(true)
        if (purchaseOrderId) {
          // Only load linked invoices - no fallback to all invoices
          const data = await getLinkedInvoices(Number(purchaseOrderId))
          console.log("[VendorInformation] Loaded linked invoices:", data)
          setLinkedInvoices(data)
        } else {
          // Create mode: No purchase order yet, so no linked invoices
          setLinkedInvoices([])
        }
      } catch (err) {
        console.error("Error loading linked invoices:", err)
        setLinkedInvoices([])
      } finally {
        setLoading(false)
      }
    }

    loadLinkedInvoices()

    // Listen for updates when invoices are linked/unlinked
    const handleInvoicesUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ purchaseOrderId: number }>
      if (purchaseOrderId && customEvent.detail?.purchaseOrderId === Number(purchaseOrderId)) {
        console.log("[VendorInformation] Received invoice update event, reloading...")
        loadLinkedInvoices()
      }
    }

    window.addEventListener("purchaseOrderInvoicesUpdated", handleInvoicesUpdated as EventListener)

    return () => {
      window.removeEventListener("purchaseOrderInvoicesUpdated", handleInvoicesUpdated as EventListener)
    }
  }, [purchaseOrderId])

  if (loading) {
    return (
      <Card className="p-6 gap-0">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  // Extract unique vendor names ONLY from linked invoices
  const vendorSet = new Set<string>()
  
  linkedInvoices.forEach((invoice) => {
    console.log("[VendorInformation] Processing linked invoice:", invoice.id, "supplier_name:", invoice.supplier_name, "full invoice:", invoice)
    if (invoice.supplier_name && invoice.supplier_name.trim()) {
      vendorSet.add(invoice.supplier_name.trim())
    } else {
      console.warn("[VendorInformation] Invoice", invoice.id, "has no supplier_name or it's empty/null")
    }
  })
  
  const vendors = Array.from(vendorSet).sort()
  console.log("[VendorInformation] Extracted vendors:", vendors, "from", linkedInvoices.length, "linked invoice(s)")

  return (
    <Card className="p-6 gap-0">
      <h2 className="text-lg font-semibold text-foreground mb-4 pb-2.5 border-b">Vendor Information</h2>
      <div className="mt-[10px]">
        {vendors.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Building2 className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No vendors</p>
          </div>
        ) : (
          <div className="space-y-0">
            {vendors.map((vendor, index) => (
              <div key={index}>
                <div className="flex items-center gap-2 py-3">
                  <span className="text-sm font-medium text-muted-foreground min-w-[24px]">
                    {index + 1}.
                  </span>
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm font-medium text-foreground">{vendor}</p>
                </div>
                {index < vendors.length - 1 && (
                  <div className="border-b border-border mt-0"></div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}



