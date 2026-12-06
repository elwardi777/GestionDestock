import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Fade,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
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
  Search,
  Settings,
  User as UserIcon,
  LayoutDashboard,
  Apple,
  ShoppingBag,
  ShoppingCart,
  Store,
  Warehouse,
  Truck,
  TrendingUp,
  Users,
  Tag,
  FileBarChart2,
  Clock,
  X,
  ChevronRight,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../contexts/AuthContext'
import { useThemeMode } from '../../contexts/ThemeModeContext'
import { authApi, notificationsApi, searchApi } from '../../services/api'
import { useAppSnackbar as useSnackbar } from '../../components/notifications/ToastProvider'
import { COLORS } from '../../theme/theme'
import { useLiveSync } from '../../ws'

interface Props {
  onMenuClick: () => void
}

const QUICK_ROUTES = [
  { label: 'Tableau de bord', path: '/admin', keywords: 'accueil stats kpi', icon: <LayoutDashboard size={16} />, permission: 'dashboard' },
  { label: 'Clients', path: '/admin/clients', keywords: 'besoins commercial', icon: <Store size={16} />, permission: 'clients' },
  { label: 'Achats — Besoins à acheter', path: '/admin/achats', keywords: 'achats besoins approvisionnement', icon: <ShoppingBag size={16} />, permission: 'achats' },
  { label: 'Achats — Historique', path: '/admin/achats/historique', keywords: 'achats receptions factures', icon: <ShoppingBag size={16} />, permission: 'achats' },
  { label: 'Fournisseurs', path: '/admin/achats/fournisseurs', keywords: 'fournisseurs achats', icon: <Truck size={16} />, permission: 'fournisseurs' },
  { label: 'Produits & Catégories', path: '/admin/products', keywords: 'fruits legumes catalogue', icon: <Apple size={16} />, permission: 'products' },
  { label: 'Commandes', path: '/admin/orders', keywords: 'ventes panier', icon: <ShoppingCart size={16} />, permission: 'orders' },
  { label: 'Livraisons', path: '/admin/deliveries', keywords: 'livreurs colis', icon: <Truck size={16} />, permission: 'deliveries' },
  { label: 'Stocks', path: '/admin/stock', keywords: 'inventaire rupture seuil', icon: <Warehouse size={16} />, permission: 'stock' },
  { label: 'Promotions', path: '/admin/promotions', keywords: 'remises packs', icon: <Tag size={16} />, permission: 'promotions' },
  { label: 'Finance', path: '/admin/finance', keywords: 'revenu chiffre affaires', icon: <TrendingUp size={16} />, permission: 'finance' },
  { label: 'Rapports', path: '/admin/audit', keywords: 'audit journal', icon: <FileBarChart2 size={16} />, permission: 'audit' },
  { label: 'Utilisateurs', path: '/admin/users', keywords: 'comptes roles permissions', icon: <Users size={16} />, permission: 'users' },
  { label: 'Paramètres', path: '/admin/settings', keywords: 'configuration', icon: <Settings size={16} />, permission: 'settings' },
]

