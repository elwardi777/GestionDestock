import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { User } from '../types'
import { authApi } from '../services/api'
import { authStorage } from '../utils/authStorage'
import { useToast } from '../components/notifications/ToastProvider'
import { reconnectWebSocket } from '../ws'

interface AuthContextType {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  register: (data: object) => Promise<void>
  updateUser: (user: User) => void
  hasPermission: (module: string, action: string) => boolean
}

const AuthContext = createContext<AuthContextType | null>(null)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const isLoggingOutRef = useRef(false)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showToast } = useToast()

  useEffect(() => {
    const token = authStorage.getAccessToken()
    if (token) {
      authApi.me()
        .then((res) => setUser(res.data))
        .catch(() => {
          authStorage.clearTokens()
          setUser(null)
        })
        .finally(() => setIsLoading(false))
    } else {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!user) return
    const sendHeartbeat = () => {
      if (!authStorage.getAccessToken()) return
      authApi.heartbeat().catch(() => {
        // Ignore transient network errors; interceptor handles 401/session expiry
      })
    }
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        sendHeartbeat()
      }
    }
    sendHeartbeat()
    const intervalId = window.setInterval(sendHeartbeat, 25000)
    window.addEventListener('focus', handleVisibilityOrFocus)
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)
    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', handleVisibilityOrFocus)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
    }
  }, [user])

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login(email, password)
    const { access_token, refresh_token, user: userData } = res.data
    authStorage.setTokens(access_token, refresh_token)
    queryClient.clear()
    setUser(userData)
    reconnectWebSocket()
    showToast({
      type: 'success',
      title: 'Connexion réussie',
      message: 'Bienvenue sur votre espace DFL Fresh.',
    })
  }, [queryClient, showToast])

  const logout = useCallback(async () => {
    if (isLoggingOutRef.current) return
    isLoggingOutRef.current = true
    try {
      const refreshToken = authStorage.getRefreshToken()
      const accessToken = authStorage.getAccessToken()
      if (accessToken || refreshToken) {
        try {
          await authApi.logout(refreshToken)
        } catch {
          // Proceed with local logout even if network/token already expired
        }
      }
    } finally {
      authStorage.clearTokens()
      queryClient.clear()
      setUser(null)
      reconnectWebSocket()
      isLoggingOutRef.current = false
      showToast({
        type: 'info',
        title: 'Déconnexion',
        message: 'Vous avez été déconnecté avec succès.',
      })
      navigate('/login', { replace: true })
    }
  }, [navigate, queryClient, showToast])

  const register = useCallback(async (data: object) => {
    await authApi.register(data)
    showToast({
      type: 'success',
      title: 'Compte créé avec succès',
      message: 'Nous vous avons envoyé un e-mail de vérification. Veuillez consulter votre boîte de réception et vérifier également votre dossier Spam ou Courrier indésirable si vous ne trouvez pas notre message.',
    })
    navigate('/login')
  }, [showToast, navigate])

  const updateUser = useCallback((u: User) => setUser(u), [])

  const hasPermission = useCallback((module: string, action: string): boolean => {
    if (!user) return false
    const role = (user.role || '').toLowerCase().trim()
    if (role === 'administrator' || role === 'admin') return true

    const perms = user.permissions || {}
    const modulePerms = perms[module]
    if (modulePerms && action in modulePerms && modulePerms[action] === false) {
      return false
    }
    if (modulePerms?.[action] === true || modulePerms?.['*'] === true) {
      return true
    }

    if (role === 'gestionnaire' && ['products', 'categories', 'stock', 'dashboard', 'finance'].includes(module)) {
      return true
    }
    if (role === 'commercial' && ['clients', 'dashboard', 'finance'].includes(module)) {
      return true
    }
    if (role === 'acheteur') {
      if (module === 'achats' && ['view', 'create', 'update'].includes(action)) return true
      if (module === 'fournisseurs') {
        if (action === 'view') return true
        if (['create', 'update'].includes(action) && !('fournisseurs' in perms)) return true
      }
      if (['stock', 'products', 'dashboard'].includes(module) && action === 'view') return true
    }
    return false
  }, [user])

  return (
    <AuthContext.Provider value={{
      user, isLoading, isAuthenticated: !!user,
      login, logout, register, updateUser, hasPermission
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
