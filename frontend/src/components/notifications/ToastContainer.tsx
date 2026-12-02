import React from 'react'
import { Box } from '@mui/material'
import { ToastData, ToastItem } from './ToastItem'

interface ToastContainerProps {
  toasts: ToastData[]
  onDismiss: (id: string) => void
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null

  const total = toasts.length

  return (
    <Box
      aria-label="Notifications"
      sx={{
        position: 'fixed',
        right: { xs: 16, sm: 24 },
        left: { xs: 16, sm: 'auto' },
        bottom: { xs: 16, sm: 24 },
        zIndex: 1600,
        width: { xs: 'calc(100vw - 32px)', sm: 360, md: 380 },
        maxWidth: { xs: 'calc(100vw - 32px)', sm: 'calc(100vw - 48px)' },
        pointerEvents: 'none',
      }}
    >
      <Box sx={{ position: 'relative', width: '100%', minHeight: 64 }}>
        {toasts.map((toast, idx) => {
          const layerIndex = total - 1 - idx
          return (
            <ToastItem
              key={toast.id}
              toast={toast}
              layerIndex={layerIndex}
              onDismiss={onDismiss}
            />
          )
        })}
      </Box>
    </Box>
  )
}

