"use client"

import { useEffect, useState } from "react"
import { DashboardHeader } from "@/components/dashboard-header"
import { SettingsTabs } from "@/components/settings-tabs"

export default function SettingsPage() {
  const [tenantId, setTenantId] = useState<number | null>(null)
  const [tenantName, setTenantName] = useState<string>("")

  useEffect(() => {
    // Get tenant from localStorage
    const storedTenantId = localStorage.getItem("selectedTenantId")
    if (storedTenantId) {
      setTenantId(Number(storedTenantId))
    }

    // Listen for tenant changes
    const handleTenantChange = (event: CustomEvent) => {
      setTenantId(event.detail.tenantId)
    }

    window.addEventListener("tenantChanged" as any, handleTenantChange)
    return () => {
      window.removeEventListener("tenantChanged" as any, handleTenantChange)
    }
  }, [])

  return (
    <div className="min-h-screen bg-muted/30">
      <DashboardHeader />

      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-semibold text-foreground mb-2">Settings</h1>
          <p className="text-muted-foreground">Manage users, integrations, and platform configuration</p>
        </div>

        {tenantId ? (
          <SettingsTabs tenantId={tenantId} />
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            Please select a tenant from the sidebar to view settings.
          </div>
        )}
      </main>
    </div>
  )
}
