"use client"

import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from "react"
import { useRouter, usePathname } from "next/navigation"

interface ContractFilters {
  searchQuery: string
  supplierFilter: string
  departmentFilter: string
}

interface ContractFiltersContextType {
  filters: ContractFilters
  setFilters: (filters: ContractFilters) => void
}

const ContractFiltersContext = createContext<ContractFiltersContextType | undefined>(undefined)

function ContractFiltersProviderInner({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParamsRef = useRef<string>("")
  
  const readFiltersFromURL = useCallback((): ContractFilters => {
    if (typeof window === "undefined") {
      return {
        searchQuery: "",
        supplierFilter: "all",
        departmentFilter: "all",
      }
    }
    
    try {
      const searchParams = new URLSearchParams(window.location.search)
      return {
        searchQuery: searchParams.get("search") || "",
        supplierFilter: searchParams.get("supplier") || "all",
        departmentFilter: searchParams.get("department") || "all",
      }
    } catch {
      return {
        searchQuery: "",
        supplierFilter: "all",
        departmentFilter: "all",
      }
    }
  }, [])
  
  const [filters, setFiltersState] = useState<ContractFilters>(() => {
    const initialFilters = readFiltersFromURL()
    if (typeof window !== "undefined") {
      searchParamsRef.current = window.location.search
    }
    return initialFilters
  })

  useEffect(() => {
    if (typeof window === "undefined") return
    
    const checkAndUpdateFilters = () => {
      const currentSearch = window.location.search
      if (searchParamsRef.current !== currentSearch) {
        searchParamsRef.current = currentSearch
        setFiltersState(readFiltersFromURL())
      }
    }
    
    checkAndUpdateFilters()
    const timeoutId = setTimeout(checkAndUpdateFilters, 100)
    return () => clearTimeout(timeoutId)
  }, [pathname, readFiltersFromURL])
  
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

  const setFilters = useCallback((newFilters: ContractFilters) => {
    setFiltersState(newFilters)
    
    const params = new URLSearchParams()
    if (newFilters.searchQuery) {
      params.set("search", newFilters.searchQuery)
    }
    if (newFilters.supplierFilter !== "all") {
      params.set("supplier", newFilters.supplierFilter)
    }
    if (newFilters.departmentFilter !== "all") {
      params.set("department", newFilters.departmentFilter)
    }
    
    const queryString = params.toString()
    const newUrl = queryString ? `${pathname}?${queryString}` : pathname
    const newSearch = queryString ? `?${queryString}` : ""
    
    searchParamsRef.current = newSearch
    router.replace(newUrl, { scroll: false })
  }, [router, pathname])

  return (
    <ContractFiltersContext.Provider value={{ filters, setFilters }}>
      {children}
    </ContractFiltersContext.Provider>
  )
}

export function ContractFiltersProvider({ children }: { children: ReactNode }) {
  return <ContractFiltersProviderInner>{children}</ContractFiltersProviderInner>
}

export function useContractFilters() {
  const context = useContext(ContractFiltersContext)
  if (context === undefined) {
    throw new Error("useContractFilters must be used within ContractFiltersProvider")
  }
  return context
}

