import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { ToastContainer } from './ToastContainer'
import { ToastData, ToastType } from './ToastItem'

export interface ShowToastOptions {
  type?: ToastType
  title: string
  message?: string
  duration?: number
}

interface ToastContextValue {
  showToast: (options: ShowToastOptions) => string
  dismissToast: (id: string) => void
  clearToasts: () => void
}

const DEFAULT_DURATIONS: Record<ToastType, number> = {
  success: 4000,
  info: 4000,
  warning: 4000,
  error: 4000,
}

const MAX_VISIBLE_TOASTS = 3
const DUPLICATE_WINDOW_MS = 1500

const DEFAULT_TITLES: Record<ToastType, string> = {
  success: 'Succès',
  error: 'Erreur',
  warning: 'Attention',
  info: 'Information',
}

const ToastContext = createContext<ToastContextValue | null>(null)

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastData[]>([])
  const queueRef = useRef<ToastData[]>([])
  const recentKeysRef = useRef<Map<string, number>>(new Map())
  const counterRef = useRef(0)

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => {
      const remaining = prev.filter((t) => t.id !== id)
      if (remaining.length < MAX_VISIBLE_TOASTS && queueRef.current.length > 0) {
        const next = queueRef.current.shift()!
        return [...remaining, next]
      }
      return remaining
    })
  }, [])

  const clearToasts = useCallback(() => {
    queueRef.current = []
    setToasts([])
  }, [])

  const showToast = useCallback((options: ShowToastOptions): string => {
    const type: ToastType = options.type || 'info'
    const dedupeKey = `${type}:${options.title}:${options.message || ''}`
    const now = Date.now()
    const lastSeen = recentKeysRef.current.get(dedupeKey)
    if (lastSeen && now - lastSeen < DUPLICATE_WINDOW_MS) {
      return ''
    }
    recentKeysRef.current.set(dedupeKey, now)

    const duration =
      options.duration !== undefined ? options.duration : DEFAULT_DURATIONS[type]
    counterRef.current += 1
    const id = `dfl-toast-${now}-${counterRef.current}`
    const nextToast: ToastData = {
      id,
      type,
      title: options.title,
      message: options.message,
      duration,
    }
    setToasts((prev) => {
      if (prev.length < MAX_VISIBLE_TOASTS) {
        return [...prev, nextToast]
      }
      queueRef.current.push(nextToast)
      return prev
    })
    return id
  }, [])

  useEffect(() => {
    const handleSessionExpired = () => {
      showToast({
        type: 'warning',
        title: 'Session expirée',
        message: 'Veuillez vous reconnecter.',
      })
    }
    window.addEventListener('dfl:session-expired', handleSessionExpired)
    return () => {
      window.removeEventListener('dfl:session-expired', handleSessionExpired)
    }
  }, [showToast])

  return (
    <ToastContext.Provider value={{ showToast, dismissToast, clearToasts }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  )
}

export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider')
  }
  return ctx
}

/**
 * Compatibility adapter so existing components using `enqueueSnackbar(message, { variant })`
 * route seamlessly through the single bottom-right ToastProvider.
 */
export const useAppSnackbar = () => {
  const { showToast } = useToast()
  const enqueueSnackbar = useCallback(
    (message: string, options?: { variant?: 'success' | 'error' | 'warning' | 'info' | 'default'; title?: string }) => {
      const variant = options?.variant && options.variant !== 'default' ? options.variant : 'info'
      showToast({
        type: variant,
        title: options?.title || DEFAULT_TITLES[variant],
        message,
      })
    },
    [showToast]
  )
  return { enqueueSnackbar }
}

