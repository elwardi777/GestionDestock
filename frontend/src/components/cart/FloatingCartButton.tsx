import React, { useEffect, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { useCart } from '../../contexts/CartContext'
import { COLORS } from '../../theme/theme'

const CART_LOGO = '/store-assets/eco-shopping-cart-logo-design-green-market-icon-vector.png'

const FloatingCartButton: React.FC = () => {
  const { totalItems, openDrawer } = useCart()
  const [impactTick, setImpactTick] = useState(0)
  const [isImpacting, setIsImpacting] = useState(false)
  const impactTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const handleImpact = () => {
      setIsImpacting(true)
      setImpactTick((t) => t + 1)
      if (impactTimerRef.current) {
        window.clearTimeout(impactTimerRef.current)
      }
      impactTimerRef.current = window.setTimeout(() => {
        setIsImpacting(false)
      }, 450)
    }

    window.addEventListener('dfl:cart-impact', handleImpact)
    return () => {
      window.removeEventListener('dfl:cart-impact', handleImpact)
      if (impactTimerRef.current) {
        window.clearTimeout(impactTimerRef.current)
      }
    }
  }, [])

  return (
    <Box
      sx={{
        position: 'fixed',
        right: 'max(25px, calc(25px + env(safe-area-inset-right)))',
        bottom: 'max(25px, calc(25px + env(safe-area-inset-bottom)))',
        zIndex: 1400,
        '@keyframes dflFloatCartIn': {
          from: { opacity: 0, transform: 'translateY(14px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
        animation: 'dflFloatCartIn 320ms cubic-bezier(0.22, 1, 0.36, 1) both',
        '@media (prefers-reduced-motion: reduce)': {
          animation: 'none',
        },
      }}
    >
      <Box
        component="button"
        type="button"
        data-floating-cart-target="true"
        onClick={openDrawer}
        aria-label={`Votre panier, ${totalItems} article${totalItems > 1 ? 's' : ''}`}
        sx={{
          position: 'relative',
          display: 'block',
          width: 72,
          height: 72,
          padding: 0,
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          transition: 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
          '@keyframes dflCartImpact': {
            '0%': { transform: 'scale(1)', filter: 'drop-shadow(0 0 0 rgba(32, 199, 106, 0))' },
            '35%': { transform: 'scale(1.18) translateY(-4px)', filter: 'drop-shadow(0 0 14px rgba(32, 199, 106, 0.8))' },
            '65%': { transform: 'scale(0.94) translateY(1px)', filter: 'drop-shadow(0 0 8px rgba(32, 199, 106, 0.45))' },
            '100%': { transform: 'scale(1)', filter: 'drop-shadow(0 0 0 rgba(32, 199, 106, 0))' },
          },
          animation: isImpacting ? 'dflCartImpact 440ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
          '&:hover': {
            transform: 'scale(1.08)',
          },
          '&:active': {
            transform: 'scale(0.95)',
          },
          '@media (prefers-reduced-motion: reduce)': {
            transition: 'none',
            animation: 'none',
          },
        }}
      >
        <Box
          component="img"
          src={CART_LOGO}
          alt="Panier DFL Fresh"
          sx={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
            pointerEvents: 'none',
          }}
        />
      </Box>

      <Box
        key={`${totalItems}-${impactTick}`}
        sx={{
          position: 'absolute',
          top: -4,
          right: -4,
          minWidth: 26,
          height: 26,
          px: 0.7,
          borderRadius: '999px',
          bgcolor: COLORS.primaryGreen,
          color: COLORS.white,
          border: `2px solid ${COLORS.white}`,
          fontSize: '0.8rem',
          fontWeight: 800,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
          pointerEvents: 'none',
          '@keyframes dflBadgePop': {
            '0%': { transform: 'scale(0.6)' },
            '55%': { transform: 'scale(1.2)' },
            '100%': { transform: 'scale(1)' },
          },
          animation: 'dflBadgePop 280ms cubic-bezier(0.22, 1, 0.36, 1) both',
          '@media (prefers-reduced-motion: reduce)': {
            animation: 'none',
          },
        }}
      >
        {totalItems > 99 ? '99+' : totalItems}
      </Box>
    </Box>
  )
}

export default FloatingCartButton
