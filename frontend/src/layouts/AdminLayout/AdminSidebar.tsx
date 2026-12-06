import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Drawer,
  Box,
  Typography,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Divider,
  Avatar,
  IconButton,
  Tooltip,
  useTheme,
  useMediaQuery,
} from '@mui/material'
import {
  LayoutDashboard,
  Users,
  Store,
  Package,
  FolderTree,
  ShoppingCart,
  ShoppingBag,
  Truck,
  Tag,
  TrendingUp,
  FileBarChart2,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

const SIDEBAR_BG = 'linear-gradient(180deg, #064E35 0%, #053E2A 100%)'
const SIDEBAR_SOLID = '#064E35'
const ACTIVE_BG = 'linear-gradient(90deg, #15803D 0%, #22C55E 100%)'

interface NavChildItem {
  label: string
  path: string
}

interface NavItem {
  label: string
  path: string
  icon: React.ReactNode
  permission?: string
  roles?: string[]
  children?: NavChildItem[]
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
    section: 'COMMERCE & OPÉRATIONS',
    items: [
      { label: 'Utilisateurs & Rôles', path: '/admin/users', icon: <Users size={18} />, permission: 'users' },
      {
        label: 'Clients & Besoins',
        path: '/admin/clients',
        icon: <Store size={18} />,
        permission: 'clients',
        roles: ['administrator', 'admin', 'commercial'],
      },
      {
        label: 'Achats',
        path: '/admin/achats',
        icon: <ShoppingBag size={18} />,
        permission: 'achats',
        roles: ['administrator', 'admin', 'acheteur'],
        children: [
          { label: 'Besoins à acheter', path: '/admin/achats' },
          { label: 'Achats', path: '/admin/achats/historique' },
          { label: 'Fournisseurs', path: '/admin/achats/fournisseurs' },
        ],
      },
      { label: 'Produits', path: '/admin/products', icon: <Package size={18} />, permission: 'products' },
      { label: 'Commandes', path: '/admin/orders', icon: <ShoppingCart size={18} />, permission: 'orders' },
      { label: 'Livraisons', path: '/admin/deliveries', icon: <Truck size={18} />, permission: 'deliveries' },
      { label: 'Promotions', path: '/admin/promotions', icon: <Tag size={18} />, permission: 'promotions' },
    ],
  },
  {
    section: 'FINANCE & ANALYSE',
    items: [
      { label: 'Finance', path: '/admin/finance', icon: <TrendingUp size={18} />, permission: 'finance' },
      { label: 'Rapports', path: '/admin/audit', icon: <FileBarChart2 size={18} />, permission: 'audit' },
    ],
  },
  {
    section: 'ADMINISTRATION',
    items: [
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
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))
  const { user, hasPermission, logout } = useAuth()
  const [logoHovered, setLogoHovered] = useState(false)
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>(() => ({
    '/admin/achats': location.pathname.startsWith('/admin/achats'),
  }))

  // Auto-expand parent when navigating to a child page
  useEffect(() => {
    NAV_SECTIONS.forEach((section) => {
      section.items.forEach((item) => {
        if (item.children && item.children.length > 0) {
          const hasActiveChild = item.children.some((child) =>
            child.path === '/admin/achats'
              ? location.pathname === '/admin/achats'
              : location.pathname.startsWith(child.path)
          )
          if (hasActiveChild) {
            setExpandedItems((prev) => ({
              ...prev,
              [item.path]: true,
            }))
          }
        }
      })
    })
  }, [location.pathname])

  const handleToggleOrClose = () => {
    if (isMobile) {
      onClose()
    } else {
      onToggleCollapse()
    }
  }

  const isActive = (path: string) => {
    if (path === '/admin') return location.pathname === '/admin'
    if (path === '/admin/products?tab=categories') {
      return location.pathname.startsWith('/admin/products') && location.search.includes('tab=categories')
    }
    if (path === '/admin/products') {
      return location.pathname.startsWith('/admin/products') && !location.search.includes('tab=categories')
    }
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
    <Box
      sx={{
        width,
        height: '100%',
        minHeight: '100dvh',
        background: SIDEBAR_BG,
        display: 'flex',
        flexDirection: 'column',
        color: 'white',
        position: 'relative',
        overflow: 'hidden',
        transition: 'width 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Subtle botanical watermark */}
      <Box
        aria-hidden="true"
        sx={{
          position: 'absolute',
          bottom: 70,
          right: -28,
          width: 140,
          height: 140,
          opacity: 0.045,
          pointerEvents: 'none',
          color: '#22C55E',
        }}
      >
        <svg viewBox="0 0 120 120" fill="currentColor" width="100%" height="100%">
          <path d="M98 18C58 18 28 45 24 85c18-16 38-26 60-29-18 11-34 25-44 43 28-4 58-24 62-66 1-5-1-15-4-15z" />
        </svg>
      </Box>

      {/* Brand Header */}
      <Box
        sx={{
          px: collapsed ? 1.5 : 2.25,
          py: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'space-between',
          gap: 1.25,
          minHeight: 74,
          flexShrink: 0,
          position: 'relative',
        }}
        onMouseEnter={() => collapsed && setLogoHovered(true)}
        onMouseLeave={() => setLogoHovered(false)}
      >
        {collapsed ? (
          <>
            <Box
              component="img"
              src="/logo.png"
              alt="DFL Fresh"
              sx={{
                height: 44,
                width: 'auto',
                objectFit: 'contain',
                opacity: logoHovered ? 0 : 1,
                transition: 'opacity 0.2s ease, transform 0.2s ease',
              }}
            />
            <IconButton
              onClick={handleToggleOrClose}
              aria-label="Déplier le menu"
              sx={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
                opacity: logoHovered ? 1 : 0,
                transition: 'opacity 0.2s ease',
                bgcolor: 'rgba(255,255,255,0.12)',
                color: 'white',
                '&:hover': { bgcolor: 'rgba(34, 197, 94, 0.28)' },
              }}
            >
              <PanelLeftOpen size={20} />
            </IconButton>
          </>
        ) : (
          <>
            <Box
              onClick={() => {
                navigate('/admin')
                onClose()
              }}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                cursor: 'pointer',
                minWidth: 0,
              }}
            >
              <Box
                component="img"
                src="/logo.png"
                alt="DFL Fresh"
                sx={{
                  height: 40,
                  width: 'auto',
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 2px 6px rgba(0, 0, 0, 0.2))',
                  transition: 'transform 0.3s ease',
                  '&:hover': { transform: 'scale(1.05)' },
                }}
              />
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  variant="subtitle1"
                  sx={{
                    fontWeight: 800,
                    color: '#FFFFFF',
                    lineHeight: 1.15,
                    letterSpacing: '-0.02em',
                  }}
                  noWrap
                >
                  DFL Fresh
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: '#86EFAC',
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                  }}
                  noWrap
                >
                  Admin Suite
                </Typography>
              </Box>
            </Box>
            <Tooltip title="Réduire le menu" placement="right">
              <IconButton
                onClick={handleToggleOrClose}
                size="small"
                aria-label="Réduire le menu"
                sx={{
                  color: 'rgba(255,255,255,0.68)',
                  bgcolor: 'rgba(255,255,255,0.06)',
                  '&:hover': {
                    color: 'white',
                    bgcolor: 'rgba(255,255,255,0.14)',
                  },
                }}
              >
                <PanelLeftClose size={18} />
              </IconButton>
            </Tooltip>
          </>
        )}
      </Box>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)' }} />

      {/* Navigation Links */}
      <Box
        sx={{
          flexGrow: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          py: 1.5,
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        }}
      >
        {NAV_SECTIONS.map((section) => {
          const visibleItems = section.items.filter(canSee)
          if (visibleItems.length === 0) return null
          return (
            <Box key={section.section} sx={{ mb: 1.5 }}>
              {!collapsed && (
                <Typography
                  variant="caption"
                  sx={{
                    color: 'rgba(255,255,255,0.45)',
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    letterSpacing: '0.09em',
                    px: 2.5,
                    py: 0.75,
                    display: 'block',
                  }}
                >
                  {section.section}
                </Typography>
              )}
              <List dense disablePadding>
                {visibleItems.map((item) => {
                  const active = isActive(item.path)
                  const hasChildren = Boolean(item.children && item.children.length > 0)
                  const expanded = hasChildren && expandedItems[item.path]

                  return (
                    <React.Fragment key={item.path}>
                      <Tooltip
                        title={collapsed ? item.label : ''}
                        placement="right"
                        arrow
                        disableHoverListener={!collapsed}
                      >
                        <ListItemButton
                          onClick={() => {
                            if (hasChildren && !collapsed) {
                              const isCurrentlyInSection = location.pathname.startsWith(item.path)
                              if (isCurrentlyInSection) {
                                // Already in this section, just toggle expansion
                                setExpandedItems((prev) => ({
                                  ...prev,
                                  [item.path]: !prev[item.path],
                                }))
                              } else {
                                // Not in this section, navigate and expand
                                navigate(item.path)
                                setExpandedItems((prev) => ({
                                  ...prev,
                                  [item.path]: true,
                                }))
                                onClose()
                              }
                            } else {
                              navigate(item.path)
                              onClose()
                            }
                          }}
                          sx={{
                            mx: collapsed ? 1 : 1.5,
                            mb: 0.4,
                            py: 0.9,
                            borderRadius: '10px',
                            color: active ? '#FFFFFF' : 'rgba(255,255,255,0.75)',
                            background: active ? ACTIVE_BG : 'transparent',
                            boxShadow: active ? '0 4px 12px rgba(34, 197, 94, 0.28)' : 'none',
                            justifyContent: collapsed ? 'center' : 'flex-start',
                            px: collapsed ? 1.5 : 2,
                            transition: 'all 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
                            '&:hover': {
                              background: active ? ACTIVE_BG : 'rgba(255,255,255,0.09)',
                              color: '#FFFFFF',
                              transform: collapsed ? 'none' : 'translateX(2px)',
                            },
                          }}
                        >
                          <ListItemIcon
                            sx={{
                              color: active ? '#FFFFFF' : 'rgba(255,255,255,0.78)',
                              minWidth: collapsed ? 'auto' : 34,
                              mr: 0,
                            }}
                          >
                            {item.icon}
                          </ListItemIcon>
                          {!collapsed && (
                            <>
                              <ListItemText
                                primary={item.label}
                                primaryTypographyProps={{
                                  fontSize: '0.865rem',
                                  fontWeight: active ? 600 : 500,
                                  noWrap: true,
                                }}
                              />
                              {hasChildren && (
                                <Tooltip title={expanded ? 'Fermer' : 'Ouvrir'} placement="right" arrow>
                                  <Box
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setExpandedItems((prev) => ({
                                        ...prev,
                                        [item.path]: !prev[item.path],
                                      }))
                                    }}
                                    sx={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      opacity: 0.8,
                                      cursor: 'pointer',
                                      p: 0.5,
                                      borderRadius: '4px',
                                      '&:hover': {
                                        bgcolor: 'rgba(255,255,255,0.1)',
                                        opacity: 1,
                                      },
                                    }}
                                  >
                                    {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                                  </Box>
                                </Tooltip>
                              )}
                            </>
                          )}
                        </ListItemButton>
                      </Tooltip>

                      {hasChildren && !collapsed && expanded && (
                        <List dense disablePadding sx={{ mb: 0.5 }}>
                          {item.children!.map((child) => {
                            const childActive =
                              child.path === '/admin/achats'
                                ? location.pathname === '/admin/achats'
                                : location.pathname.startsWith(child.path)
                            return (
                              <ListItemButton
                                key={child.path}
                                onClick={() => {
                                  navigate(child.path)
                                  onClose()
                                }}
                                sx={{
                                  mx: 2,
                                  ml: 4.5,
                                  mb: 0.25,
                                  py: 0.65,
                                  px: 1.5,
                                  borderRadius: '8px',
                                  color: childActive ? '#FFFFFF' : 'rgba(255,255,255,0.68)',
                                  bgcolor: childActive ? 'rgba(34, 197, 94, 0.22)' : 'transparent',
                                  '&:hover': {
                                    bgcolor: 'rgba(255,255,255,0.08)',
                                    color: '#FFFFFF',
                                  },
                                }}
                              >
                                <Box
                                  sx={{
                                    width: 6,
                                    height: 6,
                                    borderRadius: '50%',
                                    bgcolor: childActive ? '#4ADE80' : 'rgba(255,255,255,0.35)',
                                    mr: 1.25,
                                    flexShrink: 0,
                                  }}
                                />
                                <ListItemText
                                  primary={child.label}
                                  primaryTypographyProps={{
                                    fontSize: '0.81rem',
                                    fontWeight: childActive ? 600 : 400,
                                    noWrap: true,
                                  }}
                                />
                              </ListItemButton>
                            )
                          })}
                        </List>
                      )}
                    </React.Fragment>
                  )
                })}
              </List>
            </Box>
          )
        })}
      </Box>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)' }} />

      {/* User & Logout Footer */}
      <Box sx={{ p: 1.75, flexShrink: 0, bgcolor: 'rgba(0,0,0,0.12)' }}>
        {!collapsed ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.25, px: 0.5 }}>
            <Avatar
              sx={{
                bgcolor: '#22C55E',
                color: '#064E35',
                fontWeight: 800,
                width: 36,
                height: 36,
                fontSize: '0.875rem',
                border: '2px solid rgba(255,255,255,0.2)',
              }}
            >
              {user?.full_name?.charAt(0).toUpperCase() || 'A'}
            </Avatar>
            <Box sx={{ overflow: 'hidden', minWidth: 0 }}>
              <Typography variant="body2" sx={{ color: 'white', fontWeight: 600, lineHeight: 1.25 }} noWrap>
                {user?.full_name}
              </Typography>
              <Typography
                variant="caption"
                sx={{ color: '#86EFAC', fontSize: '0.7rem', textTransform: 'capitalize' }}
                noWrap
              >
                {user?.role}
              </Typography>
            </Box>
          </Box>
        ) : (
          <Tooltip title={`${user?.full_name} (${user?.role})`} placement="right" arrow>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 1.25 }}>
              <Avatar
                sx={{
                  bgcolor: '#22C55E',
                  color: '#064E35',
                  fontWeight: 800,
                  width: 36,
                  height: 36,
                  fontSize: '0.875rem',
                }}
              >
                {user?.full_name?.charAt(0).toUpperCase() || 'A'}
              </Avatar>
            </Box>
          </Tooltip>
        )}

        <Tooltip title={collapsed ? 'Déconnexion' : ''} placement="right" arrow disableHoverListener={!collapsed}>
          <ListItemButton
            onClick={logout}
            sx={{
              borderRadius: '10px',
              py: 0.85,
              color: 'rgba(255,255,255,0.78)',
              justifyContent: collapsed ? 'center' : 'flex-start',
              px: collapsed ? 1.5 : 2,
              transition: 'all 0.2s ease',
              '&:hover': {
                bgcolor: 'rgba(239, 68, 68, 0.16)',
                color: '#FCA5A5',
              },
            }}
          >
            <ListItemIcon sx={{ color: 'inherit', minWidth: collapsed ? 'auto' : 32 }}>
              <LogOut size={17} />
            </ListItemIcon>
            {!collapsed && (
              <ListItemText
                primary="Déconnexion"
                primaryTypographyProps={{ fontSize: '0.85rem', fontWeight: 500 }}
              />
            )}
          </ListItemButton>
        </Tooltip>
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
            boxShadow: '4px 0 24px rgba(6, 78, 53, 0.12)',
            bgcolor: SIDEBAR_SOLID,
            backgroundImage: 'none',
            overflow: 'hidden',
            transition: 'width 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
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
            width: 264,
            height: '100dvh',
            maxHeight: '100dvh',
            top: 0,
            left: 0,
            m: 0,
            p: 0,
            border: 'none',
            borderRadius: 0,
            bgcolor: SIDEBAR_SOLID,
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
