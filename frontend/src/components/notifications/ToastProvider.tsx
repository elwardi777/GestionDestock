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
  warning: 6000,
  error: 7000,
}

const DEFAULT_TITLES: Record<ToastType, string> = {
  success: 'Succès',
  error: 'Erreur',
  warning: 'Attention',
  info: 'Information',
}

const ToastContext = createContext<ToastContextValue | null>(null)

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastData[]>([])
  const counterRef = useRef(0)

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const clearToasts = useCallback(() => {
    setToasts([])
  }, [])

  const showToast = useCallback((options: ShowToastOptions): string => {
    const type: ToastType = options.type || 'info'
    const duration =
      options.duration !== undefined ? options.duration : DEFAULT_DURATIONS[type]
    counterRef.current += 1
    const id = `dfl-toast-${Date.now()}-${counterRef.current}`
    const nextToast: ToastData = {
      id,
      type,
      title: options.title,
      message: options.message,
      duration,
    }
    setToasts((prev) => [...prev.slice(-4), nextToast])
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

