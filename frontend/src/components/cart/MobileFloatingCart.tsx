import React from 'react'
import { Box, IconButton } from '@mui/material'
import { ShoppingCart } from 'lucide-react'
import { useCart } from '../../contexts/CartContext'

const MobileFloatingCart: React.FC = () => {
  const { totalItems, openDrawer } = useCart()

  return (
    <Box
      sx={{
        display: { xs: 'flex', md: 'none' },
        position: 'fixed',
        right: '18px',
        bottom: 'calc(70px + env(safe-area-inset-bottom))',
        zIndex: 1300,
        '@keyframes dflFloatCartIn': {
          from: { opacity: 0, transform: 'translateY(14px) scale(0.9)' },
          to: { opacity: 1, transform: 'translateY(0) scale(1)' },
        },
        animation: 'dflFloatCartIn 280ms cubic-bezier(0.22, 1, 0.36, 1) both',
        '@media (prefers-reduced-motion: reduce)': {
          animation: 'none',
        },
      }}
    >
      <IconButton
        onClick={openDrawer}
        aria-label={`Votre panier, ${totalItems} article${totalItems > 1 ? 's' : ''}`}
        sx={{
          width: 60,
          height: 60,
          borderRadius: '50%',
          bgcolor: '#087D46',
          color: '#FFFFFF',
          boxShadow: '0 8px 24px rgba(8, 125, 70, 0.36), 0 2px 8px rgba(0, 0, 0, 0.12)',
          transition: 'transform 180ms ease, background-color 180ms ease, box-shadow 180ms ease',
          '&:hover': {
            bgcolor: '#066639',
            boxShadow: '0 10px 28px rgba(8, 125, 70, 0.44), 0 4px 10px rgba(0, 0, 0, 0.14)',
          },
          '&:active': {
            transform: 'scale(0.93)',
          },
        }}
      >
        <ShoppingCart size={26} color="#FFFFFF" strokeWidth={2} />
      </IconButton>

      {totalItems > 0 && (
        <Box
          key={totalItems}
          sx={{
            position: 'absolute',
            top: -3,
            right: -3,
            minWidth: 22,
            height: 22,
            px: 0.6,
            borderRadius: '999px',
            bgcolor: '#FFFFFF',
            color: '#087D46',
            border: '2px solid #087D46',
            fontSize: '0.72rem',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 6px rgba(0, 0, 0, 0.15)',
            pointerEvents: 'none',
            '@keyframes dflBadgePop': {
              '0%': { transform: 'scale(0.8)' },
              '55%': { transform: 'scale(1.15)' },
              '100%': { transform: 'scale(1)' },
            },
            animation: 'dflBadgePop 260ms cubic-bezier(0.22, 1, 0.36, 1) both',
            '@media (prefers-reduced-motion: reduce)': {
              animation: 'none',
            },
          }}
        >
          {totalItems > 99 ? '99+' : totalItems}
        </Box>
      )}
    </Box>
  )
}

export default MobileFloatingCart

