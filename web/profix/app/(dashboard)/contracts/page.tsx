import { ContractListHeader } from "@/components/contract-list-header"
import { ContractFilters } from "@/components/contract-filters"
import { ContractCards } from "@/components/contract-cards"
import { DashboardHeader } from "@/components/dashboard-header"
import { ContractFiltersProvider } from "@/contexts/contract-filters-context"

export default function ContractsPage() {
  return (
    <ContractFiltersProvider>
      <div className="min-h-screen bg-muted/30 overflow-x-hidden">
        <DashboardHeader />

        <main className="container mx-auto px-4 py-8 space-y-6 max-w-full">
          <ContractListHeader />
          <ContractFilters />
          <ContractCards />
        </main>
      </div>
    </ContractFiltersProvider>
  )
}

