"use client"

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react"
import { useSearchParams, useRouter, usePathname } from "next/navigation"

interface InvoiceFilters {
  searchQuery: string
  statusFilter: string
  categoryFilter: string
  monthFilter: string
}

interface InvoiceFiltersContextType {
  filters: InvoiceFilters
  setFilters: (filters: InvoiceFilters) => void
}

const InvoiceFiltersContext = createContext<InvoiceFiltersContextType | undefined>(undefined)

function InvoiceFiltersProviderInner({ children }: { children: ReactNode }) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  
  // Читаем параметры из URL при инициализации
  const getInitialFilters = (): InvoiceFilters => {
    return {
      searchQuery: searchParams.get("search") || "",
      statusFilter: searchParams.get("status") || "all",
      categoryFilter: searchParams.get("category") || "all",
      monthFilter: searchParams.get("month") || "all",
    }
  }

  const [filters, setFiltersState] = useState<InvoiceFilters>(getInitialFilters)

  // Обновляем фильтры при изменении URL параметров
  useEffect(() => {
    const newFilters = getInitialFilters()
    setFiltersState(newFilters)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  // Функция для обновления фильтров и URL
  const setFilters = useCallback((newFilters: InvoiceFilters) => {
    setFiltersState(newFilters)
    
    // Обновляем URL с новыми параметрами
    const params = new URLSearchParams()
    if (newFilters.searchQuery) {
      params.set("search", newFilters.searchQuery)
    }
    if (newFilters.statusFilter !== "all") {
      params.set("status", newFilters.statusFilter)
    }
    if (newFilters.categoryFilter !== "all") {
      params.set("category", newFilters.categoryFilter)
    }
    if (newFilters.monthFilter !== "all") {
      params.set("month", newFilters.monthFilter)
    }
    
    const queryString = params.toString()
    const newUrl = queryString ? `${pathname}?${queryString}` : pathname
    router.replace(newUrl, { scroll: false })
  }, [router, pathname])

  return (
    <InvoiceFiltersContext.Provider value={{ filters, setFilters }}>
      {children}
    </InvoiceFiltersContext.Provider>
  )
}

export function InvoiceFiltersProvider({ children }: { children: ReactNode }) {
  return <InvoiceFiltersProviderInner>{children}</InvoiceFiltersProviderInner>
}

export function useInvoiceFilters() {
  const context = useContext(InvoiceFiltersContext)
  if (context === undefined) {
    throw new Error("useInvoiceFilters must be used within InvoiceFiltersProvider")
  }
  return context
}

