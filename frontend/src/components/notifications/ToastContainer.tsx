import React from 'react'
import { Box } from '@mui/material'
import { ToastData, ToastItem } from './ToastItem'

interface ToastContainerProps {
  toasts: ToastData[]
  onDismiss: (id: string) => void
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null

  return (
    <Box
      aria-label="Notifications"
      sx={{
        position: 'fixed',
        right: { xs: 16, sm: 24 },
        left: { xs: 16, sm: 'auto' },
        bottom: { xs: 16, sm: 24 },
        zIndex: 1600,
        display: 'flex',
        flexDirection: 'column-reverse',
        alignItems: { xs: 'stretch', sm: 'flex-end' },
        gap: 1.25,
        pointerEvents: 'none',
        maxWidth: { xs: 'calc(100vw - 32px)', sm: 400 },
      }}
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </Box>
  )
}

