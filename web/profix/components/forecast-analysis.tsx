"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TrendingUp } from "lucide-react"
import { cn } from "@/lib/utils"

function getVarianceBgColor(variance: number, isRevenue: boolean) {
  const threshold = 5

  if (isRevenue) {
    if (variance > threshold) return "bg-green-50"
    if (variance < -threshold) return "bg-red-50"
    return "bg-amber-50"
  } else {
    if (variance < -threshold) return "bg-green-50"
    if (variance > threshold) return "bg-red-50"
    return "bg-amber-50"
  }
}

function getVarianceTextColor(variance: number, isRevenue: boolean) {
  const threshold = 5

  if (isRevenue) {
    if (variance > threshold) return "text-green-700"
    if (variance < -threshold) return "text-red-700"
    return "text-amber-700"
  } else {
    if (variance < -threshold) return "text-green-700"
    if (variance > threshold) return "text-red-700"
    return "text-amber-700"
  }
}

const forecastData = {
  threeMonth: {
    months: ["Dec 2024", "Jan 2025", "Feb 2025"],
    revenue: [
      {
        name: "Rooms Revenue",
        monthly: [1250000, 1200000, 1300000],
        budget: [1200000, 1180000, 1250000],
        total: 3750000,
        budgetTotal: 3630000,
        growth: 8.5,
      },
      {
        name: "Food & Beverage",
        monthly: [485000, 470000, 500000],
        budget: [480000, 475000, 490000],
        total: 1455000,
        budgetTotal: 1445000,
        growth: 5.2,
      },
      {
        name: "Other Operating Departments",
        monthly: [125000, 120000, 130000],
        budget: [120000, 118000, 125000],
        total: 375000,
        budgetTotal: 363000,
        growth: 6.8,
      },
    ],
    revenueTotal: {
      monthly: [1860000, 1790000, 1930000],
      budget: [1800000, 1773000, 1865000],
      total: 5580000,
      budgetTotal: 5438000,
    },
    departmentalExpenses: [
      {
        name: "Rooms Expense",
        monthly: [312500, 300000, 325000],
        budget: [300000, 295000, 312500],
        total: 937500,
        budgetTotal: 907500,
        growth: 7.2,
      },
      {
        name: "Food & Beverage Expense",
        monthly: [242500, 235000, 250000],
        budget: [240000, 237500, 245000],
        total: 727500,
        budgetTotal: 722500,
        growth: 4.8,
      },
      {
        name: "Other Department Expense",
        monthly: [62500, 60000, 65000],
        budget: [60000, 59000, 62500],
        total: 187500,
        budgetTotal: 181500,
        growth: 6.2,
      },
    ],
    departmentalTotal: {
      monthly: [617500, 595000, 640000],
      budget: [600000, 591500, 620000],
      total: 1852500,
      budgetTotal: 1811500,
    },
    undistributedExpenses: [
      {
        name: "Administrative & General",
        monthly: [186000, 179000, 193000],
        budget: [180000, 177000, 186000],
        total: 558000,
        budgetTotal: 543000,
        growth: 5.5,
      },
      {
        name: "Sales & Marketing",
        monthly: [111600, 107400, 115800],
        budget: [108000, 106200, 111600],
        total: 334800,
        budgetTotal: 325800,
        growth: 6.2,
      },
      {
        name: "Property Operations & Maintenance",
        monthly: [93000, 89500, 96500],
        budget: [90000, 88500, 93000],
        total: 279000,
        budgetTotal: 271500,
        growth: 4.8,
      },
      {
        name: "Utilities",
        monthly: [74400, 71600, 77200],
        budget: [72000, 70800, 74400],
        total: 223200,
        budgetTotal: 217200,
        growth: 8.2,
      },
    ],
    undistributedTotal: {
      monthly: [465000, 447500, 482500],
      budget: [450000, 442500, 465000],
      total: 1395000,
      budgetTotal: 1357500,
    },
    gop: {
      monthly: [777500, 747500, 807500],
      budget: [750000, 739000, 780000],
      total: 2332500,
      budgetTotal: 2269000,
    },
    fixedCharges: [
      {
        name: "Property Taxes",
        monthly: [93000, 93000, 93000],
        budget: [93000, 93000, 93000],
        total: 279000,
        budgetTotal: 279000,
        growth: 2.0,
      },
      {
        name: "Insurance",
        monthly: [37200, 37200, 37200],
        budget: [37200, 37200, 37200],
        total: 111600,
        budgetTotal: 111600,
        growth: 3.5,
      },
      {
        name: "Other Fixed Charges",
        monthly: [18600, 18600, 18600],
        budget: [18600, 18600, 18600],
        total: 55800,
        budgetTotal: 55800,
        growth: 2.5,
      },
    ],
    fixedTotal: {
      monthly: [148800, 148800, 148800],
      budget: [148800, 148800, 148800],
      total: 446400,
      budgetTotal: 446400,
    },
    netProfit: {
      monthly: [628700, 598700, 658700],
      budget: [601200, 590200, 631200],
      total: 1886100,
      budgetTotal: 1822600,
    },
  },
  sixMonth: {
    months: ["Dec 2024", "Jan 2025", "Feb 2025", "Mar 2025", "Apr 2025", "May 2025"],
    revenue: [
      {
        name: "Rooms Revenue",
        monthly: [1250000, 1200000, 1300000, 1350000, 1250000, 1300000],
        budget: [1200000, 1180000, 1250000, 1280000, 1200000, 1250000],
        total: 7650000,
        budgetTotal: 7430000,
        growth: 9.2,
      },
      {
        name: "Food & Beverage",
        monthly: [485000, 470000, 500000, 515000, 485000, 515000],
        budget: [480000, 475000, 490000, 495000, 480000, 490000],
        total: 2970000,
        budgetTotal: 2905000,
        growth: 6.1,
      },
      {
        name: "Other Operating Departments",
        monthly: [125000, 120000, 130000, 135000, 125000, 130000],
        budget: [120000, 118000, 125000, 128000, 120000, 125000],
        total: 765000,
        budgetTotal: 743000,
        growth: 7.5,
      },
    ],
    revenueTotal: {
      monthly: [1860000, 1790000, 1930000, 2000000, 1860000, 1945000],
      budget: [1800000, 1773000, 1865000, 1900000, 1800000, 1865000],
      total: 11385000,
      budgetTotal: 11073000,
    },
    departmentalExpenses: [
      {
        name: "Rooms Expense",
        monthly: [312500, 300000, 325000, 337500, 312500, 325000],
        budget: [300000, 295000, 312500, 320000, 300000, 312500],
        total: 1912500,
        budgetTotal: 1837500,
        growth: 8.0,
      },
      {
        name: "Food & Beverage Expense",
        monthly: [242500, 235000, 250000, 257500, 242500, 257500],
        budget: [240000, 237500, 245000, 250000, 240000, 245000],
        total: 1485000,
        budgetTotal: 1437500,
        growth: 5.5,
      },
      {
        name: "Other Department Expense",
        monthly: [62500, 60000, 65000, 67500, 62500, 65000],
        budget: [60000, 59000, 62500, 64000, 60000, 62500],
        total: 382500,
        budgetTotal: 369000,
        growth: 6.8,
      },
    ],
    departmentalTotal: {
      monthly: [617500, 595000, 640000, 662500, 617500, 647500],
      budget: [600000, 591500, 620000, 640000, 600000, 620000],
      total: 3780000,
      budgetTotal: 3661500,
    },
    undistributedExpenses: [
      {
        name: "Administrative & General",
        monthly: [186000, 179000, 193000, 200000, 186000, 194500],
        budget: [180000, 177000, 186000, 190000, 180000, 186000],
        total: 1138500,
        budgetTotal: 1089000,
        growth: 6.2,
      },
      {
        name: "Sales & Marketing",
        monthly: [111600, 107400, 115800, 120000, 111600, 116700],
        budget: [108000, 106200, 111600, 114000, 108000, 111600],
        total: 683100,
        budgetTotal: 651600,
        growth: 6.8,
      },
      {
        name: "Property Operations & Maintenance",
        monthly: [93000, 89500, 96500, 100000, 93000, 97250],
        budget: [90000, 88500, 93000, 95000, 90000, 93000],
        total: 569250,
        budgetTotal: 547500,
        growth: 5.5,
      },
      {
        name: "Utilities",
        monthly: [74400, 71600, 77200, 80000, 74400, 77800],
        budget: [72000, 70800, 74400, 76000, 72000, 74400],
        total: 455400,
        budgetTotal: 436800,
        growth: 9.0,
      },
    ],
    undistributedTotal: {
      monthly: [465000, 447500, 482500, 500000, 465000, 486250],
      budget: [450000, 442500, 465000, 480000, 450000, 465000],
      total: 2846250,
      budgetTotal: 2772500,
    },
    gop: {
      monthly: [777500, 747500, 807500, 837500, 777500, 811250],
      budget: [750000, 739000, 780000, 800000, 750000, 780000],
      total: 4758750,
      budgetTotal: 4678000,
    },
    fixedCharges: [
      {
        name: "Property Taxes",
        monthly: [93000, 93000, 93000, 93000, 93000, 93000],
        budget: [93000, 93000, 93000, 93000, 93000, 93000],
        total: 569250,
        budgetTotal: 569250,
        growth: 2.0,
      },
      {
        name: "Insurance",
        monthly: [37200, 37200, 37200, 37200, 37200, 37200],
        budget: [37200, 37200, 37200, 37200, 37200, 37200],
        total: 227700,
        budgetTotal: 227700,
        growth: 3.5,
      },
      {
        name: "Other Fixed Charges",
        monthly: [18600, 18600, 18600, 18600, 18600, 18600],
        budget: [18600, 18600, 18600, 18600, 18600, 18600],
        total: 113850,
        budgetTotal: 113850,
        growth: 2.5,
      },
    ],
    fixedTotal: {
      monthly: [148800, 148800, 148800, 148800, 148800, 148800],
      budget: [148800, 148800, 148800, 148800, 148800, 148800],
      total: 910800,
      budgetTotal: 910800,
    },
    netProfit: {
      monthly: [628700, 598700, 658700, 688700, 628700, 662450],
      budget: [601200, 590200, 631200, 650200, 601200, 631200],
      total: 3847950,
      budgetTotal: 3752000,
    },
  },
  twelveMonth: {
    months: [
      "Dec 2024",
      "Jan 2025",
      "Feb 2025",
      "Mar 2025",
      "Apr 2025",
      "May 2025",
      "Jun 2025",
      "Jul 2025",
      "Aug 2025",
      "Sep 2025",
      "Oct 2025",
      "Nov 2025",
    ],
    revenue: [
      {
        name: "Rooms Revenue",
        monthly: [
          1250000, 1200000, 1300000, 1350000, 1250000, 1300000, 1400000, 1350000, 1300000, 1250000, 1300000, 1350000,
        ],
        budget: [
          1200000, 1180000, 1250000, 1280000, 1200000, 1250000, 1350000, 1320000, 1290000, 1240000, 1270000, 1290000,
        ],
        total: 15600000,
        budgetTotal: 14880000,
        growth: 10.5,
      },
      {
        name: "Food & Beverage",
        monthly: [485000, 470000, 500000, 515000, 485000, 515000, 550000, 530000, 510000, 490000, 505000, 505000],
        budget: [480000, 475000, 490000, 495000, 480000, 490000, 530000, 515000, 500000, 485000, 495000, 495000],
        total: 6060000,
        budgetTotal: 5880000,
        growth: 7.2,
      },
      {
        name: "Other Operating Departments",
        monthly: [125000, 120000, 130000, 135000, 125000, 130000, 140000, 135000, 130000, 125000, 130000, 135000],
        budget: [120000, 118000, 125000, 128000, 120000, 125000, 135000, 132000, 129000, 124000, 127000, 129000],
        total: 1560000,
        budgetTotal: 1488000,
        growth: 8.8,
      },
    ],
    revenueTotal: {
      monthly: [
        1860000, 1790000, 1930000, 2000000, 1860000, 1945000, 2090000, 2015000, 1940000, 1865000, 1935000, 1990000,
      ],
      budget: [
        1800000, 1773000, 1865000, 1900000, 1800000, 1865000, 2040000, 2005000, 1930000, 1855000, 1925000, 1960000,
      ],
      total: 23220000,
      budgetTotal: 22448000,
    },
    departmentalExpenses: [
      {
        name: "Rooms Expense",
        monthly: [312500, 300000, 325000, 337500, 312500, 325000, 350000, 337500, 325000, 312500, 325000, 337500],
        budget: [300000, 295000, 312500, 320000, 300000, 312500, 330000, 325000, 317500, 302500, 312500, 320000],
        total: 3900000,
        budgetTotal: 3810000,
        growth: 9.0,
      },
      {
        name: "Food & Beverage Expense",
        monthly: [242500, 235000, 250000, 257500, 242500, 257500, 275000, 265000, 255000, 245000, 252500, 252500],
        budget: [240000, 237500, 245000, 250000, 240000, 245000, 260000, 255000, 247500, 237500, 245000, 245000],
        total: 3030000,
        budgetTotal: 2955000,
        growth: 6.5,
      },
      {
        name: "Other Department Expense",
        monthly: [62500, 60000, 65000, 67500, 62500, 65000, 70000, 67500, 65000, 62500, 65000, 67500],
        budget: [60000, 59000, 62500, 64000, 60000, 62500, 67500, 66000, 64250, 62000, 64250, 64250],
        total: 780000,
        budgetTotal: 747500,
        growth: 7.8,
      },
    ],
    departmentalTotal: {
      monthly: [617500, 595000, 640000, 662500, 617500, 647500, 695000, 670000, 645000, 620000, 642500, 657500],
      budget: [600000, 591500, 620000, 640000, 600000, 620000, 675000, 660000, 642500, 620000, 642500, 642500],
      total: 7710000,
      budgetTotal: 7443500,
    },
    undistributedExpenses: [
      {
        name: "Administrative & General",
        monthly: [186000, 179000, 193000, 200000, 186000, 194500, 209000, 201500, 194000, 186500, 193500, 199000],
        budget: [180000, 177000, 186000, 190000, 180000, 186000, 204000, 200500, 193000, 185500, 192500, 196000],
        total: 2322000,
        budgetTotal: 2244800,
        growth: 7.0,
      },
      {
        name: "Sales & Marketing",
        monthly: [111600, 107400, 115800, 120000, 111600, 116700, 125400, 120900, 116400, 111900, 116100, 119400],
        budget: [108000, 106200, 111600, 114000, 108000, 111600, 120000, 117000, 112500, 108000, 111000, 113000],
        total: 1393200,
        budgetTotal: 1330800,
        growth: 7.5,
      },
      {
        name: "Property Operations & Maintenance",
        monthly: [93000, 89500, 96500, 100000, 93000, 97250, 104500, 100750, 97000, 93250, 96750, 99500],
        budget: [90000, 88500, 93000, 95000, 90000, 93000, 98500, 96500, 93750, 90000, 93750, 93750],
        total: 1161000,
        budgetTotal: 1117500,
        growth: 6.2,
      },
      {
        name: "Utilities",
        monthly: [74400, 71600, 77200, 80000, 74400, 77800, 83600, 80600, 77600, 74600, 77400, 79600],
        budget: [72000, 70800, 74400, 76000, 72000, 74400, 79200, 78000, 75600, 72800, 74400, 76800],
        total: 928800,
        budgetTotal: 888000,
        growth: 10.0,
      },
    ],
    undistributedTotal: {
      monthly: [465000, 447500, 482500, 500000, 465000, 486250, 522500, 503750, 485000, 466250, 483750, 497500],
      budget: [450000, 442500, 465000, 480000, 450000, 465000, 498000, 489000, 477000, 459000, 468000, 474000],
      total: 5805000,
      budgetTotal: 5613000,
    },
    gop: {
      monthly: [777500, 747500, 807500, 837500, 777500, 811250, 872500, 841250, 810000, 778750, 808750, 835000],
      budget: [750000, 739000, 780000, 800000, 750000, 780000, 830000, 810000, 780000, 749000, 779000, 799000],
      total: 9705000,
      budgetTotal: 9349000,
    },
    fixedCharges: [
      {
        name: "Property Taxes",
        monthly: [93000, 93000, 93000, 93000, 93000, 93000, 93000, 93000, 93000, 93000, 93000, 93000],
        budget: [93000, 93000, 93000, 93000, 93000, 93000, 93000, 93000, 93000, 93000, 93000, 93000],
        total: 1161000,
        budgetTotal: 1161000,
        growth: 2.0,
      },
      {
        name: "Insurance",
        monthly: [37200, 37200, 37200, 37200, 37200, 37200, 37200, 37200, 37200, 37200, 37200, 37200],
        budget: [37200, 37200, 37200, 37200, 37200, 37200, 37200, 37200, 37200, 37200, 37200, 37200],
        total: 464400,
        budgetTotal: 464400,
        growth: 3.5,
      },
      {
        name: "Other Fixed Charges",
        monthly: [18600, 18600, 18600, 18600, 18600, 18600, 18600, 18600, 18600, 18600, 18600, 18600],
        budget: [18600, 18600, 18600, 18600, 18600, 18600, 18600, 18600, 18600, 18600, 18600, 18600],
        total: 232200,
        budgetTotal: 232200,
        growth: 2.5,
      },
    ],
    fixedTotal: {
      monthly: [148800, 148800, 148800, 148800, 148800, 148800, 148800, 148800, 148800, 148800, 148800, 148800],
      budget: [148800, 148800, 148800, 148800, 148800, 148800, 148800, 148800, 148800, 148800, 148800, 148800],
      total: 1857600,
      budgetTotal: 1857600,
    },
    netProfit: {
      monthly: [628700, 598700, 658700, 688700, 628700, 662450, 723700, 692450, 661200, 629950, 659950, 686200],
      budget: [601200, 590200, 631200, 650200, 601200, 631200, 675000, 660000, 635000, 600000, 625000, 645000],
      total: 7847400,
      budgetTotal: 7588000,
    },
  },
}

