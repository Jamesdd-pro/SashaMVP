import { PurchaseOrderListHeader } from "@/components/purchase-order-list-header"
import { PurchaseOrderFilters } from "@/components/purchase-order-filters"
import { PurchaseOrderTable } from "@/components/purchase-order-table"
import { DashboardHeader } from "@/components/dashboard-header"
import { PurchaseOrderFiltersProvider } from "@/contexts/purchase-order-filters-context"

export default function PurchaseOrdersPage() {
  return (
    <PurchaseOrderFiltersProvider>
      <div className="min-h-screen bg-muted/30 overflow-x-hidden">
        <DashboardHeader />

        <main className="container mx-auto px-4 py-8 space-y-6 max-w-full">
          <PurchaseOrderListHeader />
          <PurchaseOrderFilters />
          <PurchaseOrderTable />
        </main>
      </div>
    </PurchaseOrderFiltersProvider>
  )
}
