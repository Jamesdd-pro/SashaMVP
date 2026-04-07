"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import type React from "react"
import { Sidebar } from "@/components/sidebar"
import { getToken } from "@/lib/api"

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    setMounted(true)
    const token = getToken()
    if (!token) {
      router.push("/login")
    } else {
      setIsAuthenticated(true)
    }
  }, [router])

  // Don't render anything until mounted to avoid hydration mismatch
  if (!mounted) {
    return null
  }

  // Don't render protected content if not authenticated
  if (!isAuthenticated) {
    return null
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      {/* Sidebar is 4rem (64px) when collapsed, expands on hover */}
      <main className="flex-1 ml-16">{children}</main>
    </div>
  )
}
