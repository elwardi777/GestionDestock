import { PaletteMode } from '@mui/material'
import { createTheme } from '@mui/material/styles'

declare module '@mui/material/styles' {
  interface Palette {
    darkGreen: Palette['primary']
    lightGreen: Palette['primary']
  }
  interface PaletteOptions {
    darkGreen?: PaletteOptions['primary']
    lightGreen?: PaletteOptions['primary']
  }
}

export const COLORS = {
  darkGreen: '#064E35',
  primaryGreen: '#15803D',
  naturalGreen: '#22C55E',
  accentGreen: '#22C55E',
  lightGreen: '#ECFDF5',
  white: '#FFFFFF',
  background: '#F4F8F5',
  border: '#E2EBE5',
  textPrimary: '#172B21',
  textSecondary: '#78857D',
  success: '#15803D',
  warning: '#D97706',
  error: '#DC2626',
  info: '#0284C7',
}

export const SHADOWS = {
  card: '0 2px 14px rgba(6, 78, 53, 0.05)',
  cardHover: '0 12px 30px rgba(6, 78, 53, 0.10)',
  header: '0 1px 10px rgba(6, 78, 53, 0.06)',
}

export const RADIUS = {
  sm: 8,
  md: 14,
  lg: 18,
  pill: 999,
}

export const TRANSITIONS = {
  fast: 'all 0.18s cubic-bezier(0.22, 1, 0.36, 1)',
  smooth: 'all 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
}

export function createAppTheme(mode: PaletteMode = 'light') {
  const isDark = mode === 'dark'
  const bgDefault = isDark ? '#0B1913' : COLORS.background
  const bgPaper = isDark ? '#11241C' : COLORS.white
  const borderColor = isDark ? 'rgba(255, 255, 255, 0.09)' : COLORS.border
  const textPrimary = isDark ? '#ECFDF5' : COLORS.textPrimary
  const textSecondary = isDark ? '#9CAEA4' : COLORS.textSecondary

  return createTheme({
    palette: {
      mode,
      primary: {
        main: COLORS.primaryGreen,
        dark: COLORS.darkGreen,
        light: COLORS.naturalGreen,
        contrastText: '#fff',
      },
      secondary: {
        main: COLORS.naturalGreen,
        contrastText: '#fff',
      },
      success: { main: COLORS.success },
      warning: { main: COLORS.warning },
      error: { main: COLORS.error },
      info: { main: COLORS.info },
      background: {
        default: bgDefault,
        paper: bgPaper,
      },
      text: {
        primary: textPrimary,
        secondary: textSecondary,
      },
      darkGreen: {
        main: COLORS.darkGreen,
        contrastText: '#fff',
      },
      lightGreen: {
        main: COLORS.lightGreen,
      },
    },
    typography: {
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      h1: { fontWeight: 700, fontSize: 'clamp(1.65rem, 3vw, 2.25rem)', letterSpacing: '-0.02em' },
      h2: { fontWeight: 700, fontSize: 'clamp(1.4rem, 2.5vw, 1.875rem)', letterSpacing: '-0.015em' },
      h3: { fontWeight: 600, fontSize: 'clamp(1.2rem, 2vw, 1.5rem)', letterSpacing: '-0.01em' },
      h4: { fontWeight: 700, fontSize: 'clamp(1.15rem, 1.8vw, 1.45rem)', letterSpacing: '-0.015em' },
      h5: { fontWeight: 600, fontSize: 'clamp(1rem, 1.4vw, 1.125rem)' },
      h6: { fontWeight: 600, fontSize: '0.98rem' },
      body1: { fontSize: '0.95rem' },
      body2: { fontSize: '0.875rem' },
    },
    shape: {
      borderRadius: 12,
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            borderRadius: RADIUS.sm,
            boxShadow: 'none',
            transition: TRANSITIONS.fast,
            '&:hover': { boxShadow: 'none' },
            '&:active': { transform: 'scale(0.98)' },
          },
          containedPrimary: {
            '&:hover': {
              backgroundColor: COLORS.darkGreen,
            },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: RADIUS.md,
            boxShadow: isDark ? '0 4px 18px rgba(0, 0, 0, 0.35)' : SHADOWS.card,
            border: `1px solid ${borderColor}`,
            backgroundImage: 'none',
            transition: TRANSITIONS.smooth,
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            borderRadius: RADIUS.md,
            backgroundImage: 'none',
          },
        },
      },
      MuiTextField: {
        styleOverrides: {
          root: {
            '& .MuiOutlinedInput-root': {
              borderRadius: RADIUS.sm,
              '& fieldset': { borderColor },
              '&:hover fieldset': { borderColor: COLORS.naturalGreen },
              '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                borderColor: COLORS.primaryGreen,
              },
            },
            '& label.Mui-focused': {
              color: COLORS.primaryGreen,
            },
          },
        },
      },
      MuiTableHead: {
        styleOverrides: {
          root: {
            '& .MuiTableCell-head': {
              backgroundColor: isDark ? '#152C22' : '#F4F8F5',
              fontWeight: 700,
              color: textSecondary,
              fontSize: '0.75rem',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              borderBottom: `1px solid ${borderColor}`,
              whiteSpace: 'nowrap',
            },
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            transition: 'background-color 0.15s ease',
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { borderRadius: 6, fontWeight: 600 },
        },
      },
      MuiTableContainer: {
        styleOverrides: {
          root: {
            width: '100%',
            overflowX: 'auto',
            overflowY: 'visible',
            border: `1px solid ${borderColor}`,
            boxShadow: isDark ? '0 4px 18px rgba(0, 0, 0, 0.35)' : SHADOWS.card,
          },
        },
      },
      MuiDialog: {
        defaultProps: {
          scroll: 'paper',
        },
        styleOverrides: {
          paper: {
            maxHeight: 'calc(100dvh - 32px)',
            borderRadius: RADIUS.md,
            '@media (max-width: 599.95px)': {
              margin: 12,
              width: 'calc(100% - 24px)',
              maxWidth: 'calc(100% - 24px)',
              maxHeight: 'calc(100dvh - 24px)',
            },
          },
        },
      },
      MuiDialogContent: {
        styleOverrides: {
          root: {
            overflowY: 'auto',
          },
        },
      },
    },
  })
}

export const theme = createAppTheme('light')
