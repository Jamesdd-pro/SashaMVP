"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Brain, CheckCircle, AlertCircle, BookOpen, Loader2 } from "lucide-react"
import { getInvoice, InvoiceResponse } from "@/lib/api"

interface AIReasoningProps {
  invoiceId: string
}

export function AIReasoning({ invoiceId }: AIReasoningProps) {
  const [invoice, setInvoice] = useState<InvoiceResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadInvoice() {
      try {
        setLoading(true)
        setError(null)
        const data = await getInvoice(Number(invoiceId))
        setInvoice(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load invoice")
      } finally {
        setLoading(false)
      }
    }

    if (invoiceId) {
      loadInvoice()
    }
  }, [invoiceId])

  if (loading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (error || !invoice) {
    return (
      <Card className="p-6">
        <div className="text-center py-8">
          <p className="text-destructive">{error || "Invoice not found"}</p>
        </div>
      </Card>
    )
  }

  const confidence = invoice.classification_confidence
    ? Math.round(invoice.classification_confidence * 100)
    : null
  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-6">
        <Brain className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold text-foreground">AI Classification Reasoning</h2>
      </div>

      <div className="space-y-6">
        {confidence !== null && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-foreground">Overall Confidence</h3>
              <Badge variant={confidence >= 80 ? "default" : confidence >= 60 ? "secondary" : "destructive"}>
                {confidence}%
              </Badge>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full ${confidence >= 80 ? "bg-green-600" : confidence >= 60 ? "bg-warning" : "bg-destructive"}`}
                style={{ width: `${confidence}%` }}
              />
            </div>
          </div>
        )}

        {invoice.ai_reasoning_summary && (
          <div>
            <h3 className="text-sm font-medium text-foreground mb-3">Classification Analysis</h3>
            <div className="space-y-3">
              <div className="flex gap-3">
                <CheckCircle className="h-5 w-5 text-success flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-foreground font-medium">AI Reasoning Summary</p>
                  <p className="text-sm text-muted-foreground mt-1">{invoice.ai_reasoning_summary}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {invoice.usali_categories_summary && invoice.usali_categories_summary.length > 0 && (
          <div>
            <div className="flex gap-3">
              <AlertCircle className="h-5 w-5 text-warning flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-foreground font-medium">USALI Category Mapping</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Classified as "{invoice.usali_categories_summary.join(", ")}" based on invoice analysis.
                </p>
                <div className="mt-3 p-3 bg-muted/50 rounded-lg border border-border">
                  <div className="flex items-start gap-2 mb-2">
                    <BookOpen className="h-4 w-4 text-primary mt-0.5" />
                    <p className="text-xs font-medium text-foreground">USALI 11th Edition Mapping</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <strong>Categories:</strong> {invoice.usali_categories_summary.join(", ")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {confidence !== null && confidence < 80 && (
          <div className="pt-4 border-t border-border">
            <h3 className="text-sm font-medium text-foreground mb-2">Recommendations</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex gap-2">
                <span className="text-primary">•</span>
                <span>Review classification - confidence is below 80%</span>
              </li>
              {(!invoice.usali_categories_summary || invoice.usali_categories_summary.length === 0) && (
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>Category classification is missing - manual review required</span>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
    </Card>
  )
}
