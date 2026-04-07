"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Brain, CheckCircle, AlertCircle, BookOpen } from "lucide-react"
import { useState } from "react"
import { UsaliReferenceModal } from "@/components/usali-reference-modal"

export function AIReasoningReview() {
  const [showReference, setShowReference] = useState(false)

  return (
    <>
      <Card className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">AI Classification Reasoning</h2>
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowReference(true)}>
            <BookOpen className="h-4 w-4 mr-2" />
            USALI Reference
          </Button>
        </div>

        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-foreground">Overall Confidence</h3>
              <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">
                <AlertCircle className="h-3 w-3 mr-1" />
                72% - Needs Review
              </Badge>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-warning" style={{ width: "72%" }} />
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-medium text-foreground">Classification Analysis</h3>
            <div className="space-y-3">
              <div className="flex gap-3">
                <CheckCircle className="h-5 w-5 text-success flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-foreground font-medium">Vendor Identification</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Vendor "Ecolab Cleaning Supplies" identified with high confidence based on logo recognition and text
                    extraction. Known supplier in database.
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <CheckCircle className="h-5 w-5 text-success flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-foreground font-medium">Amount Extraction</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Total amount $1,820.50 extracted from invoice total line. Cross-verified with line items sum.
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-warning flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-foreground font-medium">Category Classification</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Classified as "Housekeeping - Cleaning Supplies" based on vendor type and line item descriptions.
                    Medium confidence due to potential overlap with "Property Maintenance" category.
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-warning flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-foreground font-medium">GL Code Assignment</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Suggested GL Code 6200-150 based on USALI standards for housekeeping supplies. Recommend manual
                    verification against property-specific chart of accounts.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-border">
            <h3 className="text-sm font-medium text-foreground mb-2">Recommendations</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex gap-2">
                <span className="text-primary">•</span>
                <span>Verify category classification - consider if items are for guest rooms vs. common areas</span>
              </li>
              <li className="flex gap-2">
                <span className="text-primary">•</span>
                <span>Confirm GL code matches your property's specific chart of accounts</span>
              </li>
              <li className="flex gap-2">
                <span className="text-primary">•</span>
                <span>Review line items for any capital expenditure items that should be classified separately</span>
              </li>
            </ul>
          </div>
        </div>
      </Card>

      <UsaliReferenceModal open={showReference} onOpenChange={setShowReference} />
    </>
  )
}
