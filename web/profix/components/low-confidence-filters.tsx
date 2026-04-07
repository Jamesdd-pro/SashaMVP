"use client"

import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search } from "lucide-react"
import { useState } from "react"

export function LowConfidenceFilters() {
  const [searchTerm, setSearchTerm] = useState("")
  const [confidenceFilter, setConfidenceFilter] = useState("all")

  return (
    <Card className="p-6">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="search">Search Supplier</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="search"
              placeholder="Search by supplier name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="confidence">Confidence Level</Label>
          <Select value={confidenceFilter} onValueChange={setConfidenceFilter}>
            <SelectTrigger id="confidence">
              <SelectValue placeholder="Filter by confidence" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All (Below 80%)</SelectItem>
              <SelectItem value="critical">Critical (Below 50%)</SelectItem>
              <SelectItem value="low">Low (50-65%)</SelectItem>
              <SelectItem value="medium">Medium (65-80%)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </Card>
  )
}
