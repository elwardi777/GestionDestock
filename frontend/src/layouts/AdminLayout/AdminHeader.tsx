import React, { useMemo, useState } from 'react'
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Popover,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material'
import { Bell, CheckCheck, ChevronDown, Menu as MenuIcon } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../contexts/AuthContext'
import { notificationsApi } from '../../services/api'
import { COLORS } from '../../theme/theme'
import { useLiveSync } from '../../ws'

interface Props {
  onMenuClick: () => void
}

const AdminHeader: React.FC<Props> = ({ onMenuClick }) => {
  const { user, logout } = useAuth()
  const queryClient = useQueryClient()
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const [notifAnchor, setNotifAnchor] = useState<null | HTMLElement>(null)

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

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: 'white',
        borderBottom: `1px solid ${COLORS.border}`,
        zIndex: (theme) => theme.zIndex.drawer - 1,
      }}
    >
      <Toolbar sx={{ gap: 1, px: { xs: 1.5, sm: 2.5 } }}>
        <IconButton
          onClick={onMenuClick}
          aria-label="Ouvrir le menu"
          sx={{ display: { md: 'none' }, color: COLORS.textPrimary }}
        >
          <MenuIcon size={22} />
        </IconButton>

        <Box sx={{ flexGrow: 1 }} />

        <Tooltip title="Notifications">
          <IconButton
            onClick={(e) => setNotifAnchor(e.currentTarget)}
            aria-label="Notifications"
            sx={{ color: COLORS.textSecondary }}
          >
            <Badge badgeContent={unreadCount} color="error">
              <Bell size={20} />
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
              width: { xs: 'calc(100vw - 24px)', sm: 340 },
              maxWidth: 360,
              mt: 1,
              borderRadius: '12px',
              border: `1px solid ${COLORS.border}`,
              boxShadow: '0 14px 32px rgba(23, 71, 45, 0.14)',
            },
          }}
        >
          <Box sx={{ px: 2, py: 1.25, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: COLORS.textPrimary }}>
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
          <Box sx={{ maxHeight: 320, overflowY: 'auto' }}>
            {(!notifications || notifications.length === 0) ? (
              <Typography variant="body2" sx={{ p: 3, textAlign: 'center', color: COLORS.textSecondary }}>
                Aucune notification
              </Typography>
            ) : (
              notifications.slice(0, 15).map((n: any) => (
                <Box
                  key={n.id}
                  onClick={() => !n.is_read && markReadMutation.mutate(n.id)}
                  sx={{
                    px: 2,
                    py: 1.25,
                    cursor: n.is_read ? 'default' : 'pointer',
                    bgcolor: n.is_read ? '#FFFFFF' : '#F4F9F5',
                    borderBottom: `1px solid ${COLORS.border}`,
                    '&:hover': { bgcolor: n.is_read ? '#FAFCFA' : '#E8F5E9' },
                  }}
                >
                  <Typography variant="body2" sx={{ fontWeight: n.is_read ? 500 : 700, color: COLORS.textPrimary }}>
                    {n.title}
                  </Typography>
                  <Typography variant="caption" sx={{ color: COLORS.textSecondary, display: 'block' }}>
                    {n.message}
                  </Typography>
                </Box>
              ))
            )}
          </Box>
        </Popover>

        <Box
          sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer', ml: { xs: 0.5, sm: 1 } }}
          onClick={(e) => setAnchorEl(e.currentTarget)}
        >
          <Avatar sx={{ bgcolor: COLORS.primaryGreen, width: 34, height: 34, fontSize: '0.85rem' }}>
            {user?.full_name.charAt(0)}
          </Avatar>
          <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
            <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2, color: COLORS.textPrimary }}>
              {user?.full_name}
            </Typography>
            <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontSize: '0.7rem' }}>
              {user?.role}
            </Typography>
          </Box>
          <ChevronDown size={16} color={COLORS.textSecondary} />
        </Box>

        <Menu anchorEl={anchorEl} open={!!anchorEl} onClose={() => setAnchorEl(null)}>
          <MenuItem onClick={() => { setAnchorEl(null); logout() }}>
            Déconnexion
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  )
}

export default AdminHeader
