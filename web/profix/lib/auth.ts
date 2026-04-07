"use client"

import { useRouter } from "next/navigation"
import { saveTokens, removeTokens, getToken, login, signup, createTenant, type LoginRequest, type SignUpRequest, type CreateTenantRequest } from "./api"

export function useAuth() {
  const router = useRouter()
  
  // Navigate helper that works outside components too
  const navigate = (path: string) => {
    if (typeof window !== "undefined") {
      router.push(path)
    }
  }

  const handleLogin = async (credentials: LoginRequest) => {
    try {
      const response = await login(credentials)
      saveTokens(response.access_token, response.refresh_token)
      navigate("/dashboard")
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Login failed",
      }
    }
  }

  const handleSignup = async (userData: SignUpRequest) => {
    try {
      await signup(userData)
      // After successful signup, automatically log in
      const loginResponse = await login({
        username: userData.email,
        password: userData.password,
      })
      saveTokens(loginResponse.access_token, loginResponse.refresh_token)
      navigate("/onboarding")
      return { success: true }
    } catch (error) {
      // Better error handling
      let errorMessage = "Signup failed"
      if (error instanceof Error) {
        errorMessage = error.message
      } else if (typeof error === 'string') {
        errorMessage = error
      } else if (error && typeof error === 'object' && 'message' in error) {
        errorMessage = String(error.message)
      }
      return {
        success: false,
        error: errorMessage,
      }
    }
  }

  const handleLogout = () => {
    removeTokens()
    navigate("/login")
  }

  const handleCreateTenant = async (tenantData: CreateTenantRequest) => {
    try {
      const token = getToken()
      if (!token) {
        return {
          success: false,
          error: "Not authenticated",
        }
      }
      const tenant = await createTenant(tenantData, token)
      
      // После создания tenant, устанавливаем его как выбранный
      // и обновляем информацию о пользователе для получения актуальных participations
      if (tenant && tenant.id) {
        localStorage.setItem("selectedTenantId", String(tenant.id))
        // Уведомляем другие компоненты об изменении tenant
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("tenantChanged", { detail: { tenantId: tenant.id } }))
        }
      }
      
      return { success: true }
    } catch (error) {
      let errorMessage = "Failed to create tenant"
      if (error instanceof Error) {
        errorMessage = error.message
      } else if (typeof error === 'string') {
        errorMessage = error
      } else if (error && typeof error === 'object' && 'message' in error) {
        errorMessage = String(error.message)
      }
      return {
        success: false,
        error: errorMessage,
      }
    }
  }

  const isAuthenticated = () => {
    return getToken() !== null
  }

  return {
    handleLogin,
    handleSignup,
    handleLogout,
    handleCreateTenant,
    isAuthenticated,
    getToken,
  }
}

