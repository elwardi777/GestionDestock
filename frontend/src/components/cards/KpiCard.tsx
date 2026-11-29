import React from 'react'
import { Card, CardContent, Box, Typography } from '@mui/material'
import { COLORS, SHADOWS } from '../../theme/theme'

interface Props {
  title: string
  value: string | number
  subtitle?: string
  icon: React.ReactNode
  color?: string
  trend?: { value: number; label: string }
  onClick?: () => void
}

const KpiCard: React.FC<Props> = ({
  title,
  value,
  subtitle,
  icon,
  color = COLORS.primaryGreen,
  trend,
  onClick,
}) => (
  <Card
    onClick={onClick}
    sx={{
      height: '100%',
      position: 'relative',
      overflow: 'hidden',
      cursor: onClick ? 'pointer' : 'default',
      '&:hover': {
        transform: 'translateY(-3px)',
        boxShadow: SHADOWS.cardHover,
        borderColor: `${color}55`,
      },
    }}
  >
    <Box
      aria-hidden="true"
      sx={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 3,
        background: `linear-gradient(90deg, ${color} 0%, ${color}66 100%)`,
        opacity: 0.85,
      }}
    />
    <CardContent sx={{ p: 2.5, pt: 2.75 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5 }}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            variant="caption"
            sx={{
              color: 'text.secondary',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.055em',
              fontSize: '0.7rem',
              display: 'block',
            }}
            noWrap
          >
            {title}
          </Typography>
          <Typography
            variant="h4"
            sx={{
              fontWeight: 800,
              color: 'text.primary',
              mt: 0.85,
              mb: subtitle ? 0.4 : 0,
              fontSize: 'clamp(1.4rem, 2vw, 1.8rem)',
              letterSpacing: '-0.02em',
              lineHeight: 1.15,
            }}
          >
            {value}
          </Typography>
          {subtitle && (
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                fontSize: '0.75rem',
                display: 'inline-block',
              }}
            >
              {subtitle}
            </Typography>
          )}
        </Box>

        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            bgcolor: `${color}18`,
            border: `1px solid ${color}28`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color,
            flexShrink: 0,
            transition: 'transform 0.25s ease',
          }}
        >
          {icon}
        </Box>
      </Box>

      {trend && (
        <Box sx={{ mt: 1.25, display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography
            variant="caption"
            sx={{
              color: trend.value >= 0 ? COLORS.success : COLORS.error,
              bgcolor: trend.value >= 0 ? `${COLORS.success}16` : `${COLORS.error}16`,
              px: 0.9,
              py: 0.25,
              borderRadius: '999px',
              fontWeight: 700,
              fontSize: '0.72rem',
            }}
          >
            {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}%
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
            {trend.label}
          </Typography>
        </Box>
      )}
    </CardContent>
  </Card>
)

export default KpiCard
