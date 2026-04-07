"use client"

import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { usePurchaseOrderFilters } from "@/contexts/purchase-order-filters-context"

export function PurchaseOrderFilters() {
  const { filters, setFilters } = usePurchaseOrderFilters()
  const { searchQuery, departmentFilter, supplierFilter, categoryFilter, statusFilter } = filters

  const hasActiveFilters = 
    departmentFilter !== "all" || 
    categoryFilter !== "all" || 
    statusFilter !== "all" || 
    searchQuery

  const clearFilters = () => {
    setFilters({
      searchQuery: "",
      departmentFilter: "all",
      supplierFilter: "all",
      categoryFilter: "all",
      statusFilter: "all",
    })
  }

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search POs, requester..."
              value={searchQuery}
              onChange={(e) => setFilters({ ...filters, searchQuery: e.target.value })}
              className="pl-9"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <Select 
            value={departmentFilter} 
            onValueChange={(value) => setFilters({ ...filters, departmentFilter: value })}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              <SelectItem value="operations">Operations</SelectItem>
              <SelectItem value="it">IT</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="facilities">Facilities</SelectItem>
              <SelectItem value="marketing">Marketing</SelectItem>
              <SelectItem value="hr">HR</SelectItem>
            </SelectContent>
          </Select>

          <Select 
            value={categoryFilter} 
            onValueChange={(value) => setFilters({ ...filters, categoryFilter: value })}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              <SelectItem value="office-supplies">Office Supplies</SelectItem>
              <SelectItem value="hardware">Hardware</SelectItem>
              <SelectItem value="stationery">Stationery</SelectItem>
              <SelectItem value="utilities">Utilities</SelectItem>
              <SelectItem value="transportation">Transportation</SelectItem>
              <SelectItem value="services">Services</SelectItem>
              <SelectItem value="catering">Catering</SelectItem>
              <SelectItem value="software">Software</SelectItem>
            </SelectContent>
          </Select>

          <Select 
            value={statusFilter} 
            onValueChange={(value) => setFilters({ ...filters, statusFilter: value })}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="pending">Pending Approval</SelectItem>
              <SelectItem value="in-review">Draft</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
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
            {departmentFilter !== "all" && (
              <Badge variant="secondary">
                Department: {departmentFilter}
                <button onClick={() => setFilters({ ...filters, departmentFilter: "all" })} className="ml-2">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {categoryFilter !== "all" && (
              <Badge variant="secondary">
                Category: {categoryFilter}
                <button onClick={() => setFilters({ ...filters, categoryFilter: "all" })} className="ml-2">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {statusFilter !== "all" && (
              <Badge variant="secondary">
                Status: {statusFilter}
                <button onClick={() => setFilters({ ...filters, statusFilter: "all" })} className="ml-2">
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

