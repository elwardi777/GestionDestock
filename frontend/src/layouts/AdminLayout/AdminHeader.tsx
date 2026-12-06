import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Fade,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Popover,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  Bell,
  CheckCheck,
  ChevronDown,
  LogOut,
  Menu as MenuIcon,
  Settings,
  User as UserIcon,
  ChevronRight,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../contexts/AuthContext'
import { useThemeMode } from '../../contexts/ThemeModeContext'
import { authApi, notificationsApi } from '../../services/api'
import { useAppSnackbar as useSnackbar } from '../../components/notifications/ToastProvider'
import { COLORS } from '../../theme/theme'
import { useLiveSync } from '../../ws'

interface Props {
  onMenuClick: () => void
}

const AdminHeader: React.FC<Props> = ({ onMenuClick }) => {
  const navigate = useNavigate()
  const { user, logout, updateUser } = useAuth()
  const { mode } = useThemeMode()
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const hoverTimerRef = React.useRef<number | null>(null)
  const [notifAnchor, setNotifAnchor] = useState<null | HTMLElement>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileForm, setProfileForm] = useState({ full_name: '', phone: '' })
  const notifBellRef = React.useRef<HTMLButtonElement | null>(null)
  const [prevUnreadCount, setPrevUnreadCount] = useState(0)
  const [animatedCount, setAnimatedCount] = useState(0)
  const [badgeAnimated, setBadgeAnimated] = useState(false)
  const animationRef = React.useRef<number | null>(null)

  const updateProfileMutation = useMutation({
    mutationFn: (data: { full_name: string; phone: string }) => authApi.updateMe(data),
    onSuccess: (res) => {
      if (res.data) updateUser(res.data)
      setProfileOpen(false)
      enqueueSnackbar('Profil mis à jour', { variant: 'success' })
    },
    onError: (err: any) => enqueueSnackbar(err?.response?.data?.detail || 'Erreur lors de la mise à jour', { variant: 'error' }),
  })

  const { data: notifications = [], refetch: refetchNotifs } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list().then((r) => r.data),
    enabled: Boolean(user),
  })

  useLiveSync(['notifications'], () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] })
    refetchNotifs()
  })

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const unreadCount = useMemo(
    () => (Array.isArray(notifications) ? notifications.filter((n: any) => !n.is_read).length : 0),
    [notifications]
  )

  // Ensure animatedCount is always in sync with unreadCount
  useEffect(() => {
    setAnimatedCount(unreadCount)
  }, [unreadCount])

  // Smooth number counting animation when count increases
  useEffect(() => {
    if (unreadCount > prevUnreadCount) {
      setBadgeAnimated(true)
      const timer = setTimeout(() => setBadgeAnimated(false), 800)

      // Smooth counting animation
      const duration = 600
      const startTime = performance.now()
      const startValue = prevUnreadCount
      const endValue = unreadCount

      const animateCount = (currentTime: number) => {
        const elapsed = currentTime - startTime
        const progress = Math.min(elapsed / duration, 1)
        // Easing function: easeOutExpo
        const easeOutExpo = (t: number) => t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
        const easedProgress = easeOutExpo(progress)
        const currentValue = Math.round(startValue + (endValue - startValue) * easedProgress)
        setAnimatedCount(currentValue)

        if (progress < 1) {
          animationRef.current = requestAnimationFrame(animateCount)
        } else {
          setAnimatedCount(endValue)
        }
      }

      animationRef.current = requestAnimationFrame(animateCount)

      setPrevUnreadCount(unreadCount)

      return () => {
        clearTimeout(timer)
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current)
        }
      }
    } else {
      setPrevUnreadCount(unreadCount)
    }
  }, [unreadCount, prevUnreadCount])

  const isDark = mode === 'dark'

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: isDark ? 'rgba(17, 36, 28, 0.9)' : 'rgba(255, 255, 255, 0.92)',
        backdropFilter: 'blur(10px)',
        borderBottom: '1px solid',
        borderColor: isDark ? 'rgba(255,255,255,0.08)' : COLORS.border,
        color: 'text.primary',
        zIndex: (theme) => theme.zIndex.drawer - 1,
      }}
    >
      <Toolbar sx={{ gap: { xs: 1, sm: 2 }, px: { xs: 1.5, sm: 2.5, md: 3.5 }, minHeight: { xs: 64, sm: 70 } }}>
        <IconButton
          onClick={onMenuClick}
          aria-label="Ouvrir le menu"
          sx={{
            display: { xs: 'none', md: 'none' },
            color: 'text.primary',
            bgcolor: isDark ? 'rgba(255,255,255,0.06)' : COLORS.background,
            borderRadius: '10px',
          }}
        >
          <MenuIcon size={20} />
        </IconButton>

        <Box sx={{ flexGrow: 1, display: { xs: 'none', sm: 'block' } }} />

        {/* Notifications */}
        <Tooltip title="Notifications">
          <IconButton
            ref={notifBellRef}
            onClick={(e) => setNotifAnchor(e.currentTarget)}
            aria-label="Notifications"
            sx={{
              display: { xs: 'inline-flex', sm: 'inline-flex' },
              color: 'text.secondary',
              bgcolor: isDark ? 'rgba(255,255,255,0.06)' : COLORS.background,
              borderRadius: '10px',
              width: 38,
              height: 38,
              position: 'relative',
              '&:hover': {
                color: COLORS.primaryGreen,
                bgcolor: isDark ? 'rgba(34,197,94,0.15)' : COLORS.lightGreen,
              },
            }}
          >
            <Badge
              badgeContent={unreadCount > 9 ? '9+' : animatedCount}
              color="error"
              invisible={unreadCount === 0}
              sx={{
                '& .MuiBadge-badge': {
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  minWidth: 18,
                  height: 18,
                  padding: '0 4px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'absolute',
                  top: 2,
                  right: 2,
                  transform: 'translate(50%, -50%)',
                  ...(badgeAnimated && {
                    animation: 'badge-pop 0.8s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
                    '@keyframes badge-pop': {
                      '0%': {
                        transform: 'translate(50%, -50%) scale(0.5)',
                        opacity: 0,
                      },
                      '50%': {
                        transform: 'translate(50%, -50%) scale(1.3)',
                        opacity: 1,
                      },
                      '70%': {
                        transform: 'translate(50%, -50%) scale(0.95)',
                      },
                      '100%': {
                        transform: 'translate(50%, -50%) scale(1)',
                      },
                    },
                  }),
                  ...(unreadCount > 0 && {
                    animation: 'badge-pulse 2s ease-in-out infinite',
                    '@keyframes badge-pulse': {
                      '0%, 100%': {
                        boxShadow: '0 0 0 0 rgba(211, 47, 47, 0.4)',
                      },
                      '50%': {
                        boxShadow: '0 0 0 6px rgba(211, 47, 47, 0)',
                      },
                    },
                  }),
                },
              }}
            >
              <Bell size={18} />
            </Badge>
          </IconButton>
        </Tooltip>

        <Popover
          open={Boolean(notifAnchor)}
          anchorEl={notifAnchor}
          onClose={() => setNotifAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          PaperProps={{
            sx: {
              width: { xs: 'calc(100vw - 24px)', sm: 360 },
              maxWidth: 380,
              mt: 1.25,
              borderRadius: '14px',
              border: '1px solid',
              borderColor: isDark ? 'rgba(255,255,255,0.1)' : COLORS.border,
              boxShadow: '0 16px 36px rgba(6, 78, 53, 0.14)',
            },
          }}
        >
          <Box sx={{ px: 2, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Notifications ({unreadCount})
            </Typography>
            {unreadCount > 0 && (
              <Button
                size="small"
                startIcon={<CheckCheck size={14} />}
                onClick={() => markAllMutation.mutate()}
                sx={{ fontSize: '0.72rem', color: COLORS.primaryGreen }}
              >
                Tout lire
              </Button>
            )}
          </Box>
          <Divider />
          <Box sx={{ maxHeight: 340, overflowY: 'auto' }}>
            {!notifications || notifications.length === 0 ? (
              <Typography variant="body2" sx={{ p: 3.5, textAlign: 'center', color: 'text.secondary' }}>
                Aucune notification pour le moment
              </Typography>
            ) : (
              notifications.slice(0, 15).map((n: any) => (
                <Box
                  key={n.id}
                  onClick={() => {
                    if (!n.is_read) markReadMutation.mutate(n.id)
                    if (n.entity_id) {
                      setNotifAnchor(null)
                      navigate(`/admin/orders?detailOrderId=${n.entity_id}`)
                    }
                  }}
                  sx={{
                    px: 2,
                    py: 1.35,
                    cursor: n.entity_id || !n.is_read ? 'pointer' : 'default',
                    bgcolor: n.is_read
                      ? 'transparent'
                      : isDark
                        ? 'rgba(34, 197, 94, 0.08)'
                        : '#F0FDF4',
                    borderBottom: '1px solid',
                    borderColor: isDark ? 'rgba(255,255,255,0.06)' : COLORS.border,
                    transition: 'background-color 0.15s ease',
                    '&:hover': {
                      bgcolor: isDark ? 'rgba(255,255,255,0.04)' : COLORS.lightGreen,
                    },
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: n.is_read ? 500 : 700 }}>
                      {n.title}
                    </Typography>
                    {!n.is_read && (
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: COLORS.accentGreen, flexShrink: 0 }} />
                    )}
                  </Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    {n.message}
                  </Typography>
                </Box>
              ))
            )}
          </Box>
        </Popover>

        {/* Admin Profile Trigger */}
        <Box
          role="button"
          tabIndex={0}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchorEl)}
          onClick={(e) => {
            if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current)
            setAnchorEl(e.currentTarget)
          }}
          onMouseEnter={(e) => {
            const target = e.currentTarget
            if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current)
            hoverTimerRef.current = window.setTimeout(() => {
              setAnchorEl(target)
            }, 220)
          }}
          onMouseLeave={() => {
            if (hoverTimerRef.current) {
              window.clearTimeout(hoverTimerRef.current)
              hoverTimerRef.current = null
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setAnchorEl(e.currentTarget)
            }
          }}
          sx={{
            display: { xs: 'flex', sm: 'flex' },
            alignItems: 'center',
            gap: 1.25,
            cursor: 'pointer',
            pl: { xs: 0.5, sm: 0.85 },
            pr: { xs: 0.75, sm: 1.25 },
            py: 0.5,
            borderRadius: '999px',
            border: '1px solid',
            borderColor: Boolean(anchorEl)
              ? COLORS.primaryGreen
              : isDark
                ? 'rgba(255,255,255,0.12)'
                : COLORS.border,
            bgcolor: Boolean(anchorEl)
              ? isDark
                ? 'rgba(34,197,94,0.12)'
                : '#ECFDF5'
              : isDark
                ? 'rgba(255,255,255,0.03)'
                : '#FFFFFF',
            boxShadow: Boolean(anchorEl) ? '0 0 0 3px rgba(21, 128, 61, 0.12)' : '0 1px 3px rgba(6, 78, 53, 0.04)',
            transition: 'all 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
            '&:hover': {
              borderColor: COLORS.primaryGreen,
              bgcolor: isDark ? 'rgba(34,197,94,0.09)' : '#F0FDF4',
              boxShadow: '0 4px 12px rgba(6, 78, 53, 0.08)',
            },
            '&:active': {
              transform: 'scale(0.985)',
            },
          }}
        >
          <Box sx={{ position: 'relative', flexShrink: 0 }}>
            <Avatar
              sx={{
                background: `linear-gradient(135deg, ${COLORS.darkGreen} 0%, ${COLORS.primaryGreen} 100%)`,
                color: '#FFFFFF',
                fontWeight: 800,
                width: 34,
                height: 34,
                fontSize: '0.875rem',
                boxShadow: '0 2px 6px rgba(6, 78, 53, 0.22)',
              }}
            >
              {(user?.full_name || 'Administrateur DFL Fresh').charAt(0).toUpperCase()}
            </Avatar>
            <Box
              sx={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: 9,
                height: 9,
                borderRadius: '50%',
                bgcolor: COLORS.accentGreen,
                border: '2px solid',
                borderColor: isDark ? '#11241C' : '#FFFFFF',
              }}
            />
          </Box>

          <Box sx={{ display: { xs: 'none', sm: 'block' }, minWidth: 0, pr: 0.25 }}>
            <Typography
              variant="body2"
              sx={{ fontWeight: 700, lineHeight: 1.2, color: 'text.primary', fontSize: '0.84rem' }}
              noWrap
            >
              {user?.full_name || 'Administrateur DFL Fresh'}
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                fontSize: '0.7rem',
                fontWeight: 500,
                display: 'block',
                lineHeight: 1.2,
                textTransform: 'capitalize',
              }}
              noWrap
            >
              {user?.role === 'administrator' ? 'Administrator' : user?.role || 'Administrator'}
            </Typography>
          </Box>

          <ChevronDown
            size={15}
            color={COLORS.textSecondary}
            style={{
              transition: 'transform 0.22s ease',
              transform: Boolean(anchorEl) ? 'rotate(180deg)' : 'rotate(0deg)',
              flexShrink: 0,
            }}
          />
        </Box>

        {/* Floating Profile Dropdown */}
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={() => setAnchorEl(null)}
          transitionDuration={260}
          TransitionComponent={Fade}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            paper: {
              sx: {
                mt: 1.25,
                width: 276,
                maxWidth: 'calc(100vw - 24px)',
                borderRadius: '16px',
                bgcolor: isDark ? '#11241C' : '#FFFFFF',
                border: '1px solid',
                borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2EBE5',
                boxShadow: '0 18px 40px rgba(6, 78, 53, 0.14), 0 2px 8px rgba(6, 78, 53, 0.06)',
                overflow: 'hidden',
                p: 0,
              },
            },
          }}
          MenuListProps={{
            sx: { p: 0 },
          }}
        >
          {/* Profile Header */}
          <Box
            sx={{
              px: 2.25,
              py: 2,
              background: isDark
                ? 'linear-gradient(135deg, rgba(6, 78, 53, 0.5) 0%, rgba(21, 128, 61, 0.25) 100%)'
                : 'linear-gradient(135deg, rgba(6, 78, 53, 0.05) 0%, rgba(34, 197, 94, 0.09) 100%)',
              borderBottom: '1px solid',
              borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2EBE5',
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
            }}
          >
            <Box sx={{ position: 'relative', flexShrink: 0 }}>
              <Avatar
                sx={{
                  width: 46,
                  height: 46,
                  fontSize: '1.1rem',
                  fontWeight: 800,
                  color: '#FFFFFF',
                  background: `linear-gradient(135deg, ${COLORS.darkGreen} 0%, ${COLORS.primaryGreen} 65%, ${COLORS.accentGreen} 100%)`,
                  boxShadow: '0 6px 14px rgba(6, 78, 53, 0.24)',
                }}
              >
                {(user?.full_name || 'Administrateur DFL Fresh').charAt(0).toUpperCase()}
              </Avatar>
              <Box
                title="En ligne"
                sx={{
                  position: 'absolute',
                  bottom: 1,
                  right: 1,
                  width: 11,
                  height: 11,
                  borderRadius: '50%',
                  bgcolor: COLORS.accentGreen,
                  border: '2px solid',
                  borderColor: isDark ? '#11241C' : '#FFFFFF',
                }}
              />
            </Box>

            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography
                variant="body2"
                sx={{ fontWeight: 700, color: 'text.primary', lineHeight: 1.25 }}
                noWrap
              >
                {user?.full_name || 'Administrateur DFL Fresh'}
              </Typography>
              {user?.email && (
                <Typography
                  variant="caption"
                  sx={{ color: 'text.secondary', display: 'block', fontSize: '0.72rem', mt: 0.15 }}
                  noWrap
                >
                  {user.email}
                </Typography>
              )}
              <Chip
                label={user?.role === 'administrator' ? 'Administrator' : user?.role || 'Administrator'}
                size="small"
                sx={{
                  mt: 0.75,
                  height: 20,
                  fontSize: '0.67rem',
                  fontWeight: 700,
                  textTransform: 'capitalize',
                  bgcolor: isDark ? 'rgba(34, 197, 94, 0.18)' : '#DCFCE7',
                  color: isDark ? '#86EFAC' : COLORS.primaryGreen,
                  border: '1px solid',
                  borderColor: isDark ? 'rgba(34, 197, 94, 0.3)' : 'rgba(21, 128, 61, 0.2)',
                  '& .MuiChip-label': { px: 1 },
                }}
              />
            </Box>
          </Box>

          {/* Menu Items */}
          <Box sx={{ p: 1 }}>
            <MenuItem
              onClick={() => {
                setAnchorEl(null)
                setProfileForm({
                  full_name: user?.full_name || '',
                  phone: user?.phone || '',
                })
                setProfileOpen(true)
              }}
              sx={{
                borderRadius: '10px',
                px: 1.5,
                py: 1.1,
                gap: 1.5,
                fontSize: '0.865rem',
                fontWeight: 500,
                color: 'text.primary',
                transition: 'all 0.15s ease',
                '&:hover': {
                  bgcolor: isDark ? 'rgba(34, 197, 94, 0.12)' : '#ECFDF5',
                  color: COLORS.primaryGreen,
                  '& .dfl-menu-icon': { color: COLORS.primaryGreen },
                },
              }}
            >
              <UserIcon size={17} className="dfl-menu-icon" color={COLORS.textSecondary} />
              Mon profil
            </MenuItem>

            <MenuItem
              onClick={() => {
                setAnchorEl(null)
                navigate('/admin/settings')
              }}
              sx={{
                borderRadius: '10px',
                px: 1.5,
                py: 1.1,
                gap: 1.5,
                fontSize: '0.865rem',
                fontWeight: 500,
                color: 'text.primary',
                transition: 'all 0.15s ease',
                '&:hover': {
                  bgcolor: isDark ? 'rgba(34, 197, 94, 0.12)' : '#ECFDF5',
                  color: COLORS.primaryGreen,
                  '& .dfl-menu-icon': { color: COLORS.primaryGreen },
                },
              }}
            >
              <Settings size={17} className="dfl-menu-icon" color={COLORS.textSecondary} />
              Paramètres du compte
            </MenuItem>

            <MenuItem
              onClick={() => {
                setAnchorEl(null)
                if (notifBellRef.current) {
                  setNotifAnchor(notifBellRef.current)
                }
              }}
              sx={{
                borderRadius: '10px',
                px: 1.5,
                py: 1.1,
                gap: 1.5,
                fontSize: '0.865rem',
                fontWeight: 500,
                color: 'text.primary',
                justifyContent: 'space-between',
                transition: 'all 0.15s ease',
                '&:hover': {
                  bgcolor: isDark ? 'rgba(34, 197, 94, 0.12)' : '#ECFDF5',
                  color: COLORS.primaryGreen,
                  '& .dfl-menu-icon': { color: COLORS.primaryGreen },
                },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Bell size={17} className="dfl-menu-icon" color={COLORS.textSecondary} />
                Notifications
              </Box>
              {unreadCount > 0 && (
                <Box
                  sx={{
                    minWidth: 20,
                    height: 20,
                    px: 0.75,
                    borderRadius: '999px',
                    bgcolor: COLORS.primaryGreen,
                    color: '#FFFFFF',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {unreadCount}
                </Box>
              )}
            </MenuItem>

            <Divider sx={{ my: 0.85, borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2EBE5' }} />

            <MenuItem
              onClick={() => {
                setAnchorEl(null)
                logout()
              }}
              sx={{
                borderRadius: '10px',
                px: 1.5,
                py: 1.1,
                gap: 1.5,
                fontSize: '0.865rem',
                fontWeight: 600,
                color: '#DC2626',
                transition: 'all 0.15s ease',
                '&:hover': {
                  bgcolor: isDark ? 'rgba(220, 38, 38, 0.16)' : '#FEF2F2',
                  color: '#B91C1C',
                },
              }}
            >
              <LogOut size={17} />
              Déconnexion
            </MenuItem>
          </Box>
        </Menu>

        {/* Mon profil Modal */}
        <Dialog
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          maxWidth="xs"
          fullWidth
        >
          <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>Mon profil</DialogTitle>
          <DialogContent sx={{ pt: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5, pt: 0.5 }}>
              <Avatar
                sx={{
                  width: 48,
                  height: 48,
                  fontWeight: 800,
                  background: `linear-gradient(135deg, ${COLORS.darkGreen} 0%, ${COLORS.primaryGreen} 100%)`,
                }}
              >
                {(user?.full_name || 'A').charAt(0).toUpperCase()}
              </Avatar>
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  {user?.email}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>
                  Rôle : {user?.role}
                </Typography>
              </Box>
            </Box>
            <TextField
              fullWidth
              size="small"
              label="Nom complet"
              value={profileForm.full_name}
              onChange={(e) => setProfileForm((p) => ({ ...p, full_name: e.target.value }))}
              sx={{ mb: 2 }}
            />
            <TextField
              fullWidth
              size="small"
              label="Téléphone"
              value={profileForm.phone}
              onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.25 }}>
            <Button onClick={() => setProfileOpen(false)} color="inherit">
              Annuler
            </Button>
            <Button
              variant="contained"
              disabled={updateProfileMutation.isPending || !profileForm.full_name.trim()}
              onClick={() => updateProfileMutation.mutate(profileForm)}
              sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}
            >
              Enregistrer
            </Button>
          </DialogActions>
        </Dialog>
      </Toolbar>
    </AppBar>
  )
}

export default AdminHeader
