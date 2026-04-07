"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"

export function PurchaseOrderListHeader() {
  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-foreground mb-2">Purchase Orders</h1>
          <p className="text-muted-foreground">
            Manage and track all purchase order requests and approvals
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button asChild>
            <Link href="/purchase-orders/new">
              <Plus className="h-4 w-4 mr-2" />
              New Purchase Order
            </Link>
          </Button>
        </div>
      </div>
    </>
  )
}

