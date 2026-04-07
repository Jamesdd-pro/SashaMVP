"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Mail, Plus, Trash2, CheckCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"

export function EmailSettings() {
  const [emailAddresses, setEmailAddresses] = useState([
    { id: 1, email: "invoices@hotel.com", verified: true },
    { id: 2, email: "accounting@hotel.com", verified: true },
    { id: 3, email: "finance@hotel.com", verified: false },
  ])

  const [autoProcess, setAutoProcess] = useState(true)

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-start gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Mail className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">Email Integration</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Configure email addresses to automatically receive and process invoices
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between p-4 rounded-lg border border-border bg-muted/30">
            <div>
              <p className="text-sm font-medium text-foreground">Auto-process incoming invoices</p>
              <p className="text-xs text-muted-foreground mt-1">
                Automatically run OCR and AI classification on new invoices
              </p>
            </div>
            <Switch checked={autoProcess} onCheckedChange={setAutoProcess} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <Label>Monitored Email Addresses</Label>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Add Email
              </Button>
            </div>

            <div className="space-y-3">
              {emailAddresses.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-4 rounded-lg border border-border bg-card"
                >
                  <div className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.email}</p>
                      <div className="flex items-center gap-2 mt-1">
                        {item.verified ? (
                          <Badge variant="default" className="text-xs">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Verified
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            Pending Verification
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon">
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-border">
            <h3 className="text-sm font-medium text-foreground mb-3">Email Processing Rules</h3>
            <div className="space-y-3">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="subject-filter">Subject Line Filter</Label>
                  <Input id="subject-filter" placeholder="e.g., Invoice, Bill" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sender-filter">Allowed Sender Domains</Label>
                  <Input id="sender-filter" placeholder="e.g., @vendor.com" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button>Save Email Settings</Button>
      </div>
    </div>
  )
}
