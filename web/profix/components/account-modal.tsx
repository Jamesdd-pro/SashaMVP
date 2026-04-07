"use client"

import { useState, useEffect } from "react"
import { X, User, Mail, Key, LogOut, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { getCurrentUser, changePassword, type UserResponse } from "@/lib/api"
import { useAuth } from "@/lib/auth"

interface AccountModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AccountModal({ open, onOpenChange }: AccountModalProps) {
  const [user, setUser] = useState<UserResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [changingPassword, setChangingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordSuccess, setPasswordSuccess] = useState(false)
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })
  const { handleLogout } = useAuth()

  useEffect(() => {
    if (open) {
      loadUser()
    } else {
      // Reset form when modal closes
      setShowPasswordForm(false)
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      })
      setPasswordError(null)
      setPasswordSuccess(false)
      setLoadError(null)
    }
  }, [open])

  const loadUser = async () => {
    try {
      setLoading(true)
      setLoadError(null)
      setPasswordError(null)
      const userData = await getCurrentUser()
      setUser(userData)
    } catch (error) {
      console.error("Failed to load user:", error)
      const errorMessage = error instanceof Error ? error.message : "Failed to load user information"
      setLoadError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleChangePassword = async () => {
    setPasswordError(null)
    setPasswordSuccess(false)

    // Validation
    if (!passwordData.currentPassword || !passwordData.newPassword || !passwordData.confirmPassword) {
      setPasswordError("All fields are required")
      return
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError("New passwords do not match")
      return
    }

    if (passwordData.newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters long")
      return
    }

    try {
      setChangingPassword(true)
      await changePassword({
        current_password: passwordData.currentPassword,
        new_password: passwordData.newPassword,
      })
      
      setPasswordSuccess(true)
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      })
      setTimeout(() => {
        setShowPasswordForm(false)
        setPasswordSuccess(false)
      }, 2000)
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : "Failed to change password")
    } finally {
      setChangingPassword(false)
    }
  }

  const handleLogoutClick = () => {
    handleLogout()
  }

  if (!open) return null

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 z-50 bg-black/50 transition-opacity"
        onClick={() => onOpenChange(false)}
      />
      
      {/* Modal */}
      <div
        className={cn(
          "fixed right-0 top-0 z-50 h-full w-full max-w-md bg-background shadow-lg transition-transform duration-300 ease-in-out",
          open ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Header */}
          <div className="flex items-center justify-between border-b p-6">
            <h2 className="text-lg font-semibold">Account</h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : loadError ? (
              <div className="py-8 space-y-4">
                <div className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive">
                  <p className="font-semibold mb-1">Failed to load user information</p>
                  <p>{loadError}</p>
                </div>
                <Button
                  variant="outline"
                  onClick={loadUser}
                  className="w-full"
                >
                  Retry
                </Button>
              </div>
            ) : user ? (
              <div className="space-y-6">
                {/* User Info */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                      <User className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="font-semibold">{user.full_name}</p>
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                    </div>
                  </div>

                  <Separator />

                  {/* User Details */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">Email</p>
                        <p className="text-sm font-medium">{user.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">Role</p>
                        <p className="text-sm font-medium capitalize">{user.role.toLowerCase()}</p>
                      </div>
                    </div>
                  </div>

                  {/* Participations */}
                  {user.participations && user.participations.length > 0 && (
                    <>
                      <Separator />
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-2">Projects & Permissions</p>
                        <div className="space-y-2">
                          {user.participations.map((participation) => (
                            <div
                              key={participation.id}
                              className="rounded-lg border p-3"
                            >
                              <p className="text-sm font-medium">{participation.tenant_name}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                Role: <span className="capitalize">{participation.role.toLowerCase()}</span>
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <Separator />

                {/* Change Password */}
                <div className="space-y-4">
                  {!showPasswordForm ? (
                    <Button
                      variant="outline"
                      onClick={() => setShowPasswordForm(true)}
                      className="w-full"
                    >
                      <Key className="h-4 w-4 mr-2" />
                      Change Password
                    </Button>
                  ) : (
                    <div className="space-y-4 rounded-lg border p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold">Change Password</h3>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setShowPasswordForm(false)
                            setPasswordData({
                              currentPassword: "",
                              newPassword: "",
                              confirmPassword: "",
                            })
                            setPasswordError(null)
                            setPasswordSuccess(false)
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>

                      {passwordError && (
                        <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                          {passwordError}
                        </div>
                      )}

                      {passwordSuccess && (
                        <div className="rounded-lg bg-green-500/10 p-3 text-sm text-green-600 dark:text-green-400">
                          Password changed successfully!
                        </div>
                      )}

                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="currentPassword">Current Password</Label>
                          <Input
                            id="currentPassword"
                            type="password"
                            value={passwordData.currentPassword}
                            onChange={(e) =>
                              setPasswordData({ ...passwordData, currentPassword: e.target.value })
                            }
                            placeholder="Enter current password"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="newPassword">New Password</Label>
                          <Input
                            id="newPassword"
                            type="password"
                            value={passwordData.newPassword}
                            onChange={(e) =>
                              setPasswordData({ ...passwordData, newPassword: e.target.value })
                            }
                            placeholder="Enter new password"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="confirmPassword">Confirm New Password</Label>
                          <Input
                            id="confirmPassword"
                            type="password"
                            value={passwordData.confirmPassword}
                            onChange={(e) =>
                              setPasswordData({ ...passwordData, confirmPassword: e.target.value })
                            }
                            placeholder="Confirm new password"
                          />
                        </div>

                        <Button
                          onClick={handleChangePassword}
                          disabled={changingPassword}
                          className="w-full"
                        >
                          {changingPassword ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              Changing...
                            </>
                          ) : (
                            "Change Password"
                          )}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-muted-foreground">
                Failed to load user information
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t p-6">
            <Button
              variant="destructive"
              onClick={handleLogoutClick}
              className="w-full"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}

