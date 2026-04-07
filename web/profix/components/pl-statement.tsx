"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { TrendingUp, TrendingDown } from "lucide-react"

const plData = [
  {
    category: "Revenue",
    items: [
      { name: "Rooms Revenue", actual: 1250000, budget: 1200000, variance: 4.17 },
      { name: "Food & Beverage", actual: 485000, budget: 500000, variance: -3.0 },
      { name: "Other Operating Departments", actual: 125000, budget: 120000, variance: 4.17 },
    ],
    total: { actual: 1860000, budget: 1820000, variance: 2.2 },
  },
  {
    category: "Departmental Expenses",
    items: [
      { name: "Rooms Expense", actual: 312500, budget: 300000, variance: 4.17 },
      { name: "Food & Beverage Expense", actual: 242500, budget: 250000, variance: -3.0 },
      { name: "Other Department Expense", actual: 62500, budget: 60000, variance: 4.17 },
    ],
    total: { actual: 617500, budget: 610000, variance: 1.23 },
  },
  {
    category: "Undistributed Operating Expenses",
    items: [
      { name: "Administrative & General", actual: 186000, budget: 182000, variance: 2.2 },
      { name: "Sales & Marketing", actual: 111600, budget: 109200, variance: 2.2 },
      { name: "Property Operations & Maintenance", actual: 93000, budget: 91000, variance: 2.2 },
      { name: "Utilities", actual: 74400, budget: 72800, variance: 2.2 },
    ],
    total: { actual: 465000, budget: 455000, variance: 2.2 },
  },
  {
    category: "Gross Operating Profit",
    total: { actual: 777500, budget: 755000, variance: 2.98 },
  },
  {
    category: "Fixed Charges",
    items: [
      { name: "Property Taxes", actual: 93000, budget: 91000, variance: 2.2 },
      { name: "Insurance", actual: 37200, budget: 36400, variance: 2.2 },
      { name: "Other Fixed Charges", actual: 18600, budget: 18200, variance: 2.2 },
    ],
    total: { actual: 148800, budget: 145600, variance: 2.2 },
  },
]

export function PLStatement() {
  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-6 md:grid-cols-4">
        <Card className="p-6 border-border/50 bg-card/50 backdrop-blur">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Total Revenue</p>
            <p className="text-3xl font-bold font-mono">$1,860,000</p>
            <div className="flex items-center gap-2">
              <Badge variant="default" className="bg-green-500/10 text-green-600 hover:bg-green-500/20">
                <TrendingUp className="h-3 w-3 mr-1" />
                +2.2%
              </Badge>
              <span className="text-xs text-muted-foreground">vs Budget</span>
            </div>
          </div>
        </Card>

        <Card className="p-6 border-border/50 bg-card/50 backdrop-blur">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Total Expenses</p>
            <p className="text-3xl font-bold font-mono">$1,231,300</p>
            <div className="flex items-center gap-2">
              <Badge variant="default" className="bg-yellow-500/10 text-yellow-600 hover:bg-yellow-500/20">
                <TrendingUp className="h-3 w-3 mr-1" />
                +1.8%
              </Badge>
              <span className="text-xs text-muted-foreground">vs Budget</span>
            </div>
          </div>
        </Card>

        <Card className="p-6 border-border/50 bg-card/50 backdrop-blur">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">GOP</p>
            <p className="text-3xl font-bold font-mono">$777,500</p>
            <div className="flex items-center gap-2">
              <Badge variant="default" className="bg-green-500/10 text-green-600 hover:bg-green-500/20">
                <TrendingUp className="h-3 w-3 mr-1" />
                +2.98%
              </Badge>
              <span className="text-xs text-muted-foreground">vs Budget</span>
            </div>
          </div>
        </Card>

        <Card className="p-6 border-border/50 bg-card/50 backdrop-blur">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Net Profit</p>
            <p className="text-3xl font-bold font-mono">$628,700</p>
            <div className="flex items-center gap-2">
              <Badge variant="default" className="bg-green-500/10 text-green-600 hover:bg-green-500/20">
                <TrendingUp className="h-3 w-3 mr-1" />
                +3.2%
              </Badge>
              <span className="text-xs text-muted-foreground">vs Budget</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Detailed P&L Statement */}
      <Card className="border-border/50 bg-card/50 backdrop-blur">
        <div className="p-6">
          <h2 className="text-xl font-semibold mb-6">USALI Profit & Loss Statement</h2>

          <div className="space-y-6">
            {plData.map((section, idx) => (
              <div key={idx} className="space-y-3">
                <h3 className="font-semibold text-lg text-foreground">{section.category}</h3>

                {section.items && (
                  <div className="space-y-2 ml-4">
                    {section.items.map((item, itemIdx) => (
                      <div key={itemIdx} className="grid grid-cols-4 gap-4 py-2 border-b border-border/30">
                        <div className="text-sm text-muted-foreground">{item.name}</div>
                        <div className="text-sm font-mono text-right">€{item.actual.toLocaleString()}</div>
                        <div className="text-sm font-mono text-right text-muted-foreground">
                          €{item.budget.toLocaleString()}
                        </div>
                        <div className="text-sm font-mono text-right flex items-center justify-end gap-2">
                          {item.variance > 0 ? (
                            <span className="text-green-600">+{item.variance.toFixed(2)}%</span>
                          ) : (
                            <span className="text-red-600">{item.variance.toFixed(2)}%</span>
                          )}
                          {item.variance > 0 ? (
                            <TrendingUp className="h-3 w-3 text-green-600" />
                          ) : (
                            <TrendingDown className="h-3 w-3 text-red-600" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-4 gap-4 py-3 bg-muted/30 px-4 rounded-lg font-semibold">
                  <div className="text-sm">
                    {section.category === "Gross Operating Profit" || section.category === "Fixed Charges"
                      ? section.category
                      : `Total ${section.category}`}
                  </div>
                  <div className="text-sm font-mono text-right">€{section.total.actual.toLocaleString()}</div>
                  <div className="text-sm font-mono text-right">€{section.total.budget.toLocaleString()}</div>
                  <div className="text-sm font-mono text-right flex items-center justify-end gap-2">
                    {section.total.variance > 0 ? (
                      <span className="text-green-600">+{section.total.variance.toFixed(2)}%</span>
                    ) : (
                      <span className="text-red-600">{section.total.variance.toFixed(2)}%</span>
                    )}
                    {section.total.variance > 0 ? (
                      <TrendingUp className="h-3 w-3 text-green-600" />
                    ) : (
                      <TrendingDown className="h-3 w-3 text-red-600" />
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Net Profit */}
            <div className="grid grid-cols-4 gap-4 py-4 bg-primary/10 px-4 rounded-lg font-bold text-lg border-2 border-primary/20">
              <div>Net Profit</div>
              <div className="font-mono text-right">$628,700</div>
              <div className="font-mono text-right text-muted-foreground">$609,400</div>
              <div className="font-mono text-right flex items-center justify-end gap-2">
                <span className="text-green-600">+3.2%</span>
                <TrendingUp className="h-4 w-4 text-green-600" />
              </div>
            </div>
          </div>

          {/* Column Headers */}
          <div className="grid grid-cols-4 gap-4 py-3 border-b-2 border-border mt-8 mb-4 text-xs font-semibold text-muted-foreground uppercase">
            <div>Line Item</div>
            <div className="text-right">Actual</div>
            <div className="text-right">Budget</div>
            <div className="text-right">Variance</div>
          </div>
        </div>
      </Card>
    </div>
  )
}
