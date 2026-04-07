"use client"

import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, Filter, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { useInvoiceFilters } from "@/contexts/invoice-filters-context"

export function InvoiceFilters() {
  const { filters, setFilters } = useInvoiceFilters()
  const { searchQuery, statusFilter, categoryFilter, monthFilter } = filters

  const hasActiveFilters = statusFilter !== "all" || categoryFilter !== "all" || monthFilter !== "all" || searchQuery

  const clearFilters = () => {
    setFilters({
      searchQuery: "",
      statusFilter: "all",
      categoryFilter: "all",
      monthFilter: "all",
    })
  }

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by invoice number, vendor, or keyword..."
              value={searchQuery}
              onChange={(e) => setFilters({ ...filters, searchQuery: e.target.value })}
              className="pl-9"
            />
          </div>
          <Button variant="outline" size="icon">
            <Filter className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <Select value={statusFilter} onValueChange={(value) => setFilters({ ...filters, statusFilter: value })}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="verified">Reviewed</SelectItem>
              <SelectItem value="pending">Pending Review</SelectItem>
              <SelectItem value="processing">Processing</SelectItem>
              <SelectItem value="needs-review">Needs Attention</SelectItem>
            </SelectContent>
          </Select>

          <Select value={categoryFilter} onValueChange={(value) => setFilters({ ...filters, categoryFilter: value })}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              <SelectItem value="food-beverage">Food & Beverage</SelectItem>
              <SelectItem value="housekeeping">Housekeeping</SelectItem>
              <SelectItem value="utilities">Utilities</SelectItem>
              <SelectItem value="maintenance">Property Maintenance</SelectItem>
              <SelectItem value="rooms">Rooms</SelectItem>
              <SelectItem value="admin">Administrative</SelectItem>
              <SelectItem value="marketing">Marketing</SelectItem>
            </SelectContent>
          </Select>

          <Select value={monthFilter} onValueChange={(value) => setFilters({ ...filters, monthFilter: value })}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Month" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Months</SelectItem>
              <SelectItem value="2024-01">January 2024</SelectItem>
              <SelectItem value="2023-12">December 2023</SelectItem>
              <SelectItem value="2023-11">November 2023</SelectItem>
              <SelectItem value="2023-10">October 2023</SelectItem>
              <SelectItem value="2023-09">September 2023</SelectItem>
              <SelectItem value="2023-08">August 2023</SelectItem>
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
            {statusFilter !== "all" && (
              <Badge variant="secondary">
                Status: {statusFilter}
                <button onClick={() => setFilters({ ...filters, statusFilter: "all" })} className="ml-2">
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
            {monthFilter !== "all" && (
              <Badge variant="secondary">
                Month: {monthFilter}
                <button onClick={() => setFilters({ ...filters, monthFilter: "all" })} className="ml-2">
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
