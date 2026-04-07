import { AlertTriangle } from "lucide-react"

export function LowConfidenceHeader() {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning/10">
          <AlertTriangle className="h-5 w-5 text-warning" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Needs Review</h1>
          <p className="text-muted-foreground">
            Invoices with classification confidence below 80% requiring manual verification
          </p>
        </div>
      </div>
    </div>
  )
}
