// API configuration
// Use environment variable, or detect if we're on the same domain (use relative path)
// or fallback to localhost for development
function getApiBaseUrl(): string {
  // If explicitly set in environment, use it (but ensure HTTPS in production)
  if (process.env.NEXT_PUBLIC_API_URL) {
    let apiUrl = process.env.NEXT_PUBLIC_API_URL
    
    // Always convert http:// to https:// for production domain (myprofix.ai)
    // This prevents Mixed Content errors
    if (apiUrl.includes("myprofix.ai") && apiUrl.startsWith("http://")) {
      apiUrl = apiUrl.replace("http://", "https://")
    }
    
    // If running in browser on production (HTTPS), ensure API URL uses HTTPS
    if (typeof window !== "undefined") {
      const isProduction = window.location.protocol === "https:"
      const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" || window.location.hostname === "0.0.0.0"
      
      // Convert http:// to https:// for production environments
      if (isProduction && !isLocalhost && apiUrl.startsWith("http://")) {
        apiUrl = apiUrl.replace("http://", "https://")
      }
    }
    
    return apiUrl
  }
  
  // If running in browser, check if we're on production domain
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname
    // If localhost or development (0.0.0.0), use explicit backend URL
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "0.0.0.0") {
      return "http://localhost:8001"
    }
    // For production, use same origin (nginx will proxy /api/ to backend)
    return ""
  }
  
  // Default to localhost for development
  return "http://localhost:8001"
}

// Helper function to build API URL with automatic HTTPS conversion
export function buildApiUrl(path: string): string {
  let baseUrl = getApiBaseUrl()
  
  // Final safety check: if we're in browser on HTTPS, ensure baseUrl is HTTPS
  if (typeof window !== "undefined" && window.location.protocol === "https:") {
    const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" || window.location.hostname === "0.0.0.0"
    if (!isLocalhost && baseUrl.startsWith("http://")) {
      baseUrl = baseUrl.replace("http://", "https://")
    }
  }
  
  if (baseUrl) {
    // Ensure path starts with / if baseUrl doesn't end with /
    const finalPath = path.startsWith("/") ? path : `/${path}`
    return `${baseUrl}${finalPath}`
  }
  return path
}

