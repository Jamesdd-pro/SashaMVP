"use client"

import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from "react"
import { useRouter, usePathname } from "next/navigation"

interface PurchaseOrderFilters {
  searchQuery: string
  departmentFilter: string
  supplierFilter: string
  categoryFilter: string
  statusFilter: string
}

interface PurchaseOrderFiltersContextType {
  filters: PurchaseOrderFilters
  setFilters: (filters: PurchaseOrderFilters) => void
}

const PurchaseOrderFiltersContext = createContext<PurchaseOrderFiltersContextType | undefined>(undefined)

function PurchaseOrderFiltersProviderInner({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParamsRef = useRef<string>("")
  
  // Helper function to read filters from URL
  const readFiltersFromURL = useCallback((): PurchaseOrderFilters => {
    if (typeof window === "undefined") {
      return {
        searchQuery: "",
        departmentFilter: "all",
        supplierFilter: "all",
        categoryFilter: "all",
        statusFilter: "all",
      }
    }
    
    try {
      const searchParams = new URLSearchParams(window.location.search)
      return {
        searchQuery: searchParams.get("search") || "",
        departmentFilter: searchParams.get("department") || "all",
        supplierFilter: searchParams.get("supplier") || "all",
        categoryFilter: searchParams.get("category") || "all",
        statusFilter: searchParams.get("status") || "all",
      }
    } catch {
      return {
        searchQuery: "",
        departmentFilter: "all",
        supplierFilter: "all",
        categoryFilter: "all",
        statusFilter: "all",
      }
    }
  }, [])
  
  // Initialize with default values using lazy initialization
  const [filters, setFiltersState] = useState<PurchaseOrderFilters>(() => {
    const initialFilters = readFiltersFromURL()
    if (typeof window !== "undefined") {
      searchParamsRef.current = window.location.search
    }
    return initialFilters
  })

  // Update filters when URL search parameters change
  useEffect(() => {
    if (typeof window === "undefined") return
    
    const checkAndUpdateFilters = () => {
      const currentSearch = window.location.search
      // Only update if search params actually changed
      if (searchParamsRef.current !== currentSearch) {
        searchParamsRef.current = currentSearch
        setFiltersState(readFiltersFromURL())
      }
    }
    
    // Check immediately
    checkAndUpdateFilters()
    
    // Also check after a short delay to catch router.replace updates
    const timeoutId = setTimeout(checkAndUpdateFilters, 100)
    
    return () => clearTimeout(timeoutId)
  }, [pathname, readFiltersFromURL])
  
  // Listen for popstate events (browser back/forward)
  useEffect(() => {
    if (typeof window === "undefined") return
    
    const handlePopState = () => {
      const currentSearch = window.location.search
      searchParamsRef.current = currentSearch
      setFiltersState(readFiltersFromURL())
    }
    
    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
  }, [readFiltersFromURL])

  // Function to update filters and URL
  const setFilters = useCallback((newFilters: PurchaseOrderFilters) => {
    setFiltersState(newFilters)
    
    // Update URL with new parameters
    const params = new URLSearchParams()
    if (newFilters.searchQuery) {
      params.set("search", newFilters.searchQuery)
    }
    if (newFilters.departmentFilter !== "all") {
      params.set("department", newFilters.departmentFilter)
    }
    if (newFilters.supplierFilter !== "all") {
      params.set("supplier", newFilters.supplierFilter)
    }
    if (newFilters.categoryFilter !== "all") {
      params.set("category", newFilters.categoryFilter)
    }
    if (newFilters.statusFilter !== "all") {
      params.set("status", newFilters.statusFilter)
    }
    
    const queryString = params.toString()
    const newUrl = queryString ? `${pathname}?${queryString}` : pathname
    const newSearch = queryString ? `?${queryString}` : ""
    
    // Update ref immediately to prevent unnecessary re-renders
    searchParamsRef.current = newSearch
    router.replace(newUrl, { scroll: false })
  }, [router, pathname])

  return (
    <PurchaseOrderFiltersContext.Provider value={{ filters, setFilters }}>
      {children}
    </PurchaseOrderFiltersContext.Provider>
  )
}

export function PurchaseOrderFiltersProvider({ children }: { children: ReactNode }) {
  return <PurchaseOrderFiltersProviderInner>{children}</PurchaseOrderFiltersProviderInner>
}

export function usePurchaseOrderFilters() {
  const context = useContext(PurchaseOrderFiltersContext)
  if (context === undefined) {
    throw new Error("usePurchaseOrderFilters must be used within PurchaseOrderFiltersProvider")
  }
  return context
}

