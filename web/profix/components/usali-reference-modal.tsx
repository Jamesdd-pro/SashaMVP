"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"

interface UsaliReferenceModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function UsaliReferenceModal({ open, onOpenChange }: UsaliReferenceModalProps) {
  const [searchQuery, setSearchQuery] = useState("")

  const usaliCategories = [
    {
      code: "6200",
      name: "Housekeeping",
      subcategories: [
        { code: "6200-100", name: "Salaries and Wages", description: "Housekeeping staff compensation" },
        { code: "6200-150", name: "Cleaning Supplies", description: "Detergents, chemicals, cleaning materials" },
        { code: "6200-200", name: "Guest Supplies", description: "Toiletries, linens, towels" },
        { code: "6200-250", name: "Laundry", description: "Laundry services and supplies" },
      ],
    },
    {
      code: "6300",
      name: "Property Operations & Maintenance",
      subcategories: [
        { code: "6300-100", name: "Salaries and Wages", description: "Maintenance staff compensation" },
        { code: "6300-150", name: "Building Supplies", description: "Paint, hardware, construction materials" },
        { code: "6300-200", name: "Equipment Maintenance", description: "HVAC, elevators, equipment repairs" },
        { code: "6300-250", name: "Grounds Maintenance", description: "Landscaping, outdoor maintenance" },
      ],
    },
    {
      code: "6400",
      name: "Utilities",
      subcategories: [
        { code: "6400-100", name: "Electricity", description: "Electric power consumption" },
        { code: "6400-150", name: "Gas", description: "Natural gas and propane" },
        { code: "6400-200", name: "Water and Sewer", description: "Water usage and sewage" },
        { code: "6400-250", name: "Telecommunications", description: "Phone, internet, cable services" },
      ],
    },
    {
      code: "6500",
      name: "Administrative & General",
      subcategories: [
        { code: "6500-100", name: "Salaries and Wages", description: "Administrative staff compensation" },
        { code: "6500-150", name: "Office Supplies", description: "Paper, pens, office materials" },
        { code: "6500-200", name: "Professional Fees", description: "Legal, accounting, consulting" },
        { code: "6500-250", name: "Insurance", description: "Property and liability insurance" },
      ],
    },
    {
      code: "6600",
      name: "Sales & Marketing",
      subcategories: [
        { code: "6600-100", name: "Salaries and Wages", description: "Sales and marketing staff" },
        { code: "6600-150", name: "Advertising", description: "Print, digital, outdoor advertising" },
        { code: "6600-200", name: "Marketing Materials", description: "Brochures, promotional items" },
        { code: "6600-250", name: "Website & Digital", description: "Website hosting, SEO, social media" },
      ],
    },
    {
      code: "5100",
      name: "Rooms",
      subcategories: [
        { code: "5100-100", name: "Salaries and Wages", description: "Front desk and reservations staff" },
        { code: "5100-150", name: "Guest Amenities", description: "Welcome gifts, in-room amenities" },
        { code: "5100-200", name: "Reservations", description: "Booking system fees, commissions" },
        { code: "5100-250", name: "Uniforms", description: "Staff uniforms and accessories" },
      ],
    },
    {
      code: "5200",
      name: "Food & Beverage",
      subcategories: [
        { code: "5200-100", name: "Salaries and Wages", description: "Kitchen and service staff" },
        { code: "5200-150", name: "Food Purchases", description: "Raw ingredients and prepared foods" },
        { code: "5200-200", name: "Beverage Purchases", description: "Alcoholic and non-alcoholic beverages" },
        { code: "5200-250", name: "Kitchen Supplies", description: "Cookware, utensils, disposables" },
      ],
    },
  ]

  const filteredCategories = usaliCategories
    .map((category) => ({
      ...category,
      subcategories: category.subcategories.filter(
        (sub) =>
          searchQuery === "" ||
          sub.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          sub.code.includes(searchQuery) ||
          sub.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          category.name.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    }))
    .filter((category) => category.subcategories.length > 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>USALI Category Reference</DialogTitle>
          <DialogDescription>
            Search and browse the Uniform System of Accounts for the Lodging Industry categories
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search categories, codes, or descriptions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        <ScrollArea className="h-[500px] pr-4">
          <div className="space-y-6">
            {filteredCategories.map((category) => (
              <div key={category.code} className="space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono">
                    {category.code}
                  </Badge>
                  <h3 className="font-semibold text-foreground">{category.name}</h3>
                </div>
                <div className="space-y-2 pl-4 border-l-2 border-border">
                  {category.subcategories.map((sub) => (
                    <div key={sub.code} className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="font-mono text-xs">
                          {sub.code}
                        </Badge>
                        <p className="text-sm font-medium text-foreground">{sub.name}</p>
                      </div>
                      <p className="text-sm text-muted-foreground pl-20">{sub.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {filteredCategories.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">No categories found matching "{searchQuery}"</div>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
