import axios from 'axios'
import { authStorage } from '../utils/authStorage'

export const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

// Request interceptor: attach JWT from current tab's sessionStorage
api.interceptors.request.use((config) => {
  const token = authStorage.getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Response interceptor: handle 401 within the current tab only
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const isAuthAttempt =
      original?.url?.includes('/auth/login') || original?.url?.includes('/auth/refresh')

    if (error.response?.status === 401 && original && !original._retry && !isAuthAttempt) {
      original._retry = true
      const refreshToken = authStorage.getRefreshToken()
      if (refreshToken) {
        try {
          const res = await axios.post(`${API_URL}/api/auth/refresh`, {
            refresh_token: refreshToken,
          })
          const { access_token } = res.data
          authStorage.setAccessToken(access_token)
          original.headers.Authorization = `Bearer ${access_token}`
          return api(original)
        } catch {
          authStorage.clearTokens()
          window.dispatchEvent(new CustomEvent('dfl:session-expired'))
          if (window.location.pathname !== '/login') {
            window.location.href = '/login'
          }
        }
      } else {
        authStorage.clearTokens()
        window.dispatchEvent(new CustomEvent('dfl:session-expired'))
        if (window.location.pathname !== '/login') {
          window.location.href = '/login'
        }
      }
    }
    return Promise.reject(error)
  }
)

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  register: (data: object) => api.post('/auth/register', data),
  logout: (refreshToken?: string | null) =>
    api.post('/auth/logout', refreshToken ? { refresh_token: refreshToken } : {}),
  me: () => api.get('/auth/me'),
  heartbeat: () => api.post('/auth/heartbeat'),
  refresh: (token: string) => api.post('/auth/refresh', { refresh_token: token }),
  changePassword: (data: object) => api.post('/auth/change-password', data),
  updateMe: (data: object) => api.put('/auth/me', data),
  verifyEmail: (token: string) => api.post('/auth/verify-email', { token }),
  resendVerification: (email: string) => api.post('/auth/resend-verification', { email }),
  forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data: { token: string; new_password: string; confirm_password: string }) =>
    api.post('/auth/reset-password', data),
}

// Users
export const usersApi = {
  list: (params?: object) => api.get('/users', { params }),
  geography: () => api.get('/users/geography'),
  addCity: (city: string, quartiers: string[] = []) => api.post('/users/geography/cities', { city, quartiers }),
  renameCity: (oldCity: string, city: string) => api.put(`/users/geography/cities/${encodeURIComponent(oldCity)}`, { city }),
  deleteCity: (city: string) => api.delete(`/users/geography/cities/${encodeURIComponent(city)}`),
  addQuartier: (city: string, quartier: string) => api.post(`/users/geography/cities/${encodeURIComponent(city)}/quartiers`, { quartier }),
  renameQuartier: (city: string, oldQuartier: string, quartier: string) => api.put(`/users/geography/cities/${encodeURIComponent(city)}/quartiers/${encodeURIComponent(oldQuartier)}`, { quartier }),
  deleteQuartier: (city: string, quartier: string) => api.delete(`/users/geography/cities/${encodeURIComponent(city)}/quartiers/${encodeURIComponent(quartier)}`),
  get: (id: string) => api.get(`/users/${id}`),
  create: (data: object) => api.post('/users', data),
  update: (id: string, data: object) => api.put(`/users/${id}`, data),
  updatePermissions: (id: string, permissions: object) =>
    api.put(`/users/${id}/permissions`, { permissions }),
  delete: (id: string) => api.delete(`/users/${id}`),
  toggleStatus: (id: string) => api.patch(`/users/${id}/toggle-status`),
}

