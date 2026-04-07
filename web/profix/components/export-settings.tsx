"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Download, FileSpreadsheet } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"

export function ExportSettings() {
  const [autoExport, setAutoExport] = useState(false)

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-start gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Download className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">Export Configuration</h2>
            <p className="text-sm text-muted-foreground mt-1">Configure automatic exports to your accounting system</p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between p-4 rounded-lg border border-border bg-muted/30">
            <div>
              <p className="text-sm font-medium text-foreground">Enable automatic exports</p>
              <p className="text-xs text-muted-foreground mt-1">
                Automatically export verified invoices to your accounting system
              </p>
            </div>
            <Switch checked={autoExport} onCheckedChange={setAutoExport} />
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="export-format">Export Format</Label>
              <Select defaultValue="csv">
                <SelectTrigger id="export-format">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="csv">CSV</SelectItem>
                  <SelectItem value="excel">Excel (XLSX)</SelectItem>
                  <SelectItem value="quickbooks">QuickBooks (IIF)</SelectItem>
                  <SelectItem value="json">JSON</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="export-frequency">Export Frequency</Label>
              <Select defaultValue="daily">
                <SelectTrigger id="export-frequency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="realtime">Real-time (as verified)</SelectItem>
                  <SelectItem value="daily">Daily at 5:00 PM</SelectItem>
                  <SelectItem value="weekly">Weekly on Friday</SelectItem>
                  <SelectItem value="monthly">Monthly on last day</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="export-destination">Export Destination</Label>
              <Select defaultValue="email">
                <SelectTrigger id="export-destination">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="sftp">SFTP Server</SelectItem>
                  <SelectItem value="cloud">Cloud Storage</SelectItem>
                  <SelectItem value="api">API Integration</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="pt-4 border-t border-border">
            <h3 className="text-sm font-medium text-foreground mb-3">Export Fields</h3>
            <p className="text-xs text-muted-foreground mb-4">Select which fields to include in exports</p>
            <div className="grid gap-3 md:grid-cols-2">
              {[
                "Invoice Number",
                "Vendor Name",
                "Amount",
                "Invoice Date",
                "Due Date",
                "Category",
                "Subcategory",
                "GL Code",
                "Confidence Score",
                "Verification Status",
              ].map((field) => (
                <div key={field} className="flex items-center space-x-2">
                  <Checkbox id={field} defaultChecked />
                  <label
                    htmlFor={field}
                    className="text-sm text-foreground leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    {field}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-border">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-medium text-foreground">Export History</h3>
                <p className="text-xs text-muted-foreground mt-1">Last export: January 15, 2024 at 5:00 PM</p>
              </div>
              <Button variant="outline" size="sm">
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                Download Last Export
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button>Save Export Settings</Button>
      </div>
    </div>
  )
}
