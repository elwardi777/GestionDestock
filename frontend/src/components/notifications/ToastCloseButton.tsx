import React from 'react'
import { IconButton } from '@mui/material'
import { X } from 'lucide-react'

interface ToastCloseButtonProps {
  onClick: () => void
  ariaLabel?: string
}

export const ToastCloseButton: React.FC<ToastCloseButtonProps> = ({
  onClick,
  ariaLabel = 'Fermer la notification',
}) => {
  return (
    <IconButton
      size="small"
      onClick={onClick}
      aria-label={ariaLabel}
      sx={{
        width: 28,
        height: 28,
        borderRadius: '8px',
        color: '#7A8780',
        flexShrink: 0,
        transition: 'background-color 0.18s ease, color 0.18s ease',
        '&:hover': {
          bgcolor: 'rgba(23, 59, 41, 0.08)',
          color: '#173B29',
        },
      }}
    >
      <X size={15} />
    </IconButton>
  )
}

