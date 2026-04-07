"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2, ChevronDown, ChevronUp } from "lucide-react"
import { getContractHistory, type ContractHistoryResponse } from "@/lib/api"

interface ContractActivityLogProps {
  contractId: string
}

interface LogEntry {
  action: string
  user: string
  timestamp: string
  description: string
  comment?: string | null
}

function getStatusLabel(status: string): string {
  const statusMap: Record<string, string> = {
    NEW: "New",
    PROCESSING: "Processing",
    PENDING_FOR_APPROVAL: "Pending Approval",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    ACTIVE: "Active",
    EXPIRING_SOON: "Expiring Soon",
    EXPIRED: "Expired",
  }
  return statusMap[status] || status
}

export function ContractActivityLog({ contractId }: ContractActivityLogProps) {
  const [loading, setLoading] = useState(true)
  const [logEntries, setLogEntries] = useState<LogEntry[]>([])
  const [error, setError] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  const loadHistory = async () => {
    try {
      setLoading(true)
      setError(null)
      const history = await getContractHistory(Number(contractId))
      
      // Build log entries from history
      const entries: LogEntry[] = history.map((entry) => {
        let action: string
        let description: string
        
        // Check if comment indicates document or invoice action
        if (entry.comment) {
          if (entry.comment.startsWith("Document uploaded:")) {
            action = "Document Uploaded"
            description = entry.comment
          } else if (entry.comment.startsWith("Invoice linked:")) {
            action = "Invoice Linked"
            description = entry.comment
          } else if (entry.comment.startsWith("Invoice unlinked:")) {
            action = "Invoice Unlinked"
            description = entry.comment
          } else if (entry.old_status === null) {
            // Contract Creation
            action = "Contract Created"
            description = `Contract created with status: ${getStatusLabel(entry.new_status)}`
            if (entry.comment) {
              description += ` - ${entry.comment}`
            }
          } else if (entry.old_status !== entry.new_status) {
            // Status change - simplify for approval/rejection/activation
            if (entry.new_status === "APPROVED") {
              action = "Approved"
              description = `Contract approved`
            } else if (entry.new_status === "REJECTED") {
              action = "Rejected"
              description = `Contract rejected`
            } else if (entry.new_status === "ACTIVE") {
              action = "Contract Activated"
              description = `Contract activated`
            } else {
              action = `Status Changed: ${getStatusLabel(entry.old_status)} → ${getStatusLabel(entry.new_status)}`
              description = `Status changed from ${getStatusLabel(entry.old_status)} to ${getStatusLabel(entry.new_status)}`
            }
            if (entry.comment) {
              description += ` - ${entry.comment}`
            }
          } else {
            // Update without status change
            action = "Updated"
            description = `Contract updated (status: ${getStatusLabel(entry.new_status)})`
            if (entry.comment) {
              description += ` - ${entry.comment}`
            }
          }
        } else if (entry.old_status === null) {
          // Contract Creation
          action = "Contract Created"
          description = `Contract created with status: ${getStatusLabel(entry.new_status)}`
        } else if (entry.old_status !== entry.new_status) {
          // Status change - simplify for approval/rejection/activation
          if (entry.new_status === "APPROVED") {
            action = "Approved"
            description = `Contract approved`
          } else if (entry.new_status === "REJECTED") {
            action = "Rejected"
            description = `Contract rejected`
          } else if (entry.new_status === "ACTIVE") {
            action = "Contract Activated"
            description = `Contract activated`
          } else {
            action = `Status Changed: ${getStatusLabel(entry.old_status)} → ${getStatusLabel(entry.new_status)}`
            description = `Status changed from ${getStatusLabel(entry.old_status)} to ${getStatusLabel(entry.new_status)}`
          }
        } else {
          // Update without status change
          action = "Updated"
          description = `Contract updated (status: ${getStatusLabel(entry.new_status)})`
        }
        
        return {
          action,
          user: entry.user_name || (entry.user_id ? `User ${entry.user_id}` : "System"),
          timestamp: entry.update_date,
          description,
          comment: entry.comment,
        }
      })
      
      // Sort by timestamp (newest first)
      entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      
      // Filter out consecutive duplicate entries, keeping only the most recent one
      const filteredEntries: LogEntry[] = []
      for (let i = 0; i < entries.length; i++) {
        const current = entries[i]
        const previous = entries[i - 1]
        
        // If this is the first entry, or if it's different from the previous one, include it
        if (i === 0 || 
            current.action !== previous.action || 
            current.description !== previous.description) {
          filteredEntries.push(current)
        }
        // Otherwise, skip this entry (it's a duplicate of the previous one)
      }
      
      setLogEntries(filteredEntries)
    } catch (err) {
      console.error("Error loading contract history:", err)
      setError(err instanceof Error ? err.message : "Failed to load history")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (contractId) {
      loadHistory()
    }

    const handleContractUpdate = (event: CustomEvent) => {
      const eventContractId = event.detail?.contractId
      if (eventContractId && Number(contractId) === eventContractId) {
        loadHistory()
      }
    }

    window.addEventListener("contractUpdated", handleContractUpdate as EventListener)

    return () => {
      window.removeEventListener("contractUpdated", handleContractUpdate as EventListener)
    }
  }, [contractId])

  if (loading) {
    return (
      <Card className="p-6 gap-0">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className="p-6 gap-0">
        <p className="text-destructive text-sm">{error}</p>
      </Card>
    )
  }

  function formatTimestamp(timestamp: string) {
    const date = new Date(timestamp)
    return date.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    })
  }

  // Show only last 5 entries initially, or all if showAll is true
  const displayEntries = showAll ? logEntries : logEntries.slice(0, 5)
  const hasMoreEntries = logEntries.length > 5

  return (
    <Card className="p-6 gap-0">
      <h2 className="text-lg font-semibold text-foreground mb-4 pb-2.5 border-b">Lifecycle Log</h2>
      {logEntries.length === 0 ? (
        <div className="mt-[10px]">
          <p className="text-sm text-muted-foreground">No history available</p>
        </div>
      ) : (
        <div className="mt-[10px]">
          <div className="space-y-1">
            {displayEntries.map((entry, index) => {
            // Determine background color based on action
            const isApproved = entry.action === "Approved" || entry.action === "Contract Activated"
            const isRejected = entry.action === "Rejected"
            const bgColor = isApproved 
              ? "bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800"
              : isRejected
              ? "bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800"
              : ""
            
            return (
              <div key={index} className={`flex gap-3 py-1 px-3 rounded-lg ${bgColor || "bg-transparent"}`}>
                <div className="flex flex-col items-center">
                  <div className={`h-2 w-2 rounded-full ${isApproved ? "bg-green-500" : isRejected ? "bg-red-500" : "bg-green-500"} mt-1`}></div>
                  {index < displayEntries.length - 1 && (
                    <div className="w-px h-full bg-border min-h-[20px] mt-1"></div>
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-foreground">{entry.action}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-1">
                    {entry.user} • {formatTimestamp(entry.timestamp)}
                  </p>
                  <p className="text-sm text-muted-foreground">{entry.description}</p>
                </div>
              </div>
            )
          })}
          </div>
          {hasMoreEntries && (
            <div className="mt-0.5 flex justify-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAll(!showAll)}
                className="text-xs h-6 py-0 px-2"
              >
                {showAll ? (
                  <>
                    <ChevronUp className="h-3 w-3 mr-1" />
                    Show less
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3 w-3 mr-1" />
                    Show more ({logEntries.length - 5} more)
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}
