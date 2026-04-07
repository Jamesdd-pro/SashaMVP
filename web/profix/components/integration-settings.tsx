"use client"

import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Mail, Plus, Trash2, CheckCircle, Loader2, AlertCircle, Info } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  getEmailMappings,
  createEmailMapping,
  deleteEmailMapping,
  EmailMappingResponse,
} from "@/lib/api"

interface IntegrationSettingsProps {
  tenantId: number
}

export function IntegrationSettings({ tenantId }: IntegrationSettingsProps) {
  const [emailMappings, setEmailMappings] = useState<EmailMappingResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Form state
  const [newEmail, setNewEmail] = useState("")
  const [newDescription, setNewDescription] = useState("")
  const [isAdding, setIsAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  
  // Delete state
  const [deletingId, setDeletingId] = useState<number | null>(null)

  // System inbox email (from config)
  const systemInboxEmail = "Invoices@myprofix.ai"

  useEffect(() => {
    loadEmailMappings()
  }, [tenantId])

  const loadEmailMappings = async () => {
    try {
      setLoading(true)
      setError(null)
      const mappings = await getEmailMappings(tenantId)
      setEmailMappings(mappings)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load email mappings")
    } finally {
      setLoading(false)
    }
  }

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!newEmail.trim()) {
      setAddError("Please enter an email address")
      return
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(newEmail.trim())) {
      setAddError("Please enter a valid email address")
      return
    }

    try {
      setIsAdding(true)
      setAddError(null)
      
      const response = await createEmailMapping(tenantId, {
        sender_email: newEmail.trim(),
        description: newDescription.trim() || null,
      })
      
      // Add to list
      setEmailMappings([...emailMappings, response.mapping])
      
      // Clear form
      setNewEmail("")
      setNewDescription("")
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Failed to add email mapping")
    } finally {
      setIsAdding(false)
    }
  }

  const handleDeleteEmail = async (mappingId: number) => {
    try {
      setDeletingId(mappingId)
      await deleteEmailMapping(tenantId, mappingId)
      setEmailMappings(emailMappings.filter(m => m.id !== mappingId))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete email mapping")
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Email Integration */}
      <Card className="p-6">
        <div className="flex items-start gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Mail className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">Email Integration</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Configure sender email addresses to automatically route invoices to this tenant
            </p>
          </div>
        </div>

        <div className="space-y-6">
          {/* System Inbox Info */}
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              Forward invoices to <strong className="font-mono">{systemInboxEmail}</strong> and they will be automatically processed and assigned to the tenant based on the sender&apos;s email address.
            </AlertDescription>
          </Alert>

          {/* Add New Email Mapping Form */}
          <form onSubmit={handleAddEmail} className="space-y-4 p-4 rounded-lg border border-border bg-muted/30">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sender-email">Sender Email Address</Label>
                <Input
                  id="sender-email"
                  type="email"
                  placeholder="vendor@example.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  disabled={isAdding}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description (optional)</Label>
                <Input
                  id="description"
                  placeholder="e.g., Supplier ABC"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  disabled={isAdding}
                />
              </div>
            </div>
            
            {addError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{addError}</AlertDescription>
              </Alert>
            )}
            
            <Button type="submit" disabled={isAdding}>
              {isAdding ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Email Mapping
                </>
              )}
            </Button>
          </form>

          {/* Email Mappings List */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <Label className="text-base">Registered Sender Emails</Label>
              <Badge variant="secondary">{emailMappings.length} mapping(s)</Badge>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : error ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : emailMappings.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Mail className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No email mappings configured yet.</p>
                <p className="text-sm mt-1">Add sender email addresses above to automatically route invoices to this tenant.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {emailMappings.map((mapping) => (
                  <div
                    key={mapping.id}
                    className="flex items-center justify-between p-4 rounded-lg border border-border bg-card"
                  >
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium text-foreground">{mapping.sender_email}</p>
                        {mapping.description && (
                          <p className="text-xs text-muted-foreground mt-0.5">{mapping.description}</p>
                        )}
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="default" className="text-xs">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Active
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteEmail(mapping.id)}
                      disabled={deletingId === mapping.id}
                    >
                      {deletingId === mapping.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4 text-destructive" />
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