function ForecastPeriod({ data, period }: { data: typeof forecastData.threeMonth; period: string }) {
  const gopMargin = ((data.gop.total / data.revenueTotal.total) * 100).toFixed(1)
  const netMargin = ((data.netProfit.total / data.revenueTotal.total) * 100).toFixed(1)

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-6 md:grid-cols-4">
        <Card className="p-4 border bg-card shadow-sm">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Revenue</p>
            <p className="text-2xl font-bold font-mono">${(data.revenueTotal.total / 1000000).toFixed(2)}M</p>
            <Badge variant="default" className="bg-green-500/10 text-green-600 hover:bg-green-500/20 text-xs">
              <TrendingUp className="h-3 w-3 mr-1" />
              +8.5%
            </Badge>
          </div>
        </Card>

        <Card className="p-4 border bg-card shadow-sm">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Expenses</p>
            <p className="text-2xl font-bold font-mono">
              $
              {(
                (data.departmentalTotal.total + data.undistributedTotal.total + data.fixedTotal.total) /
                1000000
              ).toFixed(2)}
              M
            </p>
            <Badge variant="default" className="bg-yellow-500/10 text-yellow-600 hover:bg-yellow-500/20 text-xs">
              <TrendingUp className="h-3 w-3 mr-1" />
              +6.8%
            </Badge>
          </div>
        </Card>

        <Card className="p-4 border bg-card shadow-sm">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">GOP</p>
            <p className="text-2xl font-bold font-mono">${(data.gop.total / 1000000).toFixed(2)}M</p>
            <p className="text-xs text-muted-foreground">{gopMargin}% margin</p>
          </div>
        </Card>

        <Card className="p-4 border bg-card shadow-sm">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Net Profit</p>
            <p className="text-2xl font-bold font-mono">${(data.netProfit.total / 1000000).toFixed(2)}M</p>
            <p className="text-xs text-muted-foreground">{netMargin}% margin</p>
          </div>
        </Card>
      </div>

      {/* USALI Forecast Table with Monthly Breakdown */}
      <Card className="border bg-card shadow-sm">
        <div className="p-6">
          <h2 className="text-xl font-semibold mb-6">Rolling Forecast - {period} Month Projection</h2>

          <div className="overflow-x-auto">
            <div className="min-w-max space-y-6">
              <div
                className="grid gap-2 py-3 border-b-2 border-border text-xs font-semibold text-muted-foreground uppercase sticky top-0 bg-card"
                style={{ gridTemplateColumns: `240px repeat(${data.months.length}, 140px)` }}
              >
                <div>Category</div>
                {data.months.map((month, idx) => (
                  <div key={idx} className="text-center">
                    {month}
                  </div>
                ))}
              </div>

              {/* Revenue Section */}
              <div className="space-y-1">
                <h3 className="font-semibold text-base text-foreground uppercase tracking-wide">Operating Revenue</h3>

                <div className="space-y-1">
                  {data.revenue.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 text-sm"
                      style={{
                        gridTemplateColumns: `240px repeat(${data.months.length}, 140px)`,
                      }}
                    >
                      <div className="py-3 text-foreground font-medium">{item.name}</div>
                      {item.monthly.map((amount, mIdx) => {
                        const budgetAmount = item.budget[mIdx]
                        const variance = ((amount - budgetAmount) / budgetAmount) * 100
                        return (
                          <div
                            key={mIdx}
                            className={cn("py-2 px-3 rounded text-center", getVarianceBgColor(variance, true))}
                          >
                            <div className="font-mono font-semibold text-foreground">
                              ${(amount / 1000).toFixed(0)}k
                            </div>
                            <div className={cn("text-xs font-semibold mt-0.5", getVarianceTextColor(variance, true))}>
                              {variance >= 0 ? "+" : ""}
                              {variance.toFixed(1)}%
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </div>

                <div
                  className="grid gap-2 py-2 bg-muted/50 rounded-lg font-semibold text-sm mt-2"
                  style={{ gridTemplateColumns: `240px repeat(${data.months.length}, 140px)` }}
                >
                  <div className="py-2 px-3">Total Operating Revenue</div>
                  {data.revenueTotal.monthly.map((amount, idx) => {
                    const budgetAmount = data.revenueTotal.budget[idx]
                    const variance = ((amount - budgetAmount) / budgetAmount) * 100
                    return (
                      <div
                        key={idx}
                        className={cn("py-2 px-3 rounded text-center", getVarianceBgColor(variance, true))}
                      >
                        <div className="font-mono font-bold text-foreground">${(amount / 1000).toFixed(0)}k</div>
                        <div className={cn("text-xs font-semibold mt-0.5", getVarianceTextColor(variance, true))}>
                          {variance >= 0 ? "+" : ""}
                          {variance.toFixed(1)}%
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Departmental Expenses Section */}
              <div className="space-y-1">
                <h3 className="font-semibold text-base text-foreground uppercase tracking-wide">
                  Departmental Expenses
                </h3>

                <div className="space-y-1">
                  {data.departmentalExpenses.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 text-sm"
                      style={{
                        gridTemplateColumns: `240px repeat(${data.months.length}, 140px)`,
                      }}
                    >
                      <div className="py-3 text-foreground font-medium">{item.name}</div>
                      {item.monthly.map((amount, mIdx) => {
                        const budgetAmount = item.budget[mIdx]
                        const variance = ((amount - budgetAmount) / budgetAmount) * 100
                        return (
                          <div
                            key={mIdx}
                            className={cn("py-2 px-3 rounded text-center", getVarianceBgColor(variance, false))}
                          >
                            <div className="font-mono font-semibold text-foreground">
                              ${(amount / 1000).toFixed(0)}k
                            </div>
                            <div className={cn("text-xs font-semibold mt-0.5", getVarianceTextColor(variance, false))}>
                              {variance >= 0 ? "+" : ""}
                              {variance.toFixed(1)}%
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </div>

                <div
                  className="grid gap-2 py-2 bg-muted/50 rounded-lg font-semibold text-sm mt-2"
                  style={{ gridTemplateColumns: `240px repeat(${data.months.length}, 140px)` }}
                >
                  <div className="py-2 px-3">Total Departmental Expenses</div>
                  {data.departmentalTotal.monthly.map((amount, idx) => {
                    const budgetAmount = data.departmentalTotal.budget[idx]
                    const variance = ((amount - budgetAmount) / budgetAmount) * 100
                    return (
                      <div
                        key={idx}
                        className={cn("py-2 px-3 rounded text-center", getVarianceBgColor(variance, false))}
                      >
                        <div className="font-mono font-bold text-foreground">${(amount / 1000).toFixed(0)}k</div>
                        <div className={cn("text-xs font-semibold mt-0.5", getVarianceTextColor(variance, false))}>
                          {variance >= 0 ? "+" : ""}
                          {variance.toFixed(1)}%
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Undistributed Operating Expenses Section */}
              <div className="space-y-1">
                <h3 className="font-semibold text-base text-foreground uppercase tracking-wide">
                  Undistributed Operating Expenses
                </h3>

                <div className="space-y-1">
                  {data.undistributedExpenses.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 text-sm"
                      style={{
                        gridTemplateColumns: `240px repeat(${data.months.length}, 140px)`,
                      }}
                    >
                      <div className="py-3 text-foreground font-medium">{item.name}</div>
                      {item.monthly.map((amount, mIdx) => {
                        const budgetAmount = item.budget[mIdx]
                        const variance = ((amount - budgetAmount) / budgetAmount) * 100
                        return (
                          <div
                            key={mIdx}
                            className={cn("py-2 px-3 rounded text-center", getVarianceBgColor(variance, false))}
                          >
                            <div className="font-mono font-semibold text-foreground">
                              ${(amount / 1000).toFixed(0)}k
                            </div>
                            <div className={cn("text-xs font-semibold mt-0.5", getVarianceTextColor(variance, false))}>
                              {variance >= 0 ? "+" : ""}
                              {variance.toFixed(1)}%
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </div>

                <div
                  className="grid gap-2 py-2 bg-muted/50 rounded-lg font-semibold text-sm mt-2"
                  style={{ gridTemplateColumns: `240px repeat(${data.months.length}, 140px)` }}
                >
                  <div className="py-2 px-3">Total Undistributed Expenses</div>
                  {data.undistributedTotal.monthly.map((amount, idx) => {
                    const budgetAmount = data.undistributedTotal.budget[idx]
                    const variance = ((amount - budgetAmount) / budgetAmount) * 100
                    return (
                      <div
                        key={idx}
                        className={cn("py-2 px-3 rounded text-center", getVarianceBgColor(variance, false))}
                      >
                        <div className="font-mono font-bold text-foreground">${(amount / 1000).toFixed(0)}k</div>
                        <div className={cn("text-xs font-semibold mt-0.5", getVarianceTextColor(variance, false))}>
                          {variance >= 0 ? "+" : ""}
                          {variance.toFixed(1)}%
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Gross Operating Profit */}
              <div
                className="grid gap-2 py-2 bg-muted/50 rounded-lg font-bold text-base mt-2"
                style={{ gridTemplateColumns: `240px repeat(${data.months.length}, 140px)` }}
              >
                <div className="py-2 px-3">Gross Operating Profit</div>
                {data.gop.monthly.map((amount, idx) => {
                  const budgetAmount = data.gop.budget[idx]
                  const variance = ((amount - budgetAmount) / budgetAmount) * 100
                  return (
                    <div key={idx} className={cn("py-2 px-3 rounded text-center", getVarianceBgColor(variance, true))}>
                      <div className="font-mono font-bold text-foreground">${(amount / 1000).toFixed(0)}k</div>
                      <div className={cn("text-xs font-semibold mt-0.5", getVarianceTextColor(variance, true))}>
                        {variance >= 0 ? "+" : ""}
                        {variance.toFixed(1)}%
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Fixed Charges Section */}
              <div className="space-y-1">
                <h3 className="font-semibold text-base text-foreground uppercase tracking-wide">Fixed Charges</h3>

                <div className="space-y-1">
                  {data.fixedCharges.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 text-sm"
                      style={{
                        gridTemplateColumns: `240px repeat(${data.months.length}, 140px)`,
                      }}
                    >
                      <div className="py-3 text-foreground font-medium">{item.name}</div>
                      {item.monthly.map((amount, mIdx) => {
                        const budgetAmount = item.budget[mIdx]
                        const variance = ((amount - budgetAmount) / budgetAmount) * 100
                        return (
                          <div
                            key={mIdx}
                            className={cn("py-2 px-3 rounded text-center", getVarianceBgColor(variance, false))}
                          >
                            <div className="font-mono font-semibold text-foreground">
                              ${(amount / 1000).toFixed(0)}k
                            </div>
                            <div className={cn("text-xs font-semibold mt-0.5", getVarianceTextColor(variance, false))}>
                              {variance >= 0 ? "+" : ""}
                              {variance.toFixed(1)}%
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </div>

                <div
                  className="grid gap-2 py-2 bg-muted/50 rounded-lg font-semibold text-sm mt-2"
                  style={{ gridTemplateColumns: `240px repeat(${data.months.length}, 140px)` }}
                >
                  <div className="py-2 px-3">Total Fixed Charges</div>
                  {data.fixedTotal.monthly.map((amount, idx) => {
                    const budgetAmount = data.fixedTotal.budget[idx]
                    const variance = ((amount - budgetAmount) / budgetAmount) * 100
                    return (
                      <div
                        key={idx}
                        className={cn("py-2 px-3 rounded text-center", getVarianceBgColor(variance, false))}
                      >
                        <div className="font-mono font-bold text-foreground">${(amount / 1000).toFixed(0)}k</div>
                        <div className={cn("text-xs font-semibold mt-0.5", getVarianceTextColor(variance, false))}>
                          {variance >= 0 ? "+" : ""}
                          {variance.toFixed(1)}%
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Net Profit */}
              <div
                className="grid gap-2 py-3 bg-primary/10 rounded-lg font-bold text-base border-2 border-primary/20"
                style={{ gridTemplateColumns: `240px repeat(${data.months.length}, 140px)` }}
              >
                <div className="py-2 px-3">Net Profit</div>
                {data.netProfit.monthly.map((amount, idx) => {
                  const budgetAmount = data.netProfit.budget[idx]
                  const variance = ((amount - budgetAmount) / budgetAmount) * 100
                  return (
                    <div key={idx} className={cn("py-2 px-3 rounded text-center", getVarianceBgColor(variance, true))}>
                      <div className="font-mono font-bold text-foreground">${(amount / 1000).toFixed(0)}k</div>
                      <div className={cn("text-xs font-semibold mt-0.5", getVarianceTextColor(variance, true))}>
                        {variance >= 0 ? "+" : ""}
                        {variance.toFixed(1)}%
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Forecast Methodology */}
      <Card className="border bg-card shadow-sm">
        <div className="p-6">
          <h3 className="text-lg font-semibold mb-4">Forecast Methodology</h3>
          <div className="grid gap-4 md:grid-cols-3 text-sm">
            <div className="space-y-2">
              <p className="font-medium">Invoice Data Analysis</p>
              <p className="text-muted-foreground">
                Historical invoice patterns, seasonal trends, and vendor pricing analyzed over 12-month period
              </p>
            </div>
            <div className="space-y-2">
              <p className="font-medium">Occupancy Projections</p>
              <p className="text-muted-foreground">
                Based on booking pace, historical occupancy patterns, and market demand indicators
              </p>
            </div>
            <div className="space-y-2">
              <p className="font-medium">RMS Integration</p>
              <p className="text-muted-foreground">
                Revenue Management System forecasts for rate optimization and demand predictions
              </p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}

export function ForecastAnalysis() {
  return (
    <Tabs defaultValue="3" className="space-y-6">
      <TabsList className="grid w-full max-w-md grid-cols-3">
        <TabsTrigger value="3">3 Months</TabsTrigger>
        <TabsTrigger value="6">6 Months</TabsTrigger>
        <TabsTrigger value="12">12 Months</TabsTrigger>
      </TabsList>

      <TabsContent value="3">
        <ForecastPeriod data={forecastData.threeMonth} period="3" />
      </TabsContent>

      <TabsContent value="6">
        <ForecastPeriod data={forecastData.sixMonth} period="6" />
      </TabsContent>

      <TabsContent value="12">
        <ForecastPeriod data={forecastData.twelveMonth} period="12" />
      </TabsContent>
    </Tabs>
  )
}
