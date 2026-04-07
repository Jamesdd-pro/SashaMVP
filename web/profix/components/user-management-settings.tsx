"use client"
import { useEffect, useState, useCallback } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Users, Plus, Edit2, Trash2, Shield, Mail, Loader2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  getTenantParticipants,
  getToken,
  getCurrentUser,
  inviteUserToTenant,
  updateParticipantRole,
  removeParticipant,
  type ParticipantResponse,
  type InviteUserRequest,
  type UserResponse,
} from "@/lib/api"

const roles = [
  { value: "admin", label: "Admin", description: "Full access to all features and settings" },
  { value: "finance", label: "Finance Manager", description: "Access to all financial data and reports" },
  { value: "accountant", label: "Accountant", description: "Can verify invoices and view reports" },
  { value: "viewer", label: "Viewer", description: "Read-only access to reports" },
]

export function UserManagementSettings() {
  const [participants, setParticipants] = useState<ParticipantResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedTenantId, setSelectedTenantId] = useState<number | null>(null)
  const [currentUser, setCurrentUser] = useState<UserResponse | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false)
  const [inviteLoading, setInviteLoading] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteForm, setInviteForm] = useState<InviteUserRequest>({
    full_name: "",
    email: "",
    password: "",
    role: "Viewer",
  })
  const [updatingRoles, setUpdatingRoles] = useState<Set<number>>(new Set())

  const loadParticipantsForTenant = useCallback(async (tenantId: number) => {
    const token = getToken()
    if (!token) return

    setLoading(true)
    setError(null)
    try {
      const tenantParticipants = await getTenantParticipants(tenantId, token)
      setParticipants(tenantParticipants)
    } catch (err) {
      console.error("Failed to load participants:", err)
      setError(err instanceof Error ? err.message : "Failed to load participants")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const loadParticipants = async () => {
      const token = getToken()
      if (!token) {
        setLoading(false)
        return
      }

      try {
        // Get current user to check admin status
        const user = await getCurrentUser()
        setCurrentUser(user)

        // Check if there's a selected tenant in localStorage
        const storedTenantId = localStorage.getItem("selectedTenantId")
        let tenantId: number | null = null

        if (storedTenantId) {
          tenantId = Number(storedTenantId)
        } else {
          // Get first participation's tenant_id
          if (user.participations && user.participations.length > 0) {
            tenantId = user.participations[0].tenant_id
            localStorage.setItem("selectedTenantId", String(tenantId))
          }
        }

        if (tenantId) {
          setSelectedTenantId(tenantId)
          // Check if user is admin of this tenant
          const userParticipation = user.participations?.find(p => p.tenant_id === tenantId)
          setIsAdmin(userParticipation?.role === "Admin")
          await loadParticipantsForTenant(tenantId)
        } else {
          setLoading(false)
        }
      } catch (err) {
        console.error("Failed to load participants:", err)
        setError(err instanceof Error ? err.message : "Failed to load participants")
        setLoading(false)
      }
    }

    loadParticipants()
  }, [])

  // Listen for tenant selection changes from sidebar
  useEffect(() => {
    const handleTenantChange = (event: CustomEvent<{ tenantId: number }>) => {
      const newTenantId = event.detail.tenantId
      if (newTenantId !== selectedTenantId) {
        setSelectedTenantId(newTenantId)
        // Update admin status for new tenant
        if (currentUser) {
          const userParticipation = currentUser.participations?.find(p => p.tenant_id === newTenantId)
          setIsAdmin(userParticipation?.role === "Admin")
        }
        loadParticipantsForTenant(newTenantId)
      }
    }

    const handleStorageChange = () => {
      const storedTenantId = localStorage.getItem("selectedTenantId")
      if (storedTenantId && Number(storedTenantId) !== selectedTenantId) {
        const tenantId = Number(storedTenantId)
        setSelectedTenantId(tenantId)
        // Update admin status for new tenant
        if (currentUser) {
          const userParticipation = currentUser.participations?.find(p => p.tenant_id === tenantId)
          setIsAdmin(userParticipation?.role === "Admin")
        }
        loadParticipantsForTenant(tenantId)
      }
    }

    window.addEventListener("tenantChanged", handleTenantChange as EventListener)
    window.addEventListener("storage", handleStorageChange)

    return () => {
      window.removeEventListener("tenantChanged", handleTenantChange as EventListener)
      window.removeEventListener("storage", handleStorageChange)
    }
  }, [selectedTenantId, loadParticipantsForTenant, currentUser])

  const handleRoleChange = async (participationId: number, newRole: string) => {
    if (!selectedTenantId || !isAdmin) return

    const token = getToken()
    if (!token) return

    setUpdatingRoles(prev => new Set(prev).add(participationId))
    setError(null)

    try {
      await updateParticipantRole(selectedTenantId, participationId, newRole, token)
      // Reload participants
      await loadParticipantsForTenant(selectedTenantId)
    } catch (err) {
      console.error("Failed to update role:", err)
      setError(err instanceof Error ? err.message : "Failed to update role")
    } finally {
      setUpdatingRoles(prev => {
        const newSet = new Set(prev)
        newSet.delete(participationId)
        return newSet
      })
    }
  }

  const handleRemoveParticipant = async (participationId: number, userName: string) => {
    if (!selectedTenantId || !isAdmin) return

    // Confirm deletion
    if (!confirm(`Are you sure you want to remove ${userName} from this organization?`)) {
      return
    }

    const token = getToken()
    if (!token) return

    setUpdatingRoles(prev => new Set(prev).add(participationId))
    setError(null)

    try {
      await removeParticipant(selectedTenantId, participationId, token)
      // Reload participants
      await loadParticipantsForTenant(selectedTenantId)
    } catch (err) {
      console.error("Failed to remove participant:", err)
      setError(err instanceof Error ? err.message : "Failed to remove participant")
    } finally {
      setUpdatingRoles(prev => {
        const newSet = new Set(prev)
        newSet.delete(participationId)
        return newSet
      })
    }
  }

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTenantId) {
      setInviteError("No tenant selected")
      return
    }

    const token = getToken()
    if (!token) {
      setInviteError("Not authenticated")
      return
    }

    setInviteLoading(true)
    setInviteError(null)

    try {
      await inviteUserToTenant(selectedTenantId, inviteForm, token)
      // Reload participants
      await loadParticipantsForTenant(selectedTenantId)
      // Reset form and close dialog
      setInviteForm({ full_name: "", email: "", password: "", role: "Viewer" })
      setIsInviteDialogOpen(false)
    } catch (err) {
      console.error("Failed to invite user:", err)
      setInviteError(err instanceof Error ? err.message : "Failed to invite user")
    } finally {
      setInviteLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-start gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Users className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">User Management</h2>
            <p className="text-sm text-muted-foreground mt-1">Manage team members and their access permissions</p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex justify-end">
            <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" disabled={!selectedTenantId}>
                  <Plus className="h-4 w-4 mr-2" />
                  Invite User
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                  <DialogTitle>Invite User</DialogTitle>
                  <DialogDescription>
                    Add a new user to this organization. They will receive access based on the selected role.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleInviteUser}>
                  <div className="space-y-4 py-4">
                    {inviteError && (
                      <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                        <p className="text-sm text-destructive">{inviteError}</p>
                      </div>
                    )}

                    <div className="space-y-2">
                      <Label htmlFor="invite-full-name">Full Name</Label>
                      <Input
                        id="invite-full-name"
                        type="text"
                        placeholder="John Doe"
                        value={inviteForm.full_name}
                        onChange={(e) => setInviteForm({ ...inviteForm, full_name: e.target.value })}
                        required
                        disabled={inviteLoading}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="invite-email">Email</Label>
                      <Input
                        id="invite-email"
                        type="email"
                        placeholder="user@example.com"
                        value={inviteForm.email}
                        onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                        required
                        disabled={inviteLoading}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="invite-password">Password</Label>
                      <Input
                        id="invite-password"
                        type="password"
                        placeholder="Enter password"
                        value={inviteForm.password}
                        onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })}
                        required
                        disabled={inviteLoading}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="invite-role">Role</Label>
                      <Select
                        value={inviteForm.role}
                        onValueChange={(value) => setInviteForm({ ...inviteForm, role: value })}
                        disabled={inviteLoading}
                      >
                        <SelectTrigger id="invite-role">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Admin">Admin</SelectItem>
                          <SelectItem value="Finance Manager">Finance Manager</SelectItem>
                          <SelectItem value="Accountant">Accountant</SelectItem>
                          <SelectItem value="Viewer">Viewer</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsInviteDialogOpen(false)}
                      disabled={inviteLoading}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={inviteLoading}>
                      {inviteLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Inviting...
                        </>
                      ) : (
                        "Invite User"
                      )}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : participants.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p>No participants found for the selected tenant.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {participants.map((participant) => (
                <div
                  key={participant.id}
                  className="flex items-center justify-between p-4 rounded-lg border border-border bg-card hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-4 flex-1">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                      <span className="text-sm font-medium text-primary">
                        {participant.user.full_name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-foreground">{participant.user.full_name}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Mail className="h-3 w-3 text-muted-foreground" />
                        <p className="text-xs text-muted-foreground">{participant.user.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-muted-foreground" />
                        {isAdmin ? (
                          <Select
                            value={participant.role}
                            onValueChange={(value) => handleRoleChange(participant.id, value)}
                            disabled={updatingRoles.has(participant.id)}
                          >
                            <SelectTrigger className="w-[160px] h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Admin">Admin</SelectItem>
                              <SelectItem value="Finance Manager">Finance Manager</SelectItem>
                              <SelectItem value="Accountant">Accountant</SelectItem>
                              <SelectItem value="Viewer">Viewer</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="text-sm text-foreground">{participant.role}</span>
                        )}
                      </div>
                      <Badge variant={participant.user.is_active ? "default" : "secondary"}>
                        {participant.user.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-2 ml-4">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveParticipant(participant.id, participant.user.full_name)}
                        disabled={updatingRoles.has(participant.id)}
                        title="Remove user from organization"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="pt-4 border-t border-border">
            <h3 className="text-sm font-medium text-foreground mb-4">Role Permissions</h3>
            <div className="space-y-3">
              {roles.map((role) => (
                <div
                  key={role.value}
                  className="flex items-start gap-3 p-4 rounded-lg border border-border bg-muted/30"
                >
                  <Shield className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{role.label}</p>
                    <p className="text-xs text-muted-foreground mt-1">{role.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}
