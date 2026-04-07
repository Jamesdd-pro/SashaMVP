"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Bell } from "lucide-react"

export function NotificationSettings() {
  const [notifications, setNotifications] = useState({
    newInvoice: true,
    lowConfidence: true,
    verified: false,
    exportComplete: true,
    systemAlerts: true,
  })

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-start gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Bell className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">Notification Preferences</h2>
            <p className="text-sm text-muted-foreground mt-1">Choose which notifications you want to receive</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-lg border border-border">
            <div>
              <p className="text-sm font-medium text-foreground">New invoice uploaded</p>
              <p className="text-xs text-muted-foreground mt-1">Get notified when a new invoice is received</p>
            </div>
            <Switch
              checked={notifications.newInvoice}
              onCheckedChange={(checked) => setNotifications({ ...notifications, newInvoice: checked })}
            />
          </div>

          <div className="flex items-center justify-between p-4 rounded-lg border border-border">
            <div>
              <p className="text-sm font-medium text-foreground">Low confidence classification</p>
              <p className="text-xs text-muted-foreground mt-1">Alert when AI confidence is below 75%</p>
            </div>
            <Switch
              checked={notifications.lowConfidence}
              onCheckedChange={(checked) => setNotifications({ ...notifications, lowConfidence: checked })}
            />
          </div>

          <div className="flex items-center justify-between p-4 rounded-lg border border-border">
            <div>
              <p className="text-sm font-medium text-foreground">Invoice verified</p>
              <p className="text-xs text-muted-foreground mt-1">Confirmation when an invoice is verified</p>
            </div>
            <Switch
              checked={notifications.verified}
              onCheckedChange={(checked) => setNotifications({ ...notifications, verified: checked })}
            />
          </div>

          <div className="flex items-center justify-between p-4 rounded-lg border border-border">
            <div>
              <p className="text-sm font-medium text-foreground">Export completed</p>
              <p className="text-xs text-muted-foreground mt-1">Notify when scheduled exports are complete</p>
            </div>
            <Switch
              checked={notifications.exportComplete}
              onCheckedChange={(checked) => setNotifications({ ...notifications, exportComplete: checked })}
            />
          </div>

          <div className="flex items-center justify-between p-4 rounded-lg border border-border">
            <div>
              <p className="text-sm font-medium text-foreground">System alerts</p>
              <p className="text-xs text-muted-foreground mt-1">Important system updates and maintenance</p>
            </div>
            <Switch
              checked={notifications.systemAlerts}
              onCheckedChange={(checked) => setNotifications({ ...notifications, systemAlerts: checked })}
            />
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button>Save Notification Settings</Button>
      </div>
    </div>
  )
}
