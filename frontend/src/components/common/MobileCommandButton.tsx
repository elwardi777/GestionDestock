import React from 'react'
import { Box, IconButton, Tooltip } from '@mui/material'
import { ShoppingCart } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const MobileCommandButton: React.FC = () => {
  const navigate = useNavigate()

  const handleCommandClick = () => {
    navigate('/commande')
  }

  return (
    <Box
      sx={{
        display: { xs: 'flex', md: 'none' },
        position: 'fixed',
        right: 0,
        top: 0,
        bottom: 0,
        width: '60px',
        zIndex: 1200,
        bgcolor: '#087D46',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '-4px 0 12px rgba(0, 0, 0, 0.15)',
        '@keyframes slideInRight': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
        animation: 'slideInRight 300ms ease-out both',
        '@media (prefers-reduced-motion: reduce)': {
          animation: 'none',
        },
      }}
    >
      <Tooltip title="Nouvelle Commande" placement="left">
        <IconButton
          onClick={handleCommandClick}
          aria-label="Nouvelle Commande"
          sx={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            bgcolor: 'rgba(255, 255, 255, 0.15)',
            color: '#FFFFFF',
            transition: 'transform 180ms ease, background-color 180ms ease',
            '&:hover': {
              bgcolor: 'rgba(255, 255, 255, 0.25)',
              transform: 'scale(1.1)',
            },
            '&:active': {
              transform: 'scale(0.95)',
            },
          }}
        >
          <ShoppingCart size={24} color="#FFFFFF" strokeWidth={2} />
        </IconButton>
      </Tooltip>
    </Box>
  )
}

export default MobileCommandButton
