import React from 'react'
import { Box, Paper, Typography } from '@mui/material'
import { ShieldCheck } from 'lucide-react'
import { API_URL } from '../../services/api'

export const AUTH_COLORS = {
  darkGreen: '#17472D',
  primaryGreen: '#238B32',
  naturalGreen: '#4CAF50',
  lightGreen: '#E8F5E9',
  background: '#F4F7F4',
  white: '#FFFFFF',
  text: '#173B29',
  secondaryText: '#7A8780',
  border: '#E2E9E3',
}

export const authInputSx = {
  '& .MuiOutlinedInput-root': {
    height: 52,
    borderRadius: '10px',
    bgcolor: AUTH_COLORS.white,
    transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
    '& fieldset': {
      borderColor: AUTH_COLORS.border,
      transition: 'border-color 0.2s ease',
    },
    '&:hover fieldset': {
      borderColor: '#B8C9BC',
    },
    '&.Mui-focused fieldset': {
      borderColor: AUTH_COLORS.primaryGreen,
      borderWidth: '1.5px',
    },
    '&.Mui-focused': {
      boxShadow: '0 0 0 3px rgba(35, 139, 50, 0.14)',
    },
    '& .MuiInputAdornment-root svg': {
      transition: 'color 0.2s ease',
    },
    '&.Mui-focused .MuiInputAdornment-root:first-of-type svg': {
      color: AUTH_COLORS.primaryGreen,
    },
  },
  '& .MuiInputLabel-root': {
    color: AUTH_COLORS.secondaryText,
    '&.Mui-focused': {
      color: AUTH_COLORS.primaryGreen,
    },
  },
  '& input': {
    color: AUTH_COLORS.text,
  },
}

interface AuthSplitLayoutProps {
  headline?: string
  description?: string
  cardMaxWidth?: number
  children: React.ReactNode
}

export const AuthSplitLayout: React.FC<AuthSplitLayoutProps> = ({
  headline = 'La fraîcheur du marché, livrée chez vous.',
  description = "Accédez à votre espace personnel et profitez d'une expérience simple pour commander vos fruits et légumes frais.",
  cardMaxWidth = 440,
  children,
}) => {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        bgcolor: AUTH_COLORS.background,
        overflowX: 'hidden',
      }}
    >
      {/* Left Visual Brand Panel (Desktop) */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flex: '0 0 48%',
          position: 'relative',
          overflow: 'hidden',
          flexDirection: 'column',
          justifyContent: 'space-between',
          p: { md: 5, lg: 6 },
          color: AUTH_COLORS.white,
          bgcolor: AUTH_COLORS.darkGreen,
        }}
      >
        <Box
          className="dfl-bg-zoom"
          sx={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `url(${API_URL}/uploads/hero-produce.jpg)`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            zIndex: 0,
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(155deg, rgba(23, 71, 45, 0.92) 0%, rgba(23, 71, 45, 0.84) 55%, rgba(35, 139, 50, 0.78) 100%)',
            zIndex: 1,
          }}
        />

        <Box sx={{ position: 'relative', zIndex: 2 }} className="dfl-stagger-1">
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              bgcolor: AUTH_COLORS.white,
              borderRadius: '12px',
              px: 1.75,
              py: 0.75,
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.14)',
            }}
          >
            <Box
              component="img"
              src="/logo.png"
              alt="DFL Fresh"
              sx={{ height: 38, width: 'auto', objectFit: 'contain' }}
            />
          </Box>
        </Box>

        <Box sx={{ position: 'relative', zIndex: 2, maxWidth: 460 }} className="dfl-stagger-2">
          <Typography
            variant="h3"
            sx={{
              fontWeight: 800,
              fontSize: { md: '2rem', lg: '2.35rem' },
              lineHeight: 1.2,
              letterSpacing: '-0.02em',
              mb: 2,
              color: AUTH_COLORS.white,
            }}
          >
            {headline}
          </Typography>
          <Typography
            variant="body1"
            sx={{
              color: 'rgba(255, 255, 255, 0.88)',
              lineHeight: 1.75,
              fontSize: '1rem',
            }}
          >
            {description}
          </Typography>
        </Box>

        <Box
          sx={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            color: '#B9E4C0',
          }}
          className="dfl-stagger-3"
        >
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: '10px',
              bgcolor: 'rgba(255, 255, 255, 0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldCheck size={18} />
          </Box>
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', color: AUTH_COLORS.white }}>
              Connexion sécurisée JWT & RBAC
            </Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.72)' }}>
              Vos données et sessions sont protégées
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Right Authentication Form Panel */}
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 2, sm: 4 },
        }}
      >
        <Paper
          className="dfl-fade-in"
          elevation={0}
          sx={{
            width: '100%',
            maxWidth: cardMaxWidth,
            p: { xs: 3, sm: 4.5 },
            borderRadius: '16px',
            bgcolor: AUTH_COLORS.white,
            border: `1px solid ${AUTH_COLORS.border}`,
            boxShadow: '0 18px 45px rgba(23, 71, 45, 0.08)',
          }}
        >
          {children}
        </Paper>
      </Box>
    </Box>
  )
}

