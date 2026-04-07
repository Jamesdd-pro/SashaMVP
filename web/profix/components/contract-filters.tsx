"use client"

import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { useContractFilters } from "@/contexts/contract-filters-context"
import { useEffect, useState } from "react"
import { getContracts, type ContractResponse } from "@/lib/api"

export function ContractFilters() {
  const { filters, setFilters } = useContractFilters()
  const { searchQuery, supplierFilter, departmentFilter } = filters
  const [suppliers, setSuppliers] = useState<string[]>([])
  const [departments, setDepartments] = useState<string[]>([])

  useEffect(() => {
    const loadFilters = async () => {
      try {
        const selectedTenantId = localStorage.getItem("selectedTenantId")
        if (!selectedTenantId) return

        const contracts = await getContracts(Number(selectedTenantId))
        const uniqueSuppliers = Array.from(new Set(contracts.map((c) => c.vendor).filter((v): v is string => Boolean(v))))
        const uniqueDepartments = Array.from(new Set(contracts.map((c) => c.department).filter((d): d is string => Boolean(d))))
        
        setSuppliers(uniqueSuppliers.sort())
        setDepartments(uniqueDepartments.sort())
      } catch (error) {
        console.error("Error loading filter options:", error)
      }
    }

    loadFilters()
  }, [])

  const hasActiveFilters = supplierFilter !== "all" || departmentFilter !== "all" || searchQuery

  const clearFilters = () => {
    setFilters({
      searchQuery: "",
      supplierFilter: "all",
      departmentFilter: "all",
    })
  }

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search contracts by supplier or contract number..."
              value={searchQuery}
              onChange={(e) => setFilters({ ...filters, searchQuery: e.target.value })}
              className="pl-9"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <Select 
            value={supplierFilter} 
            onValueChange={(value) => setFilters({ ...filters, supplierFilter: value })}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Supplier" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Suppliers</SelectItem>
              {suppliers.map((supplier) => (
                <SelectItem key={supplier} value={supplier}>
                  {supplier}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select 
            value={departmentFilter} 
            onValueChange={(value) => setFilters({ ...filters, departmentFilter: value })}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {departments.map((dept) => (
                <SelectItem key={dept} value={dept}>
                  {dept}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-4 w-4 mr-2" />
              Clear Filters
            </Button>
          )}
        </div>

        {hasActiveFilters && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-muted-foreground">Active filters:</span>
            {searchQuery && (
              <Badge variant="secondary">
                Search: {searchQuery}
                <button onClick={() => setFilters({ ...filters, searchQuery: "" })} className="ml-2">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {supplierFilter !== "all" && (
              <Badge variant="secondary">
                Supplier: {supplierFilter}
                <button onClick={() => setFilters({ ...filters, supplierFilter: "all" })} className="ml-2">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {departmentFilter !== "all" && (
              <Badge variant="secondary">
                Department: {departmentFilter}
                <button onClick={() => setFilters({ ...filters, departmentFilter: "all" })} className="ml-2">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}