export interface LoginRequest {
  username: string
  password: string
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface ParticipationResponse {
  id: number
  tenant_id: number
  tenant_name: string
  role: string
}

export interface UserResponse {
  id: number
  email: string
  full_name: string
  role: string
  is_active: boolean
  participations: ParticipationResponse[]
}

export interface SignUpRequest {
  full_name: string
  email: string
  password: string
}

export interface SignUpResponse {
  message: string
  status_code: number
}

export interface CreateTenantRequest {
  name: string
}

export interface TenantResponse {
  id: number
  name: string
  is_active: boolean
}

// Auth API functions
export async function login(credentials: LoginRequest): Promise<TokenResponse> {
  // OAuth2PasswordRequestForm expects application/x-www-form-urlencoded
  const formData = new URLSearchParams()
  formData.append("username", credentials.username)
  formData.append("password", credentials.password)

  const response = await fetch(buildApiUrl("/api/auth/login"), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    credentials: "include",
    body: formData,
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Login failed" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function signup(userData: SignUpRequest): Promise<SignUpResponse> {
  const response = await fetch(buildApiUrl("/api/auth/signup"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(userData),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Signup failed" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function refreshToken(refreshTokenValue: string): Promise<TokenResponse> {
  const response = await fetch(buildApiUrl("/api/auth/refresh"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({ refresh_token: refreshTokenValue }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to refresh token" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

// Helper function to make authenticated requests with automatic token refresh
export async function authenticatedFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = getToken()
  if (!token) {
    removeTokens()
    if (typeof window !== "undefined") {
      window.location.href = "/login"
    }
    throw new Error("Not authenticated")
  }

  // Ensure URL uses HTTPS if we're on HTTPS page (prevent Mixed Content)
  let finalUrl = url
  if (typeof window !== "undefined" && window.location.protocol === "https:") {
    const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" || window.location.hostname === "0.0.0.0"
    if (!isLocalhost && finalUrl.startsWith("http://")) {
      finalUrl = finalUrl.replace("http://", "https://")
    }
  }

  try {
    const response = await fetch(finalUrl, {
      ...options,
      credentials: "include",
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    })

    // If 401, try to refresh token
    if (response.status === 401) {
      const refreshTokenValue = getRefreshToken()
      if (refreshTokenValue) {
        try {
          const newTokens = await refreshToken(refreshTokenValue)
          saveTokens(newTokens.access_token, newTokens.refresh_token)
          
          // Retry the original request with new token
          try {
            const retryResponse = await fetch(finalUrl, {
              ...options,
              credentials: "include",
              headers: {
                ...options.headers,
                Authorization: `Bearer ${newTokens.access_token}`,
              },
            })
            return retryResponse
          } catch (retryError) {
            // Handle network errors in retry
            if (retryError instanceof TypeError && retryError.message === "Failed to fetch") {
              throw new Error("Network error: Unable to connect to the server. Please check your internet connection and try again.")
            }
            throw retryError
          }
        } catch (refreshError) {
          // Refresh failed, redirect to login
          removeTokens()
          if (typeof window !== "undefined") {
            window.location.href = "/login"
          }
          throw refreshError
        }
      } else {
        // No refresh token, redirect to login
        removeTokens()
        if (typeof window !== "undefined") {
          window.location.href = "/login"
        }
        throw new Error("Not authenticated")
      }
    }

    return response
  } catch (error) {
    // Handle network errors (Failed to fetch, CORS, etc.)
    if (error instanceof TypeError && error.message === "Failed to fetch") {
      throw new Error("Network error: Unable to connect to the server. Please check your internet connection and try again.")
    }
    // Re-throw other errors
    throw error
  }
}

export async function getCurrentUser(): Promise<UserResponse> {
  const response = await authenticatedFetch(buildApiUrl("/api/auth/me"), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get user" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export interface ChangePasswordRequest {
  current_password: string
  new_password: string
}

export interface ChangePasswordResponse {
  message: string
  status_code: number
}

export async function changePassword(
  passwordData: ChangePasswordRequest
): Promise<ChangePasswordResponse> {
  const response = await authenticatedFetch(buildApiUrl("/api/auth/change-password"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(passwordData),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to change password" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

// Token management
export function saveTokens(accessToken: string, refreshToken: string): void {
  if (typeof window !== "undefined") {
    localStorage.setItem("auth_token", accessToken)
    localStorage.setItem("refresh_token", refreshToken)
  }
}

export function getToken(): string | null {
  if (typeof window !== "undefined") {
    return localStorage.getItem("auth_token")
  }
  return null
}

export function getRefreshToken(): string | null {
  if (typeof window !== "undefined") {
    return localStorage.getItem("refresh_token")
  }
  return null
}

export function removeTokens(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem("auth_token")
    localStorage.removeItem("refresh_token")
  }
}

// Legacy function for backward compatibility
export function saveToken(token: string): void {
  saveTokens(token, "")
}

// Legacy function for backward compatibility
export function removeToken(): void {
  removeTokens()
}

// Tenant API functions
export async function createTenant(tenantData: CreateTenantRequest, token: string): Promise<TenantResponse> {
  const response = await authenticatedFetch(buildApiUrl("/api/tenants/"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(tenantData),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to create tenant" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export interface ParticipantUserResponse {
  id: number
  full_name: string
  email: string
  role: string
  is_active: boolean
}

export interface ParticipantResponse {
  id: number
  tenant_id: number
  user_id: number
  role: string
  user: ParticipantUserResponse
}

export async function getTenantParticipants(tenantId: number, token: string): Promise<ParticipantResponse[]> {
  const response = await authenticatedFetch(buildApiUrl(`/api/tenants/${tenantId}/participants`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get participants" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export interface InviteUserRequest {
  full_name: string
  email: string
  password: string
  role: string
}

export interface InviteUserResponse {
  message: string
  status_code: number
  participant: ParticipantResponse
}

export async function inviteUserToTenant(
  tenantId: number,
  userData: InviteUserRequest,
  token: string
): Promise<InviteUserResponse> {
  const response = await authenticatedFetch(buildApiUrl(`/api/tenants/${tenantId}/participants`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(userData),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to invite user" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export interface UpdateParticipantRoleRequest {
  role: string
}

export interface UpdateParticipantRoleResponse {
  message: string
  status_code: number
  participant: ParticipantResponse
}

export async function updateParticipantRole(
  tenantId: number,
  participationId: number,
  role: string,
  token: string
): Promise<UpdateParticipantRoleResponse> {
  const response = await authenticatedFetch(buildApiUrl(`/api/tenants/${tenantId}/participants/${participationId}`), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ role }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to update role" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function removeParticipant(
	tenantId: number,
	participationId: number,
	token: string
): Promise<void> {
  const response = await authenticatedFetch(buildApiUrl(`/api/tenants/${tenantId}/participants/${participationId}`), {
    method: "DELETE",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to remove participant" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }
}

// Invoice API functions
export interface InvoiceFileResponse {
  id: number
  invoice_id: number
  file_url: string
  file_type: string
  source: string
  created_at: string
}

export interface InvoiceResponse {
  id: number
  supplier_name: string
  invoice_date: string
  total_amount: number
  vat_amount: number | null
  currency: string
  status: "NEW" | "PROCESSING" | "REVIEW" | "APPROVED" | "REJECTED" | "PAID" | "FAILED"
  usali_categories_summary: string[] | null
  classification_confidence: number | null
  ai_reasoning_summary: string | null
  uploaded_by: number | null
  tenant_id: number
  created_at: string
  updated_at: string
  files: InvoiceFileResponse[]
}

export async function getInvoices(tenantId: number): Promise<InvoiceResponse[]> {
  const response = await authenticatedFetch(buildApiUrl(`/api/invoices/?tenant_id=${tenantId}`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get invoices" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export interface UpdateInvoiceRequest {
	supplier_name: string
	invoice_date: string
	total_amount: number
	vat_amount?: number | null
	currency?: string
}

export async function getInvoice(invoiceId: number): Promise<InvoiceResponse> {
  const response = await authenticatedFetch(buildApiUrl(`/api/invoices/${invoiceId}`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get invoice" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function updateInvoice(invoiceId: number, invoice: UpdateInvoiceRequest): Promise<InvoiceResponse> {
  const response = await authenticatedFetch(buildApiUrl(`/api/invoices/${invoiceId}`), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(invoice),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to update invoice" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function updateInvoiceStatus(invoiceId: number, status: string): Promise<InvoiceResponse> {
  const response = await authenticatedFetch(buildApiUrl(`/api/invoices/${invoiceId}/status`), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to update invoice status" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function deleteInvoice(invoiceId: number): Promise<void> {
  const response = await authenticatedFetch(buildApiUrl(`/api/invoices/${invoiceId}`), {
    method: "DELETE",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to delete invoice" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }
}

export interface InvoiceEventResponse {
	id: number
	invoice_id: number
	event_type: "UPLOADED" | "UPDATED" | "VERIFIED" | "REJECTED" | "PAID" | "STATUS_CHANGED"
	user_id: number | null
	user_name: string | null
	description: string | null
	event_metadata: Record<string, any> | null
	created_at: string
}

export async function getInvoiceEvents(invoiceId: number): Promise<InvoiceEventResponse[]> {
	console.log(`[API] Fetching events for invoice ${invoiceId}`)
	const url = buildApiUrl(`/api/invoices/${invoiceId}/events`)
	console.log(`[API] Request URL: ${url}`)
	
	const response = await authenticatedFetch(url, {
		method: "GET",
	})

	console.log(`[API] Response status: ${response.status}`)

	if (!response.ok) {
		const error = await response.json().catch(() => ({ detail: "Failed to get invoice events" }))
		console.error(`[API] Error fetching events:`, error)
		throw new Error(error.detail || `HTTP error! status: ${response.status}`)
	}

	const data = await response.json()
	console.log(`[API] Received ${data.length} events for invoice ${invoiceId}`, data)
	return data
}

export interface InvoiceLineResponse {
	id: number
	invoice_id: number
	description: string
	quantity: number
	unit_price: number
	total_amount: number
	vat_rate: number | null
	referencia: string | null
	discount: number | null
	usali_category: string | null
	expense_account: string | null
	department: string | null
	tenant_usali_category_id: number | null
	tenant_usali_category_name: string | null
	tenant_usali_category_category: string | null
	ai_confidence: number | null
	ai_reasoning: string | null
}

export interface CreateInvoiceLineRequest {
	description: string
	quantity?: number
	unit_price: number
	total_amount?: number
	vat_rate?: number | null
	referencia?: string | null
	discount?: number | null
	usali_category?: string | null
	expense_account?: string | null
	department?: string | null
	tenant_usali_category_id?: number | null
	ai_confidence?: number | null
	ai_reasoning?: string | null
}

export interface UpdateInvoiceLineRequest {
	id: number
	description: string
	quantity: number
	unit_price: number
	total_amount?: number
	vat_rate?: number | null
	referencia?: string | null
	discount?: number | null
	usali_category?: string | null
	expense_account?: string | null
	department?: string | null
	tenant_usali_category_id?: number | null
	ai_confidence?: number | null
	ai_reasoning?: string | null
}

export async function getInvoiceLines(invoiceId: number): Promise<InvoiceLineResponse[]> {
	const response = await authenticatedFetch(buildApiUrl(`/api/invoices/${invoiceId}/lines`), {
		method: "GET",
	})

	if (!response.ok) {
		const error = await response.json().catch(() => ({ detail: "Failed to get invoice lines" }))
		throw new Error(error.detail || `HTTP error! status: ${response.status}`)
	}

	return response.json()
}

export async function createInvoiceLine(invoiceId: number, line: CreateInvoiceLineRequest): Promise<InvoiceLineResponse> {
	const response = await authenticatedFetch(buildApiUrl(`/api/invoices/${invoiceId}/lines`), {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
		},
		body: JSON.stringify(line),
	})

	if (!response.ok) {
		const error = await response.json().catch(() => ({ detail: "Failed to create invoice line" }))
		throw new Error(error.detail || `HTTP error! status: ${response.status}`)
	}

	return response.json()
}

export async function updateInvoiceLine(invoiceId: number, lineId: number, line: UpdateInvoiceLineRequest): Promise<InvoiceLineResponse> {
	const response = await authenticatedFetch(buildApiUrl(`/api/invoices/${invoiceId}/lines/${lineId}`), {
		method: "PUT",
		headers: {
			"Content-Type": "application/json",
		},
		body: JSON.stringify(line),
	})

	if (!response.ok) {
		const error = await response.json().catch(() => ({ detail: "Failed to update invoice line" }))
		throw new Error(error.detail || `HTTP error! status: ${response.status}`)
	}

	return response.json()
}

export async function deleteInvoiceLine(invoiceId: number, lineId: number): Promise<void> {
  const response = await authenticatedFetch(buildApiUrl(`/api/invoices/${invoiceId}/lines/${lineId}`), {
    method: "DELETE",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to delete invoice line" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }
}

export interface InvoiceLinkedPurchaseOrderResponse {
  id: number
  purchase_order_id: number
  invoice_id: number
  match_percentage: number | null
  linked_date: string
  po_number: string
  order_date: string
  total_amount: number
  currency: string
  status: string
}

export interface InvoiceLinkedContractResponse {
  id: number
  contract_id: number
  invoice_id: number
  match_percentage: number | null
  linked_date: string
  vendor: string
  amount: string
  billing_frequency: string
  status: string
  contract_start_date: string
  contract_end_date: string
}

export async function getInvoiceLinkedPurchaseOrders(invoiceId: number): Promise<InvoiceLinkedPurchaseOrderResponse[]> {
  const response = await authenticatedFetch(buildApiUrl(`/api/invoices/${invoiceId}/linked-purchase-orders`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get linked purchase orders" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function getInvoiceLinkedContracts(invoiceId: number): Promise<InvoiceLinkedContractResponse[]> {
  const response = await authenticatedFetch(buildApiUrl(`/api/invoices/${invoiceId}/linked-contracts`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get linked contracts" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export interface InvoiceStatsResponse {
	total_invoices: number
	verified_invoices: number
	pending_review_invoices: number
	needing_attention_invoices: number
}

export async function getInvoiceStats(tenantId: number): Promise<InvoiceStatsResponse> {
	const response = await authenticatedFetch(buildApiUrl(`/api/invoices/stats?tenant_id=${tenantId}`), {
		method: "GET",
	})

	if (!response.ok) {
		const error = await response.json().catch(() => ({ detail: "Failed to get invoice stats" }))
		throw new Error(error.detail || `HTTP error! status: ${response.status}`)
	}

	return response.json()
}

export interface AvailableMonthResponse {
	year: number
	month: number
	value: string
	label: string
}

export async function getAvailableMonths(tenantId: number): Promise<AvailableMonthResponse[]> {
	const response = await authenticatedFetch(buildApiUrl(`/api/invoices/available-months?tenant_id=${tenantId}`), {
		method: "GET",
	})

	if (!response.ok) {
		const error = await response.json().catch(() => ({ detail: "Failed to get available months" }))
		throw new Error(error.detail || `HTTP error! status: ${response.status}`)
	}

	return response.json()
}

export async function downloadInvoiceFile(fileUrl: string, fileName?: string): Promise<void> {
  let fullUrl = fileUrl.startsWith("http") ? fileUrl : buildApiUrl(fileUrl)
  
  // Ensure HTTPS in production (convert http:// to https://)
  if (typeof window !== "undefined") {
    const isProduction = window.location.protocol === "https:"
    const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" || window.location.hostname === "0.0.0.0"
    
    if (isProduction && !isLocalhost && fullUrl.startsWith("http://")) {
      fullUrl = fullUrl.replace("http://", "https://")
    }
  }
  
  const response = await authenticatedFetch(fullUrl, {
    method: "GET",
  })

  if (!response.ok) {
    throw new Error(`Failed to download file: ${response.statusText}`)
  }

  // Получаем blob из ответа
  const blob = await response.blob()
  
  // Определяем имя файла из Content-Disposition или используем переданное
  let downloadFileName = fileName
  const contentDisposition = response.headers.get("Content-Disposition")
  if (contentDisposition) {
    const fileNameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/)
    if (fileNameMatch && fileNameMatch[1]) {
      downloadFileName = fileNameMatch[1].replace(/['"]/g, "")
    }
  }
  
  // Если имя файла не определено, используем имя из URL
  if (!downloadFileName) {
    const urlParts = fileUrl.split("/")
    downloadFileName = urlParts[urlParts.length - 1] || "invoice.pdf"
  }

  // Создаем временную ссылку для скачивания
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = downloadFileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// USALI Categories API functions
export interface USALICategoryResponse {
  id: number
  expense_name: string
  category: string
  cost_type: string
}

export interface CategorySummaryResponse {
  category: string
  subcategories_count: number
}

export interface UpdateUSALICategoryRequest {
  expense_name: string
  category: string
  cost_type: string
}

export interface CreateCategoryRequest {
  category: string
  expense_name: string
  cost_type?: string
}

export interface CreateSubcategoryRequest {
  expense_name: string
  cost_type?: string
}

export interface UpdateCategoryNameRequest {
  new_category_name: string
}

export async function getCategories(tenantId: number): Promise<CategorySummaryResponse[]> {
  const response = await authenticatedFetch(buildApiUrl(`/api/usali/categories?tenant_id=${tenantId}`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get categories" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function getSubcategories(categoryName: string, tenantId: number): Promise<USALICategoryResponse[]> {
  const encodedName = encodeURIComponent(categoryName)
  const response = await authenticatedFetch(buildApiUrl(`/api/usali/categories/${encodedName}/subcategories?tenant_id=${tenantId}`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get subcategories" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

// Custom error class for validation errors (409 Conflict)
export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ValidationError"
  }
}

export async function createCategory(category: CreateCategoryRequest, tenantId: number): Promise<USALICategoryResponse> {
  const response = await authenticatedFetch(buildApiUrl(`/api/usali/categories?tenant_id=${tenantId}`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(category),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to create category" }))
    const errorMessage = error.detail || `HTTP error! status: ${response.status}`
    // 409 Conflict is a validation error, not a system error
    if (response.status === 409) {
      throw new ValidationError(errorMessage)
    }
    throw new Error(errorMessage)
  }

  return response.json()
}

export async function createSubcategory(
  categoryName: string,
  subcategory: CreateSubcategoryRequest,
  tenantId: number
): Promise<USALICategoryResponse> {
  const encodedName = encodeURIComponent(categoryName)
  const response = await authenticatedFetch(buildApiUrl(`/api/usali/categories/${encodedName}/subcategories?tenant_id=${tenantId}`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(subcategory),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to create subcategory" }))
    const errorMessage = error.detail || `HTTP error! status: ${response.status}`
    // 409 Conflict is a validation error, not a system error
    if (response.status === 409) {
      throw new ValidationError(errorMessage)
    }
    throw new Error(errorMessage)
  }

  return response.json()
}

export async function updateCategoryName(
  categoryName: string,
  newName: string,
  tenantId: number
): Promise<{ success: boolean; message: string }> {
  const encodedName = encodeURIComponent(categoryName)
  const response = await authenticatedFetch(buildApiUrl(`/api/usali/categories/${encodedName}/name?tenant_id=${tenantId}`), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ new_category_name: newName }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to update category name" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function updateUSALICategory(
  categoryId: number,
  category: UpdateUSALICategoryRequest,
  tenantId: number
): Promise<USALICategoryResponse> {
  const response = await authenticatedFetch(buildApiUrl(`/api/usali/categories/${categoryId}?tenant_id=${tenantId}`), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(category),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to update USALI category" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function deleteSubcategory(
  categoryId: number,
  tenantId: number
): Promise<{ success: boolean; message: string }> {
  const response = await authenticatedFetch(buildApiUrl(`/api/usali/categories/${categoryId}?tenant_id=${tenantId}`), {
    method: "DELETE",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to delete subcategory" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function deleteCategory(
  categoryName: string,
  tenantId: number
): Promise<{ success: boolean; message: string }> {
  const encodedName = encodeURIComponent(categoryName)
  const response = await authenticatedFetch(buildApiUrl(`/api/usali/categories/${encodedName}/all?tenant_id=${tenantId}`), {
    method: "DELETE",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to delete category" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

// Tenant Features
export async function getTenantFeatures(tenantId: number): Promise<string[]> {
  const response = await authenticatedFetch(buildApiUrl(`/api/tenants/${tenantId}/features`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get tenant features" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export interface JoinDemoHotelResponse {
  message: string
  tenant_id: number
  tenant_name: string
}

export async function joinDemoHotel(): Promise<JoinDemoHotelResponse> {
  const response = await authenticatedFetch(buildApiUrl("/api/tenants/demo-hotel/join"), {
    method: "POST",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to join Demo Hotel" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

// Purchase Orders
export interface CreatePurchaseOrderRequest {
  po_number?: string  // Optional - will be auto-generated if not provided
  sn_number?: string
  order_date: string
  total_amount: number
  currency?: string
  items?: any
  notes?: string
  status?: "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED"
  // Vendor information (stored directly)
  vendor_name?: string
  vendor_contact_name?: string
  vendor_email?: string
  vendor_phone?: string
  vendor_address?: string
  // Ship-to information (stored directly)
  ship_to_name?: string
  ship_to_street_address?: string
  ship_to_city?: string
  ship_to_state?: string
  ship_to_postal_code?: string
  ship_to_country?: string
  ship_to_contact_name?: string
  ship_to_contact_phone?: string
  ship_to_department?: string
  category?: string
}

export interface AddressPresetResponse {
  id: number
  name: string
  company_name?: string
  street_address?: string
  city?: string
  state?: string
  postal_code?: string
  country?: string
  contact_name?: string
  contact_phone?: string
  department?: string
  tenant_id: number
  created_at: string
  updated_at: string
}

export interface PurchaseOrderResponse {
  id: number
  po_number: string
  sn_number?: string
  order_date: string
  total_amount: number
  currency: string
  items?: any
  notes?: string
  status: "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED"
  tenant_id: number
  category?: string
  // Vendor information (stored directly)
  vendor_name?: string
  vendor_contact_name?: string
  vendor_email?: string
  vendor_phone?: string
  vendor_address?: string
  // Ship-to information (stored directly)
  ship_to_name?: string
  ship_to_street_address?: string
  ship_to_city?: string
  ship_to_state?: string
  ship_to_postal_code?: string
  ship_to_country?: string
  ship_to_contact_name?: string
  ship_to_contact_phone?: string
  ship_to_department?: string
  created_by?: number
  created_at: string
  updated_at: string
}

export async function createPurchaseOrder(
  tenantId: number,
  purchaseOrder: CreatePurchaseOrderRequest
): Promise<PurchaseOrderResponse> {
  const url = new URL(buildApiUrl("/api/purchase-orders/"), window.location.origin)
  url.searchParams.append("tenant_id", tenantId.toString())

  console.log("[API] Creating purchase order:", { url: url.toString(), purchaseOrder })

  const response = await authenticatedFetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(purchaseOrder),
  })

  if (!response.ok) {
    const errorText = await response.text()
    let error: any
    try {
      error = JSON.parse(errorText)
    } catch {
      error = { detail: errorText || `HTTP error! status: ${response.status}` }
    }
    console.error("[API] Error creating purchase order:", error)
    
    // Extract error message, ensuring it's always a string
    let errorMessage: string
    if (error?.detail) {
      errorMessage = typeof error.detail === 'string' ? error.detail : JSON.stringify(error.detail)
    } else if (error?.message) {
      errorMessage = typeof error.message === 'string' ? error.message : JSON.stringify(error.message)
    } else if (errorText) {
      errorMessage = errorText
    } else {
      errorMessage = `HTTP error! status: ${response.status}`
    }
    
    throw new Error(errorMessage)
  }

  const result = await response.json()
  console.log("[API] Purchase order created successfully:", result)
  return result
}

export async function getPurchaseOrders(tenantId: number): Promise<PurchaseOrderResponse[]> {
  const url = new URL(buildApiUrl("/api/purchase-orders/"), window.location.origin)
  url.searchParams.append("tenant_id", tenantId.toString())

  const response = await authenticatedFetch(url.toString(), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get purchase orders" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function getPurchaseOrder(purchaseOrderId: number): Promise<PurchaseOrderResponse> {
  const url = new URL(buildApiUrl(`/api/purchase-orders/${purchaseOrderId}`), window.location.origin)

  const response = await authenticatedFetch(url.toString(), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get purchase order" }))
    const errorMessage = error.detail || `HTTP error! status: ${response.status}`
    const enhancedError = new Error(errorMessage) as Error & { status?: number }
    enhancedError.status = response.status
    throw enhancedError
  }

  return response.json()
}

export interface UpdatePurchaseOrderRequest {
  po_number?: string
  sn_number?: string
  order_date?: string
  total_amount?: number
  currency?: string
  items?: any
  notes?: string
  status?: "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED"
  category?: string
  vendor_name?: string
  vendor_contact_name?: string
  vendor_email?: string
  vendor_phone?: string
  vendor_address?: string
  ship_to_name?: string
  ship_to_street_address?: string
  ship_to_city?: string
  ship_to_state?: string
  ship_to_postal_code?: string
  ship_to_country?: string
  ship_to_contact_name?: string
  ship_to_contact_phone?: string
  ship_to_department?: string
}

export async function updatePurchaseOrder(
  purchaseOrderId: number,
  purchaseOrder: UpdatePurchaseOrderRequest
): Promise<PurchaseOrderResponse> {
  const url = new URL(buildApiUrl(`/api/purchase-orders/${purchaseOrderId}`), window.location.origin)

  console.log("[API] Updating purchase order:", { url: url.toString(), purchaseOrder })

  const response = await authenticatedFetch(url.toString(), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(purchaseOrder),
  })

  if (!response.ok) {
    const errorText = await response.text()
    let error: any
    try {
      error = JSON.parse(errorText)
    } catch {
      error = { detail: errorText || `HTTP error! status: ${response.status}` }
    }
    console.error("[API] Error updating purchase order:", error)
    const errorMessage = error?.detail || error?.message || errorText || `HTTP error! status: ${response.status}`
    throw new Error(errorMessage)
  }

  const result = await response.json()
  console.log("[API] Purchase order updated successfully:", result)
  return result
}

export interface PurchaseOrderHistoryResponse {
  id: number
  purchase_order_id: number
  old_status: "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | null
  new_status: "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED"
  user_id: number | null
  user_name: string | null
  comment: string | null
  update_date: string
}

export async function getPurchaseOrderHistory(purchaseOrderId: number): Promise<PurchaseOrderHistoryResponse[]> {
  const url = new URL(buildApiUrl(`/api/purchase-orders/${purchaseOrderId}/history`), window.location.origin)

  console.log("[API] Getting purchase order history:", url.toString())

  const response = await authenticatedFetch(url.toString(), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get purchase order history" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export interface ApproveRejectPurchaseOrderRequest {
  comment?: string
}

export async function approvePurchaseOrder(
  purchaseOrderId: number,
  request: ApproveRejectPurchaseOrderRequest
): Promise<PurchaseOrderResponse> {
  const url = new URL(buildApiUrl(`/api/purchase-orders/${purchaseOrderId}/approve`), window.location.origin)

  console.log("[API] Approving purchase order:", url.toString(), request)

  const response = await authenticatedFetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to approve purchase order" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function rejectPurchaseOrder(
  purchaseOrderId: number,
  request: ApproveRejectPurchaseOrderRequest
): Promise<PurchaseOrderResponse> {
  const url = new URL(buildApiUrl(`/api/purchase-orders/${purchaseOrderId}/reject`), window.location.origin)

  console.log("[API] Rejecting purchase order:", url.toString(), request)

  const response = await authenticatedFetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to reject purchase order" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function deletePurchaseOrder(purchaseOrderId: number): Promise<void> {
  const url = new URL(buildApiUrl(`/api/purchase-orders/${purchaseOrderId}`), window.location.origin)

  console.log("[API] Deleting purchase order:", url.toString())

  const response = await authenticatedFetch(url.toString(), {
    method: "DELETE",
  })

  if (!response.ok) {
    const errorText = await response.text()
    let error: any
    try {
      error = JSON.parse(errorText)
    } catch {
      error = { detail: errorText || `HTTP error! status: ${response.status}` }
    }
    console.error("[API] Error deleting purchase order:", error)
    const errorMessage = error?.detail || error?.message || errorText || `HTTP error! status: ${response.status}`
    throw new Error(errorMessage)
  }

  console.log("[API] Purchase order deleted successfully")
}

// Contracts API
export interface ContractResponse {
  id: number
  vendor: string
  tax_id: string | null
  billing_frequency: "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY" | "ONE_TIME" | "CUSTOM"
  billing_interval_months?: number | null
  amount: string
  subscription_payment?: string | null
  additional_payments?: string | null
  contract_term: string | null
  contract_description: string | null
  department: string | null
  tax_rate: string | null
  tax_treatment: string | null
  payment_terms: string | null
  contact_name: string | null
  contact_email: string | null
  vendor_address: string | null
  status: "NEW" | "PROCESSING" | "PENDING_FOR_APPROVAL" | "APPROVED" | "ACTIVE" | "EXPIRING_SOON" | "EXPIRED"
  tenant_id: number
  created_by: number | null
  updated_by: number | null
  created_at: string
  updated_at: string
  contract_start_date: string
  contract_end_date: string
}

export interface CreateContractRequest {
  vendor: string
  tax_id?: string | null
  billing_frequency: "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY" | "ONE_TIME" | "CUSTOM"
  billing_interval_months?: number | null
  amount: string
  subscription_payment?: string | null
  additional_payments?: string | null
  contract_term?: string | null
  contract_description?: string | null
  department?: string | null
  tax_rate?: string | null
  tax_treatment?: string | null
  payment_terms?: string | null
  contact_name?: string | null
  contact_email?: string | null
  vendor_address?: string | null
  status?: "NEW" | "PROCESSING" | "PENDING_FOR_APPROVAL" | "APPROVED" | "ACTIVE" | "EXPIRING_SOON" | "EXPIRED"
  contract_start_date: string
  contract_end_date: string
  comment?: string | null
}

export interface UpdateContractRequest {
  vendor?: string | null
  tax_id?: string | null
  billing_frequency?: "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY" | "ONE_TIME" | "CUSTOM" | null
  billing_interval_months?: number | null
  amount?: string | null
  subscription_payment?: string | null
  additional_payments?: string | null
  contract_term?: string | null
  contract_description?: string | null
  department?: string | null
  tax_rate?: string | null
  tax_treatment?: string | null
  payment_terms?: string | null
  contact_name?: string | null
  contact_email?: string | null
  vendor_address?: string | null
  status?: "NEW" | "PROCESSING" | "PENDING_FOR_APPROVAL" | "APPROVED" | "ACTIVE" | "EXPIRING_SOON" | "EXPIRED" | null
  contract_start_date?: string | null
  contract_end_date?: string | null
  comment?: string | null
}

export async function getContracts(tenantId: number): Promise<ContractResponse[]> {
  const url = new URL(buildApiUrl("/api/contracts"), window.location.origin)
  url.searchParams.append("tenant_id", tenantId.toString())

  const response = await authenticatedFetch(url.toString(), {
    method: "GET",
  })

  if (!response.ok) {
    // If 404 or empty, return empty array instead of throwing
    if (response.status === 404) {
      return []
    }
    const error = await response.json().catch(() => ({ detail: "Failed to get contracts" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function getContract(contractId: number): Promise<ContractResponse> {
  const url = new URL(buildApiUrl(`/api/contracts/${contractId}`), window.location.origin)

  const response = await authenticatedFetch(url.toString(), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get contract" }))
    const errorMessage = error.detail || `HTTP error! status: ${response.status}`
    const enhancedError = new Error(errorMessage) as Error & { status?: number }
    enhancedError.status = response.status
    throw enhancedError
  }

  return response.json()
}

export async function createContract(
  tenantId: number,
  contract: CreateContractRequest
): Promise<ContractResponse> {
  const url = new URL(buildApiUrl("/api/contracts/"), window.location.origin)
  url.searchParams.append("tenant_id", tenantId.toString())

  const response = await authenticatedFetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(contract),
  })

  if (!response.ok) {
    const errorText = await response.text()
    let error: any
    try {
      error = JSON.parse(errorText)
    } catch {
      error = { detail: errorText || `HTTP error! status: ${response.status}` }
    }
    const errorMessage = error?.detail || error?.message || errorText || `HTTP error! status: ${response.status}`
    throw new Error(errorMessage)
  }

  return response.json()
}

export async function updateContract(
  contractId: number,
  contract: UpdateContractRequest
): Promise<ContractResponse> {
  const url = new URL(buildApiUrl(`/api/contracts/${contractId}`), window.location.origin)

  const response = await authenticatedFetch(url.toString(), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(contract),
  })

  if (!response.ok) {
    const errorText = await response.text()
    let error: any
    try {
      error = JSON.parse(errorText)
    } catch {
      error = { detail: errorText || `HTTP error! status: ${response.status}` }
    }
    const errorMessage = error?.detail || error?.message || errorText || `HTTP error! status: ${response.status}`
    throw new Error(errorMessage)
  }

  return response.json()
}

export async function deleteContract(contractId: number): Promise<void> {
  const url = new URL(buildApiUrl(`/api/contracts/${contractId}`), window.location.origin)

  const response = await authenticatedFetch(url.toString(), {
    method: "DELETE",
  })

  if (!response.ok) {
    const errorText = await response.text()
    let error: any
    try {
      error = JSON.parse(errorText)
    } catch {
      error = { detail: errorText || `HTTP error! status: ${response.status}` }
    }
    const errorMessage = error?.detail || error?.message || errorText || `HTTP error! status: ${response.status}`
    throw new Error(errorMessage)
  }
}

export interface ContractFileResponse {
  id: number
  contract_id: number
  file_url: string
  file_type: "PDF" | "IMAGE"
  source: "MANUAL_UPLOAD"
  created_at: string
}

export async function getContractFiles(contractId: number): Promise<ContractFileResponse[]> {
  const url = new URL(buildApiUrl(`/api/contracts/${contractId}/files`), window.location.origin)

  const response = await authenticatedFetch(url.toString(), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get contract files" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function createContractFile(
  contractId: number,
  file: File
): Promise<ContractFileResponse> {
  const formData = new FormData()
  formData.append("file", file)

  const response = await authenticatedFetch(buildApiUrl(`/api/contracts/${contractId}/files`), {
    method: "POST",
    body: formData,
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to create contract file" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function deleteContractFile(fileId: number): Promise<void> {
  const response = await authenticatedFetch(buildApiUrl(`/api/contracts/files/${fileId}`), {
    method: "DELETE",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to delete contract file" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }
}

export interface ContractHistoryResponse {
  id: number
  contract_id: number
  old_status: "NEW" | "PROCESSING" | "PENDING_FOR_APPROVAL" | "APPROVED" | "REJECTED" | "ACTIVE" | "EXPIRING_SOON" | "EXPIRED" | null
  new_status: "NEW" | "PROCESSING" | "PENDING_FOR_APPROVAL" | "APPROVED" | "REJECTED" | "ACTIVE" | "EXPIRING_SOON" | "EXPIRED"
  user_id: number | null
  user_name: string | null
  comment: string | null
  update_date: string
}

export async function getContractHistory(contractId: number): Promise<ContractHistoryResponse[]> {
  const url = new URL(buildApiUrl(`/api/contracts/${contractId}/history`), window.location.origin)

  const response = await authenticatedFetch(url.toString(), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get contract history" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export interface ApproveRejectContractRequest {
  comment?: string
}

export async function approveContract(
  contractId: number,
  request: ApproveRejectContractRequest
): Promise<ContractResponse> {
  const url = new URL(buildApiUrl(`/api/contracts/${contractId}/approve`), window.location.origin)

  console.log("[API] Approving contract:", url.toString(), request)

  const response = await authenticatedFetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to approve contract" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function rejectContract(
  contractId: number,
  request: ApproveRejectContractRequest
): Promise<ContractResponse> {
  const url = new URL(buildApiUrl(`/api/contracts/${contractId}/reject`), window.location.origin)

  console.log("[API] Rejecting contract:", url.toString(), request)

  const response = await authenticatedFetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to reject contract" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export interface ContractLinkedInvoiceResponse {
  id: number
  contract_id: number
  invoice_id: number
  match_percentage: number | null
  linked_date: string
  invoice_number: string | null
  invoice_date: string | null
  invoice_amount: number | null
  invoice_status: string | null
  invoice_currency: string | null
  supplier_name: string | null
}

export interface LinkContractInvoiceRequest {
  invoice_id: number
  match_percentage?: number | null
}

export async function getContractLinkedInvoices(contractId: number): Promise<ContractLinkedInvoiceResponse[]> {
  const response = await authenticatedFetch(buildApiUrl(`/api/contracts/${contractId}/linked-invoices`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get linked invoices" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function linkContractInvoice(
  contractId: number,
  request: LinkContractInvoiceRequest
): Promise<ContractLinkedInvoiceResponse> {
  const response = await authenticatedFetch(buildApiUrl(`/api/contracts/${contractId}/linked-invoices`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to link invoice" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function unlinkContractInvoice(contractId: number, invoiceId: number): Promise<void> {
  const response = await authenticatedFetch(buildApiUrl(`/api/contracts/${contractId}/linked-invoices/${invoiceId}`), {
    method: "DELETE",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to unlink invoice" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }
}

export async function downloadContractFile(fileUrl: string, fileName?: string): Promise<void> {
  let fullUrl = fileUrl.startsWith("http") ? fileUrl : buildApiUrl(fileUrl)

  // Ensure HTTPS in production (convert http:// to https://)
  if (typeof window !== "undefined") {
    const isProduction = window.location.protocol === "https:"
    const isLocalhost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname === "0.0.0.0"

    if (isProduction && !isLocalhost && fullUrl.startsWith("http://")) {
      fullUrl = fullUrl.replace("http://", "https://")
    }
  }

  const response = await authenticatedFetch(fullUrl, {
    method: "GET",
  })

  if (!response.ok) {
    throw new Error(`Failed to download file: ${response.statusText}`)
  }

  // Get blob from response
  const blob = await response.blob()

  // Determine filename from Content-Disposition or use provided/default
  let downloadFileName = fileName
  const contentDisposition = response.headers.get("Content-Disposition")
  if (contentDisposition) {
    const fileNameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/)
    if (fileNameMatch && fileNameMatch[1]) {
      downloadFileName = fileNameMatch[1].replace(/['"]/g, "")
    }
  }

  if (!downloadFileName) {
    downloadFileName = fileUrl.split("/").pop() || "file"
  }

  // Create download link
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = downloadFileName
  document.body.appendChild(a)
  a.click()
  window.URL.revokeObjectURL(url)
  document.body.removeChild(a)
}

export interface PurchaseOrderFileResponse {
  id: number
  purchase_order_id: number
  file_url: string
  file_type: string | null
  source: string | null
  uploaded_date: string
}

export async function getPurchaseOrderFiles(purchaseOrderId: number): Promise<PurchaseOrderFileResponse[]> {
  const response = await authenticatedFetch(buildApiUrl(`/api/purchase-orders/${purchaseOrderId}/files`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get purchase order files" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function createPurchaseOrderFile(
  purchaseOrderId: number,
  file: File
): Promise<PurchaseOrderFileResponse> {
  const formData = new FormData()
  formData.append("file", file)

  const response = await authenticatedFetch(buildApiUrl(`/api/purchase-orders/${purchaseOrderId}/files`), {
    method: "POST",
    body: formData,
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to create purchase order file" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function deletePurchaseOrderFile(fileId: number): Promise<void> {
  const response = await authenticatedFetch(buildApiUrl(`/api/purchase-orders/files/${fileId}`), {
    method: "DELETE",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to delete purchase order file" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }
}

export interface LinkedInvoiceResponse {
  id: number
  purchase_order_id: number
  invoice_id: number
  match_percentage: number | null
  linked_date: string
  invoice_number: string | null
  invoice_date: string | null
  invoice_amount: number | null
  invoice_status: string | null
  invoice_currency: string | null
  supplier_name: string | null
}

export interface LinkInvoiceRequest {
  invoice_id: number
  match_percentage?: number | null
}

export async function getLinkedInvoices(purchaseOrderId: number): Promise<LinkedInvoiceResponse[]> {
  const response = await authenticatedFetch(buildApiUrl(`/api/purchase-orders/${purchaseOrderId}/linked-invoices`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get linked invoices" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function linkInvoice(
  purchaseOrderId: number,
  request: LinkInvoiceRequest
): Promise<LinkedInvoiceResponse> {
  const response = await authenticatedFetch(buildApiUrl(`/api/purchase-orders/${purchaseOrderId}/linked-invoices`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to link invoice" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function unlinkInvoice(purchaseOrderId: number, invoiceId: number): Promise<void> {
  const response = await authenticatedFetch(buildApiUrl(`/api/purchase-orders/${purchaseOrderId}/linked-invoices/${invoiceId}`), {
    method: "DELETE",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to unlink invoice" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }
}

export async function downloadPurchaseOrderFile(fileUrl: string, fileName?: string): Promise<void> {
  let fullUrl = fileUrl.startsWith("http") ? fileUrl : buildApiUrl(fileUrl)
  
  // Ensure HTTPS in production (convert http:// to https://)
  if (typeof window !== "undefined") {
    const isProduction = window.location.protocol === "https:"
    const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    
    if (isProduction && !isLocalhost && fullUrl.startsWith("http://")) {
      fullUrl = fullUrl.replace("http://", "https://")
    }
  }

  const response = await authenticatedFetch(fullUrl, {
    method: "GET",
  })

  if (!response.ok) {
    throw new Error(`Failed to download file: ${response.statusText}`)
  }

  // Get blob from response
  const blob = await response.blob()
  
  // Determine filename from Content-Disposition or use provided/default
  let downloadFileName = fileName
  const contentDisposition = response.headers.get("Content-Disposition")
  if (contentDisposition) {
    const fileNameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/)
    if (fileNameMatch && fileNameMatch[1]) {
      downloadFileName = fileNameMatch[1].replace(/['"]/g, "")
    }
  }
  
  // If filename not determined, use name from URL
  if (!downloadFileName) {
    const urlParts = fileUrl.split("/")
    downloadFileName = urlParts[urlParts.length - 1] || "file"
  }

  // Create temporary link for download
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = downloadFileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export interface UpdateAddressPresetRequest {
  name?: string | null
  company_name?: string | null
  street_address?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  contact_name?: string | null
  contact_phone?: string | null
  department?: string | null
}

export async function updateAddressPreset(
  tenantId: number,
  addressPresetId: number,
  addressPreset: UpdateAddressPresetRequest
): Promise<AddressPresetResponse> {
  const url = new URL(buildApiUrl(`/api/purchase-orders/address-presets/${addressPresetId}`), window.location.origin)
  url.searchParams.append("tenant_id", tenantId.toString())

  const response = await authenticatedFetch(url.toString(), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(addressPreset),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to update address preset" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

// ============================================
// Email Mapping API
// ============================================

export interface EmailMappingResponse {
  id: number
  tenant_id: number
  sender_email: string
  description: string | null
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

export interface CreateEmailMappingRequest {
  sender_email: string
  description?: string | null
}

export interface CreateEmailMappingResponse {
  message: string
  status_code: number
  mapping: EmailMappingResponse
}

export async function getEmailMappings(tenantId: number): Promise<EmailMappingResponse[]> {
  const response = await authenticatedFetch(buildApiUrl(`/api/tenants/${tenantId}/email-mappings`), {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to get email mappings" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function createEmailMapping(
  tenantId: number,
  request: CreateEmailMappingRequest
): Promise<CreateEmailMappingResponse> {
  const response = await authenticatedFetch(buildApiUrl(`/api/tenants/${tenantId}/email-mappings`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to create email mapping" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }

  return response.json()
}

export async function deleteEmailMapping(tenantId: number, mappingId: number): Promise<void> {
  const response = await authenticatedFetch(buildApiUrl(`/api/tenants/${tenantId}/email-mappings/${mappingId}`), {
    method: "DELETE",
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to delete email mapping" }))
    throw new Error(error.detail || `HTTP error! status: ${response.status}`)
  }
}
