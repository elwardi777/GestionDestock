import React, { useEffect, useRef, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { CheckCircle2, AlertCircle, AlertTriangle, Info, LucideIcon } from 'lucide-react'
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
    accent: '#238B32',
    iconBg: '#E8F5E9',
    iconColor: '#238B32',
    Icon: CheckCircle2,
  },
  error: {
    accent: '#D32F2F',
    iconBg: '#FDECEC',
    iconColor: '#D32F2F',
    Icon: AlertCircle,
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

export const ToastItem: React.FC<ToastItemProps> = ({ toast, onDismiss }) => {
  const [exiting, setExiting] = useState(false)
  const dismissTimerRef = useRef<number | null>(null)
  const exitTimerRef = useRef<number | null>(null)
  const isDismissedRef = useRef(false)

  const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info
  const { Icon } = style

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

  return (
    <Box
      role="status"
      aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
      className={exiting ? 'dfl-toast-exit' : 'dfl-toast-enter'}
      sx={{
        position: 'relative',
        overflow: 'hidden',
        width: { xs: '100%', sm: 372 },
        maxWidth: '100%',
        bgcolor: '#FFFFFF',
        borderRadius: '14px',
        border: '1px solid #E2E9E3',
        borderLeft: `4px solid ${style.accent}`,
        boxShadow: '0 14px 34px rgba(23, 71, 45, 0.14), 0 4px 12px rgba(0, 0, 0, 0.06)',
        p: 1.75,
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.5,
        pointerEvents: 'auto',
      }}
    >
      <Box
        sx={{
          width: 34,
          height: 34,
          borderRadius: '10px',
          bgcolor: style.iconBg,
          color: style.iconColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          mt: 0.1,
        }}
      >
        <Icon size={18} />
      </Box>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          variant="subtitle2"
          sx={{
            fontWeight: 700,
            color: '#173B29',
            fontSize: '0.88rem',
            lineHeight: 1.3,
          }}
        >
          {toast.title}
        </Typography>
        {toast.message && (
          <Typography
            variant="body2"
            sx={{
              color: '#5B6B62',
              fontSize: '0.81rem',
              lineHeight: 1.45,
              mt: 0.35,
              wordBreak: 'break-word',
            }}
          >
            {toast.message}
          </Typography>
        )}
      </Box>

      <ToastCloseButton onClick={triggerDismiss} />

      {toast.duration > 0 && Number.isFinite(toast.duration) && (
        <Box
          sx={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 3,
            bgcolor: 'rgba(226, 233, 227, 0.55)',
          }}
        >
          <Box
            className="dfl-toast-progress"
            sx={{
              height: '100%',
              bgcolor: style.accent,
              animationDuration: `${toast.duration}ms`,
            }}
          />
        </Box>
      )}
    </Box>
  )
}