const AdminHeader: React.FC<Props> = ({ onMenuClick }) => {
  const navigate = useNavigate()
  const { user, logout, updateUser, hasPermission } = useAuth()
  const { mode } = useThemeMode()
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const hoverTimerRef = React.useRef<number | null>(null)
  const [notifAnchor, setNotifAnchor] = useState<null | HTMLElement>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [searchCategory, setSearchCategory] = useState<'all' | 'modules' | 'products' | 'clients' | 'users' | 'orders'>('all')
  const [isSearching, setIsSearching] = useState(false)
  const [apiResults, setApiResults] = useState<{
    products: any[]
    categories: any[]
    clients: any[]
    users: any[]
    orders: any[]
  }>({ products: [], categories: [], clients: [], users: [], orders: [] })
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('dfl_recent_searches')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const searchContainerRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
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

  const filteredRoutes = useMemo(() => {
    const allowed = QUICK_ROUTES.filter((r) => !r.permission || hasPermission(r.permission, 'view'))
    const q = searchQuery.trim().toLowerCase()
    if (!q) return allowed
    return allowed.filter(
      (r) => r.label.toLowerCase().includes(q) || r.keywords.toLowerCase().includes(q)
    )
  }, [searchQuery, hasPermission])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchFocused(true)
        setTimeout(() => searchInputRef.current?.focus(), 0)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    const q = searchQuery.trim()
    if (!q) {
      setApiResults({ products: [], categories: [], clients: [], users: [], orders: [] })
      setIsSearching(false)
      return
    }
    setIsSearching(true)
    const timer = setTimeout(() => {
      searchApi
        .query(q, 5)
        .then((res) => {
          const d = res.data || {}
          setApiResults({
            products: d.products || [],
            categories: d.categories || [],
            clients: d.clients || [],
            users: d.users || [],
            orders: d.orders || [],
          })
        })
        .catch(() => {
          setApiResults({ products: [], categories: [], clients: [], users: [], orders: [] })
        })
        .finally(() => setIsSearching(false))
    }, 250)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const allSearchItems = useMemo(() => {
    const items: Array<{ id: string; category: string; title: string; subtitle?: string; ref?: string; path: string; icon: React.ReactNode }> = []
    if (searchCategory === 'all' || searchCategory === 'modules') {
      filteredRoutes.forEach((r) => {
        items.push({ id: `mod-${r.path}`, category: 'Modules', title: r.label, path: r.path, icon: r.icon })
      })
    }
    if (searchQuery.trim()) {
      if (searchCategory === 'all' || searchCategory === 'products') {
        apiResults.products.forEach((p) =>
          items.push({ id: `prod-${p.id}`, category: 'Produits', title: p.title, subtitle: p.subtitle, ref: p.ref, path: p.path, icon: <Apple size={16} /> })
        )
        apiResults.categories.forEach((c) =>
          items.push({ id: `cat-${c.id}`, category: 'Produits', title: c.title, subtitle: c.subtitle, ref: c.ref, path: c.path, icon: <Tag size={16} /> })
        )
      }
      if (searchCategory === 'all' || searchCategory === 'clients') {
        apiResults.clients.forEach((c) =>
          items.push({ id: `cli-${c.id}`, category: 'Clients', title: c.title, subtitle: c.subtitle, ref: c.ref, path: c.path, icon: <Store size={16} /> })
        )
      }
      if (searchCategory === 'all' || searchCategory === 'users') {
        apiResults.users.forEach((u) =>
          items.push({ id: `usr-${u.id}`, category: 'Utilisateurs', title: u.title, subtitle: u.subtitle, ref: u.ref, path: u.path, icon: <Users size={16} /> })
        )
      }
      if (searchCategory === 'all' || searchCategory === 'orders') {
        apiResults.orders.forEach((o) =>
          items.push({ id: `ord-${o.id}`, category: 'Commandes', title: o.title, subtitle: o.subtitle, ref: o.ref, path: o.path, icon: <ShoppingCart size={16} /> })
        )
      }
    }
    return items
  }, [filteredRoutes, apiResults, searchCategory, searchQuery])

  useEffect(() => {
    setActiveIndex(-1)
  }, [searchQuery, searchFocused, searchCategory])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchFocused(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const saveRecentSearch = (term: string) => {
    const trimmed = term.trim()
    if (!trimmed) return
    const updated = [trimmed, ...recentSearches.filter((s) => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 5)
    setRecentSearches(updated)
    try {
      localStorage.setItem('dfl_recent_searches', JSON.stringify(updated))
    } catch {
      // ignore storage errors
    }
  }

  const removeRecentSearch = (e: React.MouseEvent, term: string) => {
    e.stopPropagation()
    const updated = recentSearches.filter((s) => s !== term)
    setRecentSearches(updated)
    try {
      localStorage.setItem('dfl_recent_searches', JSON.stringify(updated))
    } catch {
      // ignore storage errors
    }
  }

  const handleSelectRoute = (route: (typeof QUICK_ROUTES)[number]) => {
    saveRecentSearch(searchQuery.trim() || route.label)
    navigate(route.path)
    setSearchQuery('')
    setSearchFocused(false)
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (!searchFocused) return
    if (e.key === 'Escape') {
      setSearchFocused(false)
      return
    }
    if (allSearchItems.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => (prev + 1) % allSearchItems.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) => (prev <= 0 ? allSearchItems.length - 1 : prev - 1))
    } else if (e.key === 'Enter' && activeIndex >= 0 && allSearchItems[activeIndex]) {
      e.preventDefault()
      const item = allSearchItems[activeIndex]
      saveRecentSearch(searchQuery.trim() || item.title)
      navigate(item.path)
      setSearchQuery('')
      setSearchFocused(false)
    }
  }

  const highlightMatch = (text: string, query: string) => {
    const q = query.trim()
    if (!q) return text
    const idx = text.toLowerCase().indexOf(q.toLowerCase())
    if (idx === -1) return text
    return (
      <>
        {text.slice(0, idx)}
        <Box component="span" sx={{ bgcolor: '#E8F5EC', color: '#087A3D', fontWeight: 700, borderRadius: '3px', px: 0.25 }}>
          {text.slice(idx, idx + q.length)}
        </Box>
        {text.slice(idx + q.length)}
      </>
    )
  }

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
            display: { xs: searchFocused ? 'none' : 'inline-flex', md: 'none' },
            color: 'text.primary',
            bgcolor: isDark ? 'rgba(255,255,255,0.06)' : COLORS.background,
            borderRadius: '10px',
          }}
        >
          <MenuIcon size={20} />
        </IconButton>

        <Box sx={{ flexGrow: 1, display: { xs: 'none', sm: 'block' } }} />

        {/* Global Search */}
        <Box ref={searchContainerRef} sx={{ position: 'relative', flex: { xs: 1, sm: '0 1 440px' }, maxWidth: { xs: '100%', sm: 440 }, minWidth: 0 }}>
          <TextField
            inputRef={searchInputRef}
            size="small"
            fullWidth
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              if (!searchFocused) setSearchFocused(true)
            }}
            onFocus={() => setSearchFocused(true)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Rechercher un module, produit, commande..."
            aria-label="Recherche globale"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={17} color={searchFocused ? '#087A3D' : '#718078'} />
                </InputAdornment>
              ),
              endAdornment: searchQuery ? (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    onClick={() => setSearchQuery('')}
                    aria-label="Effacer la recherche"
                    sx={{ p: 0.25, color: '#718078' }}
                  >
                    <X size={15} />
                  </IconButton>
                </InputAdornment>
              ) : null,
              sx: {
                borderRadius: '14px',
                bgcolor: isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
                fontSize: '0.875rem',
                transition: 'all 0.2s ease',
                '& fieldset': {
                  borderColor: isDark ? 'rgba(255,255,255,0.12)' : '#E5EBE7',
                  transition: 'border-color 0.2s ease',
                },
                '&:hover fieldset': {
                  borderColor: isDark ? 'rgba(255,255,255,0.25)' : '#CBD5CE',
                },
                '&.Mui-focused': {
                  boxShadow: '0 0 0 3px rgba(8, 122, 61, 0.12)',
                },
                '&.Mui-focused fieldset': {
                  borderColor: '#087A3D',
                  borderWidth: '1.5px',
                },
              },
            }}
          />

          {searchFocused && (
            <Paper
              elevation={0}
              sx={{
                position: { xs: 'fixed', sm: 'absolute' },
                top: { xs: 68, sm: 'calc(100% + 8px)' },
                left: { xs: 12, sm: 0 },
                right: { xs: 12, sm: 0 },
                borderRadius: '16px',
                bgcolor: isDark ? '#11241C' : '#FFFFFF',
                border: '1px solid',
                borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E5EBE7',
                boxShadow: '0 12px 32px rgba(16, 24, 40, 0.12)',
                overflow: 'hidden',
                zIndex: 1400,
                maxHeight: { xs: 'calc(100vh - 96px)', sm: 400 },
                overflowY: 'auto',
              }}
            >
              {/* Recherches récentes */}
              {!searchQuery.trim() && recentSearches.length > 0 && (
                <>
                  <Typography
                    variant="caption"
                    sx={{
                      px: 2,
                      pt: 1.5,
                      pb: 0.75,
                      display: 'block',
                      color: '#718078',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      fontSize: '0.68rem',
                    }}
                  >
                    Recherches récentes
                  </Typography>
                  <List dense disablePadding>
                    {recentSearches.map((term) => (
                      <ListItemButton
                        key={term}
                        onClick={() => setSearchQuery(term)}
                        sx={{
                          px: 2,
                          py: 0.85,
                          '&:hover': { bgcolor: isDark ? 'rgba(34,197,94,0.12)' : '#E8F5EC' },
                        }}
                      >
                        <ListItemIcon sx={{ minWidth: 32, color: '#718078' }}>
                          <Clock size={15} />
                        </ListItemIcon>
                        <ListItemText
                          primary={term}
                          primaryTypographyProps={{ fontSize: '0.85rem', fontWeight: 500 }}
                        />
                        <IconButton
                          size="small"
                          onClick={(e) => removeRecentSearch(e, term)}
                          aria-label={`Supprimer ${term}`}
                          sx={{ p: 0.35, color: '#718078', '&:hover': { color: '#172B24' } }}
                        >
                          <X size={14} />
                        </IconButton>
                      </ListItemButton>
                    ))}
                  </List>
                  <Divider sx={{ borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E5EBE7' }} />
                </>
              )}

              {/* Category Filter Tabs */}
              {searchQuery.trim() && (
                <Box sx={{ display: 'flex', gap: 0.75, px: 2, pt: 1.5, pb: 0.5, overflowX: 'auto' }}>
                  {[
                    { key: 'all', label: 'Tout', count: filteredRoutes.length + apiResults.products.length + apiResults.categories.length + apiResults.clients.length + apiResults.users.length + apiResults.orders.length },
                    { key: 'modules', label: 'Modules', count: filteredRoutes.length },
                    { key: 'products', label: 'Produits', count: apiResults.products.length + apiResults.categories.length },
                    { key: 'clients', label: 'Clients', count: apiResults.clients.length },
                    { key: 'users', label: 'Utilisateurs', count: apiResults.users.length },
                    { key: 'orders', label: 'Commandes', count: apiResults.orders.length },
                  ].map((tab) => (
                    <Chip
                      key={tab.key}
                      size="small"
                      label={`${tab.label} (${tab.count})`}
                      onClick={() => setSearchCategory(tab.key as any)}
                      sx={{
                        height: 24,
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        bgcolor: searchCategory === tab.key ? '#087A3D' : isDark ? 'rgba(255,255,255,0.06)' : '#F7F9F8',
                        color: searchCategory === tab.key ? '#FFFFFF' : '#718078',
                        cursor: 'pointer',
                        '&:hover': {
                          bgcolor: searchCategory === tab.key ? '#064E32' : '#E8F5EC',
                        },
                      }}
                    />
                  ))}
                </Box>
              )}

              {/* Accès rapide / Résultats */}
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, pt: 1.5, pb: 0.75 }}>
                <Typography
                  variant="caption"
                  sx={{
                    color: '#718078',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    fontSize: '0.68rem',
                  }}
                >
                  {searchQuery.trim() ? 'Résultats' : 'Accès rapide'}
                </Typography>
                {isSearching && <CircularProgress size={14} sx={{ color: '#087A3D' }} />}
              </Box>
              <List dense disablePadding sx={{ pb: 0.75 }}>
                {allSearchItems.length === 0 ? (
                  <Box sx={{ py: 3, px: 2, textAlign: 'center' }}>
                    <Typography variant="body2" sx={{ color: '#718078', fontWeight: 500 }}>
                      {isSearching ? 'Recherche en cours...' : 'Aucun résultat trouvé'}
                    </Typography>
                  </Box>
                ) : (
                  allSearchItems.map((item, idx) => {
                    const isSelected = idx === activeIndex
                    return (
                      <ListItemButton
                        key={item.id}
                        onClick={() => {
                          saveRecentSearch(searchQuery.trim() || item.title)
                          navigate(item.path)
                          setSearchQuery('')
                          setSearchFocused(false)
                        }}
                        sx={{
                          px: 2,
                          py: 1,
                          bgcolor: isSelected
                            ? isDark
                              ? 'rgba(34,197,94,0.16)'
                              : '#E8F5EC'
                            : 'transparent',
                          '&:hover': { bgcolor: isDark ? 'rgba(34,197,94,0.12)' : '#E8F5EC' },
                        }}
                      >
                        <ListItemIcon sx={{ minWidth: 32, color: '#087A3D' }}>
                          {item.icon}
                        </ListItemIcon>
                        <ListItemText
                          primary={highlightMatch(item.title, searchQuery)}
                          secondary={item.subtitle || item.category}
                          primaryTypographyProps={{ fontSize: '0.85rem', fontWeight: 600 }}
                          secondaryTypographyProps={{ fontSize: '0.73rem', color: '#718078' }}
                        />
                        {item.ref && (
                          <Chip
                            label={item.ref}
                            size="small"
                            sx={{
                              mr: 1,
                              height: 20,
                              fontSize: '0.68rem',
                              bgcolor: '#E8F5EC',
                              color: '#087A3D',
                              fontWeight: 600,
                            }}
                          />
                        )}
                        <ChevronRight size={15} color="#718078" />
                      </ListItemButton>
                    )
                  })
                )}
              </List>
            </Paper>
          )}
        </Box>

        <Box sx={{ flexGrow: 1, display: { xs: 'none', sm: 'block' } }} />

        {/* Notifications */}
        <Tooltip title="Notifications">
          <IconButton
            ref={notifBellRef}
            onClick={(e) => setNotifAnchor(e.currentTarget)}
            aria-label="Notifications"
            sx={{
              display: { xs: searchFocused ? 'none' : 'inline-flex', sm: 'inline-flex' },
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
            display: { xs: searchFocused ? 'none' : 'flex', sm: 'flex' },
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
