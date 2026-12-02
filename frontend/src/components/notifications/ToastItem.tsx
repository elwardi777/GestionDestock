import React, { useEffect, useRef, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { CheckCircle2, XCircle, AlertTriangle, Info, ShoppingBasket, Heart, LogOut, LucideIcon } from 'lucide-react'
import { ToastCloseButton } from './ToastCloseButton'

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export interface ToastData {
  id: string
  type: ToastType
  title: string
  message?: string
  duration: number
}

interface ToastItemProps {
  toast: ToastData
  layerIndex?: number
  onDismiss: (id: string) => void
}

const TOAST_STYLES: Record<
  ToastType,
  {
    accent: string
    iconBg: string
    iconColor: string
    Icon: LucideIcon
  }
> = {
  success: {
    accent: '#087D46',
    iconBg: '#E8F5EC',
    iconColor: '#087D46',
    Icon: CheckCircle2,
  },
  error: {
    accent: '#D32F2F',
    iconBg: '#FDECEC',
    iconColor: '#D32F2F',
    Icon: XCircle,
  },
  warning: {
    accent: '#ED6C02',
    iconBg: '#FFF4E5',
    iconColor: '#ED6C02',
    Icon: AlertTriangle,
  },
  info: {
    accent: '#0288D1',
    iconBg: '#E6F4FB',
    iconColor: '#0288D1',
    Icon: Info,
  },
}

const EXIT_ANIMATION_MS = 280

export const ToastItem: React.FC<ToastItemProps> = ({ toast, layerIndex = 0, onDismiss }) => {
  const [exiting, setExiting] = useState(false)
  const dismissTimerRef = useRef<number | null>(null)
  const exitTimerRef = useRef<number | null>(null)
  const isDismissedRef = useRef(false)

  const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info
  const textLower = `${toast.title} ${toast.message || ''}`.toLowerCase()
  const isLogoutNotif = textLower.includes('déconnexion') || textLower.includes('déconnect') || textLower.includes('logout')
  const isCartNotif = textLower.includes('panier')
  const isFavNotif = textLower.includes('favori')

  const ResolvedIcon: LucideIcon = isLogoutNotif
    ? LogOut
    : isCartNotif
    ? ShoppingBasket
    : isFavNotif
    ? Heart
    : style.Icon

  const iconBg = isLogoutNotif || isCartNotif || isFavNotif ? '#E8F5EC' : style.iconBg
  const iconColor =
    isLogoutNotif || isCartNotif
      ? '#087D46'
      : isFavNotif
      ? textLower.includes('retiré')
        ? '#087D46'
        : '#DC2626'
      : style.iconColor

  const triggerDismiss = () => {
    if (isDismissedRef.current) return
    isDismissedRef.current = true
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current)
      dismissTimerRef.current = null
    }
    setExiting(true)
    exitTimerRef.current = window.setTimeout(() => {
      onDismiss(toast.id)
    }, EXIT_ANIMATION_MS)
  }

  useEffect(() => {
    if (toast.duration > 0 && Number.isFinite(toast.duration)) {
      dismissTimerRef.current = window.setTimeout(() => {
        triggerDismiss()
      }, toast.duration)
    }
    return () => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current)
      }
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast.id, toast.duration])

  const isFront = layerIndex === 0
  const desktopOffset = layerIndex === 0 ? 0 : layerIndex === 1 ? -16 : -32
  const mobileOffset = layerIndex === 0 ? 0 : layerIndex === 1 ? -11 : -22
  const zIndex = 10 - layerIndex

  return (
    <Box
      role="status"
      aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
      className={exiting ? 'dfl-toast-exit' : 'dfl-toast-enter'}
      sx={{
        position: 'absolute',
        bottom: 0,
        right: 0,
        left: 0,
        zIndex,
        overflow: 'hidden',
        width: '100%',
        bgcolor: '#FFFFFF',
        borderRadius: '16px',
        border: '1px solid #EAEFEF',
        boxShadow:
          layerIndex === 0
            ? '0 10px 26px rgba(6, 78, 50, 0.11), 0 3px 8px rgba(0, 0, 0, 0.04)'
            : '0 6px 18px rgba(6, 78, 50, 0.07), 0 2px 6px rgba(0, 0, 0, 0.03)',
        p: 1.4,
        display: 'flex',
        alignItems: 'center',
        gap: 1.25,
        pointerEvents: isFront ? 'auto' : 'none',
        transformOrigin: 'bottom center',
        transform: {
          xs: `translateY(${mobileOffset}px)`,
          sm: `translateY(${desktopOffset}px)`,
        },
        opacity: 1,
        transition:
          'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 300ms ease',
      }}
    >
      <Box
        sx={{
          width: 40,
          height: 40,
          borderRadius:
            toast.type === 'success' && !isCartNotif && !isFavNotif && !isLogoutNotif
              ? '50%'
              : '12px',
          bgcolor: iconBg,
          color: iconColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          '@keyframes dflCheckPop': {
            '0%': { opacity: 0, transform: 'scale(0.7)' },
            '65%': { opacity: 1, transform: 'scale(1.08)' },
            '100%': { opacity: 1, transform: 'scale(1)' },
          },
          '@keyframes dflCartPop': {
            '0%': { transform: 'scale(0.8) translateX(-3px)' },
            '55%': { transform: 'scale(1.1) translateX(2px)' },
            '100%': { transform: 'scale(1) translateX(0)' },
          },
          '@keyframes dflHeartPop': {
            '0%': { transform: 'scale(0.75)' },
            '50%': { transform: 'scale(1.18)' },
            '100%': { transform: 'scale(1)' },
          },
          '& svg': {
            animation: isCartNotif
              ? 'dflCartPop 380ms cubic-bezier(0.22, 1, 0.36, 1) both'
              : isFavNotif
              ? 'dflHeartPop 360ms cubic-bezier(0.22, 1, 0.36, 1) both'
              : toast.type === 'success' && !isLogoutNotif
              ? 'dflCheckPop 360ms cubic-bezier(0.22, 1, 0.36, 1) both'
              : 'none',
          },
        }}
      >
        <ResolvedIcon
          size={20}
          strokeWidth={2}
          fill={isFavNotif && !textLower.includes('retiré') ? 'currentColor' : 'none'}
        />
      </Box>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          variant="subtitle2"
          sx={{
            fontWeight: 700,
            color: '#173B29',
            fontSize: '0.82rem',
            lineHeight: 1.25,
          }}
        >
          {toast.title}
        </Typography>
        {toast.message && (
          <Typography
            variant="body2"
            sx={{
              color: '#5B6B62',
              fontSize: '0.76rem',
              lineHeight: 1.35,
              mt: 0.2,
              wordBreak: 'break-word',
            }}
          >
            {toast.message}
          </Typography>
        )}
      </Box>

      <ToastCloseButton onClick={triggerDismiss} />
    </Box>
  )
}

