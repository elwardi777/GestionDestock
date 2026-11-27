import React, { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Drawer, Box, Typography, List, ListItemButton, ListItemIcon,
  ListItemText, Divider, Avatar, IconButton, Tooltip
} from '@mui/material'
import {
  LayoutDashboard, Users, Package, Warehouse, ShoppingCart,
  Truck, Tag, BarChart2, FileText, Settings, LogOut, Store, PanelLeftClose, PanelLeftOpen
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

const SIDEBAR_BG = '#164B32'
const ACTIVE_GREEN = '#218C38'

interface NavItem {
  label: string
  path: string
  icon: React.ReactNode
  permission?: string
  roles?: string[]
}

interface NavSection {
  section: string
  items: NavItem[]
}

const NAV_SECTIONS: NavSection[] = [
  {
    section: 'GÉNÉRAL',
    items: [
      { label: 'Tableau de bord', path: '/admin', icon: <LayoutDashboard size={18} />, permission: 'dashboard' },
    ],
  },
  {
    section: 'GESTION',
    items: [
      { label: 'Utilisateurs', path: '/admin/users', icon: <Users size={18} />, permission: 'users' },
      {
        label: 'Clients & Besoins',
        path: '/admin/clients',
        icon: <Store size={18} />,
        permission: 'clients',
        roles: ['administrator', 'admin', 'commercial'],
      },
      { label: 'Catalogue produits', path: '/admin/products', icon: <Package size={18} />, permission: 'products' },
      { label: 'Gestion du stock', path: '/admin/stock', icon: <Warehouse size={18} />, permission: 'stock' },
      { label: 'Commandes', path: '/admin/orders', icon: <ShoppingCart size={18} />, permission: 'orders' },
      { label: 'Livraisons', path: '/admin/deliveries', icon: <Truck size={18} />, permission: 'deliveries' },
      { label: 'Promotions & Packs', path: '/admin/promotions', icon: <Tag size={18} />, permission: 'promotions' },
    ],
  },
  {
    section: 'FINANCE',
    items: [
      { label: 'Finances & Rapports', path: '/admin/finance', icon: <BarChart2 size={18} />, permission: 'finance' },
    ],
  },
  {
    section: 'SYSTÈME',
    items: [
      { label: "Journal d'activité", path: '/admin/audit', icon: <FileText size={18} />, permission: 'audit' },
      { label: 'Paramètres', path: '/admin/settings', icon: <Settings size={18} />, permission: 'settings' },
    ],
  },
]

interface Props {
  open: boolean
  onClose: () => void
  width: number
  collapsed: boolean
  onToggleCollapse: () => void
}

const AdminSidebar: React.FC<Props> = ({ open, onClose, width, collapsed, onToggleCollapse }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, hasPermission, logout } = useAuth()
  const [logoHovered, setLogoHovered] = useState(false)

  const isActive = (path: string) => {
    if (path === '/admin') return location.pathname === '/admin'
    return location.pathname.startsWith(path)
  }

  const canSee = (item: NavItem) => {
    const role = (user?.role || '').toLowerCase().trim()
    if (role === 'administrator' || role === 'admin') return true
    if (item.roles && item.roles.includes(role)) return true
    if (!item.permission) return true
    return hasPermission(item.permission, 'view')
  }

  const content = (
    <Box sx={{
      width,
      height: '100%',
      minHeight: '100dvh',
      bgcolor: SIDEBAR_BG,
      display: 'flex',
      flexDirection: 'column',
      color: 'white',
      m: 0,
      p: 0,
      overflow: 'hidden',
      transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
    }}>
      {/* Logo Section */}
      <Box
        sx={{
          bgcolor: SIDEBAR_BG,
          p: collapsed ? 2 : 2.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'flex-start',
          gap: collapsed ? 0 : 1.5,
          position: 'relative',
          minHeight: collapsed ? 80 : 72,
          flexShrink: 0,
        }}
        onMouseEnter={() => collapsed && setLogoHovered(true)}
        onMouseLeave={() => setLogoHovered(false)}
      >
        {collapsed ? (
          // Collapsed: Logo with hover interaction - optimized for dark background
          <>
            <Box
              component="img"
              src="/logo.png"
              alt="DFL Fresh"
              sx={{
                height: 52,
                width: 'auto',
                objectFit: 'contain',
                opacity: logoHovered ? 0 : 1,
                transition: 'opacity 0.2s ease, transform 0.2s ease',
                position: 'absolute',
                left: '50%',
                top: '50%',
                transform: logoHovered ? 'translate(-50%, -50%) scale(0.95)' : 'translate(-50%, -50%) scale(1)',
              }}
            />
            <IconButton
              onClick={onToggleCollapse}
              sx={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
                opacity: logoHovered ? 1 : 0,
                transition: 'opacity 0.2s ease, transform 0.2s ease',
                bgcolor: 'rgba(255,255,255,0.1)',
                color: 'white',
                '&:hover': {
                  bgcolor: 'rgba(255,255,255,0.2)',
                  transform: 'translate(-50%, -50%) scale(1.1)',
                },
              }}
            >
              <PanelLeftOpen size={24} />
            </IconButton>
          </>
        ) : (
          // Expanded: Centered logo without any frame + subtle hover effect + collapse button
          <>
            <Box
              component="img"
              src="/logo.png"
              alt="DFL Fresh"
              className="dfl-fade-in"
              onClick={() => {
                navigate('/admin')
                onClose()
              }}
              sx={{
                height: 50,
                width: 'auto',
                objectFit: 'contain',
                flex: 1,
                maxWidth: 180,
                mx: 'auto',
                cursor: 'pointer',
                filter: 'drop-shadow(0 2px 6px rgba(0, 0, 0, 0.18))',
                transition: 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), filter 0.3s ease',
                '&:hover': {
                  transform: 'rotate(-180deg) scale(1.04)',
                  filter: 'drop-shadow(0 4px 12px rgba(76, 175, 80, 0.42))',
                },
                '&:active': {
                  transform: 'rotate(-180deg) scale(0.97)',
                },
              }}
            />
            <IconButton
              onClick={onToggleCollapse}
              sx={{
                color: 'rgba(255,255,255,0.7)',
                '&:hover': {
                  color: 'white',
                  bgcolor: 'rgba(255,255,255,0.1)',
                },
                transition: 'all 0.2s',
              }}
            >
              <PanelLeftClose size={20} />
            </IconButton>
          </>
        )}
      </Box>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)' }} />

      <Box
        sx={{
          flexGrow: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          py: 1,
          bgcolor: SIDEBAR_BG,
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          scrollbarGutter: 'auto',
          '&::-webkit-scrollbar': {
            display: 'none',
            width: 0,
            height: 0,
          },
          '&::-webkit-scrollbar-track': {
            display: 'none',
            background: 'transparent',
          },
          '&::-webkit-scrollbar-thumb': {
            display: 'none',
          },
        }}
      >
        {NAV_SECTIONS.map((section) => {
          const visibleItems = section.items.filter(canSee)
          if (visibleItems.length === 0) return null
          return (
            <Box key={section.section} sx={{ mb: 1 }}>
              {!collapsed && (
                <Typography variant="caption" sx={{
                  color: 'rgba(255,255,255,0.4)',
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  px: 3, py: 1,
                  display: 'block',
                }}>
                  {section.section}
                </Typography>
              )}
              <List dense disablePadding>
                {visibleItems.map((item) => (
                  <Tooltip
                    key={item.path}
                    title={collapsed ? item.label : ''}
                    placement="right"
                    arrow
                    disableHoverListener={!collapsed}
                  >
                    <ListItemButton
                      onClick={() => {
                        navigate(item.path)
                        onClose()
                      }}
                      sx={{
                        mx: collapsed ? 1 : 1.5,
                        mb: 0.5,
                        borderRadius: 2,
                        color: isActive(item.path) ? 'white' : 'rgba(255,255,255,0.7)',
                        bgcolor: isActive(item.path) ? ACTIVE_GREEN : 'transparent',
                        justifyContent: collapsed ? 'center' : 'flex-start',
                        px: collapsed ? 2 : 3,
                        '&:hover': {
                          bgcolor: isActive(item.path) ? ACTIVE_GREEN : 'rgba(255,255,255,0.08)',
                          color: 'white',
                        },
                        transition: 'all 0.2s',
                      }}
                    >
                      <ListItemIcon sx={{ color: 'inherit', minWidth: collapsed ? 'auto' : 36, mr: collapsed ? 0 : 0 }}>
                        {item.icon}
                      </ListItemIcon>
                      {!collapsed && (
                        <ListItemText
                          primary={item.label}
                          primaryTypographyProps={{ fontSize: '0.875rem', fontWeight: isActive(item.path) ? 600 : 400 }}
                        />
                      )}
                    </ListItemButton>
                  </Tooltip>
                ))}
              </List>
            </Box>
          )
        })}
      </Box>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)' }} />

      <Box sx={{ p: 2, bgcolor: SIDEBAR_BG, flexShrink: 0 }}>
        {!collapsed ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
            <Avatar sx={{ bgcolor: ACTIVE_GREEN, width: 36, height: 36, fontSize: '0.875rem' }}>
              {user?.full_name.charAt(0).toUpperCase()}
            </Avatar>
            <Box sx={{ overflow: 'hidden' }}>
              <Typography variant="body2" sx={{ color: 'white', fontWeight: 600, lineHeight: 1.2 }} noWrap>
                {user?.full_name}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem' }}>
                {user?.role}
              </Typography>
            </Box>
          </Box>
        ) : (
          <Tooltip title={`${user?.full_name} - ${user?.role}`} placement="right" arrow>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 1.5 }}>
              <Avatar sx={{ bgcolor: ACTIVE_GREEN, width: 36, height: 36, fontSize: '0.875rem' }}>
                {user?.full_name.charAt(0).toUpperCase()}
              </Avatar>
            </Box>
          </Tooltip>
        )}
        <ListItemButton
          onClick={logout}
          sx={{
            borderRadius: 2,
            color: 'rgba(255,255,255,0.7)',
            justifyContent: collapsed ? 'center' : 'flex-start',
            px: collapsed ? 2 : 3,
            '&:hover': { bgcolor: 'rgba(255,255,255,0.08)', color: '#ff6b6b' },
          }}
        >
          <ListItemIcon sx={{ color: 'inherit', minWidth: collapsed ? 'auto' : 36, mr: collapsed ? 0 : 0 }}>
            <LogOut size={16} />
          </ListItemIcon>
          {!collapsed && (
            <ListItemText primary="Déconnexion" primaryTypographyProps={{ fontSize: '0.875rem' }} />
          )}
        </ListItemButton>
      </Box>
    </Box>
  )

  return (
    <>
      <Drawer
        variant="permanent"
        open
        sx={{
          display: { xs: 'none', md: 'block' },
          '& .MuiDrawer-paper': {
            boxSizing: 'border-box',
            width,
            height: '100dvh',
            maxHeight: '100dvh',
            top: 0,
            left: 0,
            m: 0,
            p: 0,
            border: 'none',
            borderRadius: 0,
            boxShadow: 'none',
            bgcolor: SIDEBAR_BG,
            backgroundImage: 'none',
            overflow: 'hidden',
            transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          },
        }}
      >
        {content}
      </Drawer>
      <Drawer
        variant="temporary"
        open={open}
        onClose={onClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': {
            boxSizing: 'border-box',
            width,
            height: '100dvh',
            maxHeight: '100dvh',
            top: 0,
            left: 0,
            m: 0,
            p: 0,
            border: 'none',
            borderRadius: 0,
            bgcolor: SIDEBAR_BG,
            backgroundImage: 'none',
            overflow: 'hidden',
          },
        }}
      >
        {content}
      </Drawer>
    </>
  )
}

export default AdminSidebar

