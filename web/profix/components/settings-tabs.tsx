"use client"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UserManagementSettings } from "@/components/user-management-settings"
import { IntegrationSettings } from "@/components/integration-settings"
import { CategorySettings } from "@/components/category-settings"

interface SettingsTabsProps {
  tenantId: number
}

export function SettingsTabs({ tenantId }: SettingsTabsProps) {
  return (
    <Tabs defaultValue="users" className="space-y-6">
      <TabsList className="grid w-full grid-cols-3 lg:w-auto">
        <TabsTrigger value="users">Users</TabsTrigger>
        <TabsTrigger value="integrations">Integrations</TabsTrigger>
        <TabsTrigger value="categories">Categories</TabsTrigger>
      </TabsList>

      <TabsContent value="users">
        <UserManagementSettings />
      </TabsContent>

      <TabsContent value="integrations">
        <IntegrationSettings tenantId={tenantId} />
      </TabsContent>

      <TabsContent value="categories">
        <CategorySettings />
      </TabsContent>
    </Tabs>
  )
}
