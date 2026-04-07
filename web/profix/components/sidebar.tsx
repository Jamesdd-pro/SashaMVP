"use client"

import { useState, useEffect } from "react"
import { usePathname } from "next/navigation"
import Link from "next/link"
import {
  FileText,
  ShoppingCart,
  FileSignature,
  Settings,
  Building2,
  LayoutDashboard,
  TrendingUp,
  Receipt,
  ChevronRight,
  User,
  Briefcase,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getCurrentUser, getToken } from "@/lib/api"
import type { ParticipationResponse } from "@/lib/api"
import { AccountModal } from "@/components/account-modal"

const operationsItems = [
  { name: "Invoices", href: "/invoices", icon: FileText },
  { name: "Purchase Orders", href: "/purchase-orders", icon: ShoppingCart },
  { name: "Contracts", href: "/contracts", icon: FileSignature },
  { name: "Payroll", href: "/payroll", icon: Receipt },
]

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "P&L", href: "/finance/pl", icon: TrendingUp },
  { name: "Operations", icon: Briefcase, subItems: operationsItems },
  { name: "Settings", href: "/settings", icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const [isExpanded, setIsExpanded] = useState(false)
  const [expandedSection, setExpandedSection] = useState<string | null>(null)
  
  const [selectedHotel, setSelectedHotel] = useState<string | null>(null)
  const [tenants, setTenants] = useState<ParticipationResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [accountModalOpen, setAccountModalOpen] = useState(false)

  useEffect(() => {
    const loadUserTenants = async () => {
      const token = getToken()
      if (!token) {
        setLoading(false)
        return
      }

      try {
        const user = await getCurrentUser()
        setTenants(user.participations || [])
        
        if (user.participations && user.participations.length > 0) {
          const availableTenantIds = user.participations.map(p => p.tenant_id)
          const storedTenantId = localStorage.getItem("selectedTenantId")
          
          let selectedTenantId: string
          if (storedTenantId && availableTenantIds.includes(Number(storedTenantId))) {
            selectedTenantId = storedTenantId
          } else {
            selectedTenantId = String(user.participations[0].tenant_id)
            localStorage.setItem("selectedTenantId", selectedTenantId)
          }
          
          setSelectedHotel(selectedTenantId)
        }
      } catch (error) {
        console.error("Failed to load user tenants:", error)
      } finally {
        setLoading(false)
      }
    }

    loadUserTenants()
  }, [])

  const handleMouseEnter = () => {
    setIsExpanded(true)
  }

  const handleMouseLeave = () => {
    setIsExpanded(false)
    setExpandedSection(null)
  }

  return (
    <aside
      className="fixed left-0 top-0 z-40 h-screen bg-primary shadow-lg transition-all duration-300 ease-in-out overflow-hidden"
      style={{ width: isExpanded ? "16rem" : "4rem" }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="flex h-full flex-col">
        {/* Logo Area */}
        <div className={cn(
          "flex h-16 items-center border-b border-sidebar-border",
          isExpanded ? "px-3" : "justify-center"
        )}>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-accent shrink-0">
            <FileText className="h-5 w-5 text-sidebar-foreground" />
          </div>
          {isExpanded && (
            <span className="ml-3 text-lg font-semibold text-sidebar-foreground whitespace-nowrap">
              Hotel Intelligence
            </span>
          )}
        </div>

        {/* Tenant Selector */}
        <div className="border-b border-sidebar-border p-3">
          <div
            className={cn(
              "transition-opacity duration-300",
              isExpanded ? "opacity-100" : "opacity-0 pointer-events-none"
            )}
          >
            <Select 
              value={selectedHotel || ""} 
              onValueChange={(value) => {
                setSelectedHotel(value)
                localStorage.setItem("selectedTenantId", value)
                window.dispatchEvent(new CustomEvent("tenantChanged", { detail: { tenantId: Number(value) } }))
              }}
              disabled={loading || tenants.length === 0}
            >
              <SelectTrigger className="w-full bg-sidebar-accent/50 border-sidebar-border text-sidebar-foreground">
                <Building2 className="h-4 w-4 mr-2 shrink-0" />
                <SelectValue>
                  {loading 
                    ? "Loading..." 
                    : selectedHotel 
                      ? tenants.find(t => String(t.tenant_id) === selectedHotel)?.tenant_name || "Select tenant"
                      : tenants.length === 0 
                        ? "No tenants" 
                        : "Select tenant"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="z-50">
                {tenants.length > 0 ? (
                  tenants.map((participation) => (
                    <SelectItem key={participation.id} value={String(participation.tenant_id)}>
                      {participation.tenant_name}
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="no-tenants" disabled>No tenants available</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
          {!isExpanded && (
            <div className="flex justify-center">
              <Building2 className="h-5 w-5 text-sidebar-foreground" />
            </div>
          )}
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon
              const hasSubItems = "subItems" in item
              const isActive = !hasSubItems && pathname === item.href
              const isOperationsActive = hasSubItems && item.subItems?.some((sub) => pathname === sub.href)
              const isExpanding = expandedSection === item.name

              return (
                <li key={item.name}>
                  {hasSubItems ? (
                    <>
                      <div
                        className={cn(
                          "flex items-center rounded-lg py-2.5 transition-all duration-200 cursor-pointer",
                          isOperationsActive ? "bg-sidebar-accent shadow-md" : "hover:bg-sidebar-accent/50",
                          isExpanded ? "gap-3 px-3" : "justify-center px-0"
                        )}
                        onMouseEnter={() => setExpandedSection(item.name)}
                      >
                        <Icon className="h-5 w-5 flex-shrink-0 text-sidebar-foreground" />
                        {isExpanded && (
                          <>
                            <span className="text-sm font-medium text-sidebar-foreground whitespace-nowrap flex-1">
                              {item.name}
                            </span>
                            <ChevronRight
                              className={cn(
                                "h-4 w-4 text-sidebar-foreground transition-transform",
                                isExpanding ? "rotate-90" : ""
                              )}
                            />
                          </>
                        )}
                      </div>
                      {/* Sub-items */}
                      {isExpanded && isExpanding && (
                        <ul className="ml-4 mt-1 space-y-1 border-l-2 border-sidebar-border pl-4">
                          {item.subItems?.map((subItem) => {
                            const SubIcon = subItem.icon
                            const isSubActive = pathname === subItem.href

                            return (
                              <li key={subItem.name}>
                                <Link
                                  href={subItem.href}
                                  className={cn(
                                    "flex items-center gap-2 rounded-md py-2 px-2 text-sm transition-colors",
                                    isSubActive
                                      ? "bg-sidebar-accent/50 text-sidebar-foreground font-medium"
                                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/30 hover:text-sidebar-foreground"
                                  )}
                                >
                                  <SubIcon className="h-4 w-4 flex-shrink-0" />
                                  <span className="whitespace-nowrap">{subItem.name}</span>
                                </Link>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </>
                  ) : (
                    <Link
                      href={item.href!}
                      className={cn(
                        "flex items-center rounded-lg py-2.5 transition-all duration-200",
                        isActive ? "bg-sidebar-accent shadow-md" : "hover:bg-sidebar-accent/50",
                        isExpanded ? "gap-3 px-3" : "justify-center px-0"
                      )}
                    >
                      <Icon className="h-5 w-5 flex-shrink-0 text-sidebar-foreground" />
                      {isExpanded && (
                        <span className="text-sm font-medium text-sidebar-foreground whitespace-nowrap">
                          {item.name}
                        </span>
                      )}
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        </nav>

        {/* Account button */}
        <div className="border-t border-sidebar-border p-3">
          <button
            onClick={() => setAccountModalOpen(true)}
            className={cn(
              "flex w-full items-center rounded-lg py-2.5 text-sm font-medium transition-all duration-200",
              isExpanded ? "gap-3 px-3 justify-start" : "justify-center px-0",
              "text-sidebar-foreground hover:bg-sidebar-accent/50"
            )}
          >
            <User className="h-5 w-5 shrink-0" />
            {isExpanded && (
              <span className="whitespace-nowrap">Account</span>
            )}
          </button>
        </div>

        {/* Account Modal */}
        <AccountModal open={accountModalOpen} onOpenChange={setAccountModalOpen} />
      </div>
    </aside>
  )
}