// Products
export const productsApi = {
  list: (params?: object) => api.get('/products', { params }),
  listPublic: (params?: object) => api.get('/products/public', { params }),
  get: (id: string) => api.get(`/products/${id}`),
  create: (data: FormData) =>
    api.post('/products', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  update: (id: string, data: FormData) =>
    api.put(`/products/${id}`, data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  delete: (id: string) => api.delete(`/products/${id}`),
  toggleVisibility: (id: string) => api.patch(`/products/${id}/toggle-visibility`),
}

// Categories
export const categoriesApi = {
  list: () => api.get('/categories'),
  listAll: () => api.get('/categories/all'),
  uploadImage: (data: FormData) =>
    api.post('/categories/upload-image', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  create: (data: object) => api.post('/categories', data),
  update: (id: string, data: object) => api.put(`/categories/${id}`, data),
  delete: (id: string) => api.delete(`/categories/${id}`),
}

// Stock
export const stockApi = {
  overview: () => api.get('/stock'),
  adjust: (data: object) => api.post('/stock/adjust', data),
  movements: (params?: object) => api.get('/stock/movements', { params }),
}

// Orders
export const ordersApi = {
  list: (params?: object) => api.get('/orders', { params }),
  myStats: () => api.get('/orders/my-stats'),
  get: (id: string) => api.get(`/orders/${id}`),
  create: (data: object) => api.post('/orders', data),
  updateStatus: (id: string, data: object) => api.patch(`/orders/${id}/status`, data),
  assignLivreur: (id: string, livreurId: string) =>
    api.patch(`/orders/${id}/assign-livreur`, { livreur_id: livreurId }),
}

// Dashboard
export const dashboardApi = {
  stats: () => api.get('/dashboard/stats'),
}

// Finance
export const financeApi = {
  summary: (period: string) => api.get('/finance/summary', { params: { period } }),
  revenueChart: (days: number) => api.get('/finance/revenue-chart', { params: { days } }),
  topProducts: (limit: number) => api.get('/finance/top-products', { params: { limit } }),
}

// Promotions
export const promotionsApi = {
  list: (params?: object) => api.get('/promotions', { params }),
  activePublic: () => api.get('/promotions/active-public'),
  create: (data: object) => api.post('/promotions', data),
  update: (id: string, data: object) => api.put(`/promotions/${id}`, data),
  delete: (id: string) => api.delete(`/promotions/${id}`),
}

// Settings
export const settingsApi = {
  get: () => api.get('/settings'),
  update: (data: object) => api.put('/settings', data),
}

// Audit
export const auditApi = {
  list: (params?: object) => api.get('/audit', { params }),
}

// Deliveries
export const deliveriesApi = {
  myDeliveries: (params?: object) => api.get('/deliveries/my-deliveries', { params }),
  livreurs: () => api.get('/deliveries/livreurs'),
}

// Permissions
export const permissionsApi = {
  modules: () => api.get('/permissions/modules'),
  myPermissions: () => api.get('/permissions/my-permissions'),
}

// Notifications
export const notificationsApi = {
  list: () => api.get('/notifications'),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
}

// Commercial Clients & Daily Needs
export const clientsApi = {
  list: (params?: object) => api.get('/clients', { params }),
  myQuartiers: () => api.get('/clients/my-quartiers'),
  productsCatalog: () => api.get('/clients/products-catalog'),
  create: (data: object) => api.post('/clients', data),
  addNeed: (clientId: string, data: object) => api.post(`/clients/${clientId}/needs`, data),
  addNeedsBatch: (clientId: string, items: object[]) =>
    api.post(`/clients/${clientId}/needs/batch`, { items }),
  updateNeed: (clientId: string, needId: string, data: object) =>
    api.patch(`/clients/${clientId}/needs/${needId}`, data),
  deleteNeed: (clientId: string, needId: string) =>
    api.delete(`/clients/${clientId}/needs/${needId}`),
}

export const searchApi = {
  query: (q: string, limit = 5) => api.get('/search', { params: { q, limit } }),
}

// Achats (Procurement) & Fournisseurs
export const achatsApi = {
  summary: () => api.get('/achats/summary'),
  needs: (params?: object) => api.get('/achats/needs', { params }),
  list: (params?: object) => api.get('/achats', { params }),
  get: (id: string) => api.get(`/achats/${id}`),
  create: (data: object) => api.post('/achats', data),
  receive: (id: string, data: object) => api.post(`/achats/${id}/receive`, data),
  cancel: (id: string) => api.patch(`/achats/${id}/cancel`),
  delete: (id: string) => api.delete(`/achats/${id}`),
  uploadInvoice: (data: FormData) =>
    api.post('/achats/upload-invoice', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
}

export const fournisseursApi = {
  list: (params?: object) => api.get('/fournisseurs', { params }),
  create: (data: object) => api.post('/fournisseurs', data),
  update: (id: string, data: object) => api.put(`/fournisseurs/${id}`, data),
  delete: (id: string) => api.delete(`/fournisseurs/${id}`),
}

// Favorites
export const favoritesApi = {
  list: () => api.get('/favorites'),
  add: (productId: string) => api.post(`/favorites/${productId}`),
  remove: (productId: string) => api.delete(`/favorites/${productId}`),
  toggle: (productId: string) => api.post(`/favorites/toggle/${productId}`),
}
