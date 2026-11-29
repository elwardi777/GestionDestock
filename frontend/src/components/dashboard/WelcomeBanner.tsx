import React, { useRef } from 'react'
import { Box, Card, CardContent, Typography } from '@mui/material'
import { Leaf } from 'lucide-react'

interface WelcomeBannerProps {
  userName?: string
  todayLabel: string
}

const FLOATING_LEAVES = [
  { top: '12%', left: '42%', size: 26, opacity: 0.16, cls: 'dfl-leaf-float-1', depth: 12, rotate: -18 },
  { top: '66%', left: '34%', size: 18, opacity: 0.14, cls: 'dfl-leaf-float-2', depth: -10, rotate: 24 },
  { top: '20%', left: '66%', size: 32, opacity: 0.13, cls: 'dfl-leaf-float-3', depth: 16, rotate: 35 },
  { top: '72%', left: '58%', size: 22, opacity: 0.18, cls: 'dfl-leaf-float-4', depth: -14, rotate: -32 },
]

const WelcomeBanner: React.FC<WelcomeBannerProps> = ({ userName, todayLabel }) => {
  const bannerRef = useRef<HTMLDivElement | null>(null)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = bannerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 2
    el.style.setProperty('--px', x.toFixed(3))
    el.style.setProperty('--py', y.toFixed(3))
  }

  const handleMouseLeave = () => {
    const el = bannerRef.current
    if (!el) return
    el.style.setProperty('--px', '0')
    el.style.setProperty('--py', '0')
  }

  return (
    <Card
      ref={bannerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="dfl-welcome-banner"
      sx={{
        mb: 3,
        borderRadius: '20px',
        background: 'linear-gradient(125deg, #043825 0%, #064E35 34%, #15803D 70%, #10B981 100%)',
        backgroundSize: '200% 200%',
        color: '#FFFFFF',
        border: '1px solid rgba(74, 222, 128, 0.42)',
        position: 'relative',
        overflow: 'hidden',
        '--px': 0,
        '--py': 0,
      }}
    >
      {/* Moving light beam */}
      <Box
        aria-hidden="true"
        className="dfl-light-beam"
        sx={{
          position: 'absolute',
          inset: 0,
          width: '48%',
          height: '100%',
          background:
            'linear-gradient(110deg, transparent 15%, rgba(167, 243, 208, 0.12) 45%, rgba(255, 255, 255, 0.18) 50%, rgba(167, 243, 208, 0.10) 55%, transparent 85%)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* Organic parallax radial blobs */}
      <Box
        aria-hidden="true"
        sx={{
          position: 'absolute',
          right: { xs: -40, md: 120 },
          top: -55,
          width: 220,
          height: 220,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(52, 211, 153, 0.28) 0%, transparent 70%)',
          transform: 'translate3d(calc(var(--px, 0) * -14px), calc(var(--py, 0) * -10px), 0)',
          transition: 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />
      <Box
        aria-hidden="true"
        sx={{
          position: 'absolute',
          left: '26%',
          bottom: -70,
          width: 260,
          height: 180,
          borderRadius: '48% 52% 62% 38%',
          background: 'radial-gradient(circle, rgba(34, 197, 94, 0.22) 0%, transparent 72%)',
          transform: 'translate3d(calc(var(--px, 0) * 10px), calc(var(--py, 0) * 8px), 0)',
          transition: 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* Animated layered waves */}
      <Box
        aria-hidden="true"
        className="dfl-wave-drift"
        sx={{
          position: 'absolute',
          left: 0,
          right: -40,
          bottom: -2,
          height: 54,
          pointerEvents: 'none',
          zIndex: 0,
          opacity: 0.85,
        }}
      >
        <svg viewBox="0 0 1200 120" preserveAspectRatio="none" width="100%" height="100%">
          <path
            d="M0,64 C220,110 420,18 650,64 C880,110 1050,30 1200,58 L1200,120 L0,120 Z"
            fill="rgba(255, 255, 255, 0.05)"
          />
          <path
            d="M0,84 C260,40 480,116 740,76 C960,42 1090,94 1200,72 L1200,120 L0,120 Z"
            fill="rgba(110, 231, 183, 0.07)"
          />
        </svg>
      </Box>

      {/* Floating animated leaves with parallax */}
      {FLOATING_LEAVES.map((leaf, index) => (
        <Box
          key={index}
          aria-hidden="true"
          sx={{
            position: 'absolute',
            top: leaf.top,
            left: leaf.left,
            display: { xs: index > 1 ? 'none' : 'block', sm: 'block' },
            transform: `translate3d(calc(var(--px, 0) * ${leaf.depth}px), calc(var(--py, 0) * ${leaf.depth}px), 0)`,
            transition: 'transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          <Box
            className={leaf.cls}
            sx={{
              color: '#A7F3D0',
              opacity: leaf.opacity,
              transform: `rotate(${leaf.rotate}deg)`,
            }}
          >
            <Leaf size={leaf.size} />
          </Box>
        </Box>
      ))}

      <CardContent
        sx={{
          p: { xs: 2.5, sm: 3, md: 3.5 },
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 3,
          position: 'relative',
          zIndex: 1,
        }}
      >
        {/* Preserved text & identity with staggered entrance */}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Box
            className="dfl-stagger-1"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.75,
              bgcolor: 'rgba(255, 255, 255, 0.14)',
              backdropFilter: 'blur(6px)',
              border: '1px solid rgba(167, 243, 208, 0.25)',
              px: 1.35,
              py: 0.45,
              borderRadius: '999px',
              mb: 1.15,
            }}
          >
            <Leaf size={13} color="#86EFAC" />
            <Typography
              variant="caption"
              sx={{ color: '#ECFDF5', fontWeight: 600, textTransform: 'capitalize', letterSpacing: '0.01em' }}
            >
              {todayLabel}
            </Typography>
          </Box>

          <Typography
            variant="h4"
            className="dfl-stagger-2"
            sx={{
              fontWeight: 800,
              color: '#FFFFFF',
              mb: 0.65,
              textShadow: '0 2px 10px rgba(4, 56, 37, 0.35)',
            }}
          >
            Bonjour, {userName || 'Administrateur'}
          </Typography>

          <Typography
            variant="body2"
            className="dfl-stagger-3"
            sx={{
              color: 'rgba(236, 253, 245, 0.88)',
              maxWidth: 560,
              lineHeight: 1.55,
            }}
          >
            Pilotez vos commandes, stocks de fruits & légumes frais et performances commerciales en temps réel.
          </Typography>
        </Box>

        {/* 3D Floating Product Showcase with Parallax & Hover */}
        <Box
          className="dfl-stagger-4"
          sx={{
            display: { xs: 'none', md: 'flex' },
            alignItems: 'center',
            gap: 1.75,
            flexShrink: 0,
            perspective: '900px',
            transform: 'translate3d(calc(var(--px, 0) * 10px), calc(var(--py, 0) * 8px), 0)',
            transition: 'transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <Box
            className="dfl-float-3d-a"
            sx={{
              borderRadius: '16px',
              overflow: 'hidden',
              border: '1.5px solid rgba(167, 243, 208, 0.48)',
              boxShadow: '0 16px 32px rgba(2, 44, 34, 0.42), 0 0 16px rgba(34, 197, 94, 0.2)',
              transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease',
              '&:hover': {
                transform: 'translateY(-6px) scale(1.06) rotateY(8deg)',
                boxShadow: '0 22px 40px rgba(2, 44, 34, 0.5), 0 0 24px rgba(74, 222, 128, 0.4)',
              },
            }}
          >
            <Box
              component="img"
              src="/store-assets/frais.webp"
              alt="Produits frais DFL Fresh"
              sx={{ width: 92, height: 92, objectFit: 'cover' }}
            />
          </Box>

          <Box
            className="dfl-float-3d-b"
            sx={{
              mt: -2,
              borderRadius: '16px',
              overflow: 'hidden',
              border: '1.5px solid rgba(167, 243, 208, 0.42)',
              boxShadow: '0 14px 28px rgba(2, 44, 34, 0.38), 0 0 14px rgba(34, 197, 94, 0.18)',
              transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease',
              '&:hover': {
                transform: 'translateY(-6px) scale(1.06) rotateY(-8deg)',
                boxShadow: '0 22px 40px rgba(2, 44, 34, 0.5), 0 0 24px rgba(74, 222, 128, 0.4)',
              },
            }}
          >
            <Box
              component="img"
              src="/store-assets/paniers.webp"
              alt="Paniers DFL Fresh"
              sx={{ width: 78, height: 78, objectFit: 'cover' }}
            />
          </Box>

          <Box
            className="dfl-float-3d-c"
            sx={{
              display: { xs: 'none', lg: 'block' },
              mt: 2.5,
              borderRadius: '14px',
              overflow: 'hidden',
              border: '1.5px solid rgba(167, 243, 208, 0.38)',
              boxShadow: '0 12px 24px rgba(2, 44, 34, 0.34)',
              transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease',
              '&:hover': {
                transform: 'translateY(-6px) scale(1.06) rotateY(6deg)',
                boxShadow: '0 20px 36px rgba(2, 44, 34, 0.48), 0 0 22px rgba(74, 222, 128, 0.35)',
              },
            }}
          >
            <Box
              component="img"
              src="/store-assets/fruits.webp"
              alt="Fruits DFL Fresh"
              sx={{ width: 66, height: 66, objectFit: 'cover' }}
            />
          </Box>
        </Box>
      </CardContent>
    </Card>
  )
}

export default WelcomeBanner

