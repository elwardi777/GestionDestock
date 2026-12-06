import React, { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import {
  Menu, MenuItem, ListItemIcon, Divider, Typography, Box,
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Select, FormControl, InputLabel
} from '@mui/material'
import {
  Search, ShoppingBag, UserRound, LogOut, ChevronDown, ChevronRight,
  Package, LayoutDashboard, Truck, Tag, Apple, Cherry,
  Carrot, Citrus, Leaf, ShoppingBasket, Sparkles, MapPin, ArrowRight, X,
  Menu as MenuIcon, Headset
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useCart } from '../../contexts/CartContext'
import { useAuth } from '../../contexts/AuthContext'
import { API_URL, categoriesApi } from '../../services/api'
import { Category } from '../../types'
import { COLORS } from '../../theme/theme'
import ClientGlobalSearch from './ClientGlobalSearch'
import MobileNavDrawer from './MobileNavDrawer'

const STORE_CATEGORY_ASSETS: Record<string, string> = {
  fruits: '/store-assets/fruits.webp',
  legumes: '/store-assets/legumes.webp',
  'fruits-exotiques': '/store-assets/exotiques.webp',
  herbes: '/store-assets/herbes.webp',
  'paniers-prets': '/store-assets/paniers.webp',
}

const FALLBACK_MEGA_CATS = [
  { slug: 'fruits', name: 'Fruits', image: '/store-assets/fruits.webp' },
  { slug: 'legumes', name: 'Légumes', image: '/store-assets/legumes.webp' },
  { slug: 'fruits-exotiques', name: 'Fruits Exotiques', image: '/store-assets/exotiques.webp' },
  { slug: 'herbes', name: 'Herbes', image: '/store-assets/herbes.webp' },
  { slug: 'paniers-prets', name: 'Paniers Prêts', image: '/store-assets/paniers.webp' },
]

const CITIES = ['Casablanca', 'Rabat', 'Marrakech', 'Tanger', 'Fès', 'Agadir']
const ANNOUNCEMENT_DISMISSED_KEY = 'dfl_announcement_dismissed'
const ANNOUNCEMENT_INTERVAL_MS = 3500

const ANNOUNCEMENTS = [
  {
    id: 'freshness',
    text: 'La fraîcheur au quotidien, livrée à votre porte (gratuite dès 200 DH).',
    href: '/produits',
    cta: 'Découvrez notre sélection →',
    Icon: Truck,
  },
  {
    id: 'promos',
    text: 'Des prix frais sur les fruits et légumes de saison, jusqu’à -30%.',
    href: '/produits?promo=true',
    cta: 'Voir les promotions →',
    Icon: Tag,
  },
  {
    id: 'baskets',
    text: 'Paniers prêts à cuisiner, composés chaque matin pour toute la famille.',
    href: '/produits?category=paniers-prets',
    cta: 'Découvrir les paniers →',
    Icon: ShoppingBasket,
  },
]

const ClientHeader: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { totalItems, totalPrice, openDrawer } = useCart()
  const { user, logout } = useAuth()
  const [searchQuery, setSearchQuery] = useState('')
  const [menuKey, setMenuKey] = useState<string | null>(null)
  const [accountOpen, setAccountOpen] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [deliveryCity, setDeliveryCity] = useState(() => localStorage.getItem('dfl_city') || 'Casablanca')
  const [cityDialogOpen, setCityDialogOpen] = useState(false)
  const [announcementVisible, setAnnouncementVisible] = useState(
    () => localStorage.getItem(ANNOUNCEMENT_DISMISSED_KEY) !== 'true'
  )
  const [announcementClosing, setAnnouncementClosing] = useState(false)
  const [announcementIndex, setAnnouncementIndex] = useState(0)
  const menuRef = useRef<HTMLDivElement>(null)
  const accountRef = useRef<HTMLDivElement>(null)
  const closeTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
      }
    }
  }, [])

  const handleDismissAnnouncement = () => {
    if (announcementClosing) return
    setAnnouncementClosing(true)
    localStorage.setItem(ANNOUNCEMENT_DISMISSED_KEY, 'true')
    closeTimerRef.current = window.setTimeout(() => {
      setAnnouncementVisible(false)
      setAnnouncementClosing(false)
    }, 260)
  }

  useEffect(() => {
    if (!announcementVisible) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => {
      setAnnouncementIndex((current) => (current + 1) % ANNOUNCEMENTS.length)
    }, ANNOUNCEMENT_INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [announcementVisible])

  useEffect(() => {
    const outside = (event: MouseEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        setMenuKey(null)
      }
      if (event.target instanceof Node && !accountRef.current?.contains(event.target)) {
        setAccountOpen(false)
      }
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuKey(null)
        setAccountOpen(false)
      }
    }
    const onScroll = () => {
      setAccountOpen(false)
    }
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  useEffect(() => {
    setMenuKey(null)
    setMobileDrawerOpen(false)
  }, [location.pathname, location.search])

  const navItems = [
    { name: 'Promotions', icon: Tag, slug: 'promotions' },
    { name: 'Fruits & Légumes', icon: Sparkles, slug: 'tous' },
    { name: 'Fruits', icon: Apple, slug: 'fruits' },
    { name: 'Légumes', icon: Carrot, slug: 'legumes' },
    { name: 'Fruits Exotiques', icon: Citrus, slug: 'fruits-exotiques' },
    { name: 'Herbes', icon: Leaf, slug: 'herbes' },
    { name: 'Paniers', icon: ShoppingBasket, slug: 'paniers-prets' },
    { name: 'Produits Frais', icon: Cherry, slug: 'frais' },
    { name: 'Contact', icon: Headset, slug: 'contact' },
  ]

  const { data: publicCategories } = useQuery<Category[]>({
    queryKey: ['public-categories'],
    queryFn: () => categoriesApi.list().then((r) => r.data),
  })

  const megaCats = React.useMemo(() => {
    if (Array.isArray(publicCategories) && publicCategories.length > 0) {
      return publicCategories.map((c) => ({
        slug: c.slug,
        name: c.name,
        image: c.image_url
          ? `${API_URL}${c.image_url}`
          : STORE_CATEGORY_ASSETS[c.slug] || '/store-assets/frais.webp',
      }))
    }
    return FALLBACK_MEGA_CATS
  }, [publicCategories])

  const selectedMega = megaCats.find((c) => c.slug === menuKey) || megaCats[0]

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setMenuKey(null)
    navigate(`/produits?q=${encodeURIComponent(searchQuery)}`)
  }

  const handleLogout = async () => {
    setAccountOpen(false)
    await logout()
  }

  const announcement = ANNOUNCEMENTS[announcementIndex]
  const AnnouncementIcon = announcement.Icon

  return (
    <>
      {announcementVisible && (
        <div className={`announcement${announcementClosing ? ' announcement--closing' : ''}`}>
          <div
            key={announcement.id}
            className="announcement-content"
            aria-live="polite"
          >
            <AnnouncementIcon size={14} />
            <span>{announcement.text}</span>
            <Link to={announcement.href}>{announcement.cta}</Link>
          </div>
          <button
            type="button"
            className="announcement-close"
            onClick={handleDismissAnnouncement}
            aria-label="Fermer l'annonce"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <header className="site-header">
        <div className="shell header-main">
          <button
            type="button"
            className="mobile-menu-trigger"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Ouvrir le menu"
            aria-expanded={mobileDrawerOpen}
          >
            <MenuIcon size={24} strokeWidth={2} />
          </button>

          <div className="sf-brand" onClick={() => navigate('/')} aria-label="DFL Fresh — Accueil">
            <Box className="sf-brand-logo-wrap" sx={{ bgcolor: 'transparent', boxShadow: 'none', borderRadius: '999px' }}>
              <Box
                component="img"
                src="/logo.png"
                alt="DFL Fresh"
                className="sf-brand-logo"
                sx={{
                  height: { xs: 54, md: 66 },
                  width: 'auto',
                  objectFit: 'contain',
                  display: 'block',
                  borderRadius: '999px',
                  filter: 'drop-shadow(0 4px 12px rgba(0, 0, 0, 0.2))',
                  transition: 'transform 0.3s ease, filter 0.3s ease',
                  '&:hover': {
                    transform: 'scale(1.04)',
                    filter: 'drop-shadow(0 6px 18px rgba(32, 182, 90, 0.35))',
                  },
                  '@media (prefers-reduced-motion: reduce)': {
                    transition: 'none',
                  },
                }}
              />
            </Box>
          </div>

          <ClientGlobalSearch categories={megaCats} />

          <div className="header-actions">
            {user ? (
              <Box ref={accountRef} sx={{ position: 'relative' }}>
                <button
                  type="button"
                  className="account-button"
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  onClick={() => setAccountOpen((prev) => !prev)}
                >
                  <UserRound size={22} strokeWidth={1.6} />
                  <div>
                    <small>Bienvenue</small>
                    <strong>{user.full_name.split(' ')[0]}</strong>
                  </div>
                  <ChevronDown size={14} />
                </button>

                <button
                  type="button"
                  className="mobile-profile-pill"
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  aria-label="Menu du profil"
                  onClick={() => setAccountOpen((prev) => !prev)}
                >
                  <span className="mobile-profile-avatar">
                    {user.full_name?.trim().charAt(0).toUpperCase() || 'U'}
                    <span className="mobile-profile-dot" aria-hidden="true" />
                  </span>
                  <ChevronDown
                    size={14}
                    className={`mobile-profile-chevron${accountOpen ? ' mobile-profile-chevron--open' : ''}`}
                  />
                </button>

                {accountOpen && (
                  <Box
                    role="menu"
                    sx={{
                      position: 'absolute',
                      top: 'calc(100% + 12px)',
                      right: 0,
                      width: { xs: 'min(320px, calc(100vw - 24px))', sm: 350 },
                      bgcolor: '#FFFFFF',
                      borderRadius: '22px',
                      border: '1px solid #E5EBE7',
                      boxShadow: '0 16px 40px rgba(6, 78, 50, 0.14)',
                      zIndex: 1400,
                      overflow: 'visible',
                      animation: 'dflAccountDrop 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
                      '@keyframes dflAccountDrop': {
                        from: { opacity: 0, transform: 'translateY(-6px)' },
                        to: { opacity: 1, transform: 'translateY(0)' },
                      },
                    }}
                  >
                    {/* Pointer */}
                    <Box
                      sx={{
                        position: 'absolute',
                        top: -6,
                        right: 22,
                        width: 12,
                        height: 12,
                        bgcolor: '#E8F5EC',
                        borderLeft: '1px solid #E5EBE7',
                        borderTop: '1px solid #E5EBE7',
                        transform: 'rotate(45deg)',
                      }}
                    />

                    {/* User Info Header */}
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        px: 2.25,
                        py: 1.75,
                        bgcolor: '#E8F5EC',
                        borderTopLeftRadius: '22px',
                        borderTopRightRadius: '22px',
                        borderBottom: '1px solid #E5EBE7',
                      }}
                    >
                      <Box
                        sx={{
                          width: 40,
                          height: 40,
                          borderRadius: '50%',
                          bgcolor: '#087A3D',
                          color: '#FFFFFF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '1rem',
                          flexShrink: 0,
                        }}
                      >
                        {user.full_name?.charAt(0).toUpperCase()}
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#172B24', lineHeight: 1.3 }} noWrap>
                          {user.full_name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#718078', display: 'block', lineHeight: 1.3 }} noWrap>
                          {user.email}
                        </Typography>
                      </Box>
                    </Box>

                    {/* Menu Items */}
                    <Box sx={{ p: 1 }}>
                      {user.role === 'client' ? (
                        <MenuItem
                          onClick={() => { setAccountOpen(false); navigate('/profil') }}
                          sx={{ borderRadius: '12px', py: 1.1, color: '#064E32', fontWeight: 600, fontSize: '0.9rem', '&:hover': { bgcolor: '#E8F5EC' } }}
                        >
                          <ListItemIcon sx={{ minWidth: 34, color: '#087A3D' }}><UserRound size={17} /></ListItemIcon>
                          Mon Profil
                        </MenuItem>
                      ) : user.role === 'livreur' ? (
                        <MenuItem
                          onClick={() => { setAccountOpen(false); navigate('/delivery') }}
                          sx={{ borderRadius: '12px', py: 1.1, color: '#064E32', fontWeight: 600, fontSize: '0.9rem', '&:hover': { bgcolor: '#E8F5EC' } }}
                        >
                          <ListItemIcon sx={{ minWidth: 34, color: '#087A3D' }}><Truck size={17} /></ListItemIcon>
                          Mes Livraisons
                        </MenuItem>
                      ) : (
                        <MenuItem
                          onClick={() => { setAccountOpen(false); navigate('/admin') }}
                          sx={{ borderRadius: '12px', py: 1.1, color: '#064E32', fontWeight: 600, fontSize: '0.9rem', '&:hover': { bgcolor: '#E8F5EC' } }}
                        >
                          <ListItemIcon sx={{ minWidth: 34, color: '#087A3D' }}><LayoutDashboard size={17} /></ListItemIcon>
                          Tableau de bord
                        </MenuItem>
                      )}

                      <Divider sx={{ my: 0.75, borderColor: '#E5EBE7' }} />

                      <MenuItem
                        onClick={() => { setAccountOpen(false); handleLogout() }}
                        sx={{ borderRadius: '12px', py: 1.1, color: '#C62828', fontWeight: 600, fontSize: '0.9rem', '&:hover': { bgcolor: '#FDECEC' } }}
                      >
                        <ListItemIcon sx={{ minWidth: 34, color: '#C62828' }}>
                          <LogOut size={17} />
                        </ListItemIcon>
                        Déconnexion
                      </MenuItem>
                    </Box>
                  </Box>
                )}
              </Box>
            ) : (
              <>
                <Link to="/login" className="account-button">
                  <UserRound size={22} strokeWidth={1.6} />
                  <div>
                    <small>Bienvenue chez DFL Fresh</small>
                    <strong>Se connecter</strong>
                  </div>
                </Link>
                <Link
                  to="/login"
                  className="mobile-profile-pill"
                  aria-label="Se connecter"
                >
                  <span className="mobile-profile-avatar">
                    <UserRound size={16} strokeWidth={2} />
                  </span>
                  <ChevronDown
                    size={14}
                    className={`mobile-profile-chevron${accountOpen ? ' mobile-profile-chevron--open' : ''}`}
                  />
                </Link>
              </>
            )}

            <button
              type="button"
              className="bag-button"
              onClick={openDrawer}
              aria-label={`Votre panier, ${totalItems} articles`}
            >
              <ShoppingBag size={22} strokeWidth={1.6} />
              <span className="cart-badge">{totalItems}</span>
              <span className="bag-label">{totalPrice.toFixed(0)} DH</span>
            </button>
          </div>
        </div>

        <div className="nav-band" ref={menuRef} onMouseLeave={() => setMenuKey(null)}>
          <nav className="shell nav-items" aria-label="Rayons">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.slug}
                  type="button"
                  className="nav-item"
                  data-active={
                    item.slug === 'contact'
                      ? location.pathname === '/contact'
                      : menuKey === item.slug
                  }
                  aria-expanded={item.slug === 'contact' ? undefined : menuKey === item.slug}
                  onMouseEnter={() =>
                    setMenuKey(item.slug === 'promotions' || item.slug === 'contact' ? null : item.slug)
                  }
                  onClick={() => {
                    if (item.slug === 'contact') {
                      navigate('/contact')
                    } else if (item.slug === 'promotions') {
                      navigate('/produits?promo=true')
                    } else if (item.slug === 'tous' || item.slug === 'frais') {
                      navigate('/produits')
                    } else {
                      navigate(`/produits?category=${item.slug}`)
                    }
                    setMenuKey(null)
                  }}
                >
                  <Icon size={16} />
                  <span>{item.name}</span>
                  {item.slug !== 'promotions' && item.slug !== 'contact' && <ChevronDown size={12} />}
                </button>
              )
            })}
          </nav>

          {menuKey && (
            <div className="mega-menu">
              <div className="shell mega-inner">
                <div>
                  <h2 className="mega-title">{selectedMega.name}</h2>
                  <Link
                    className="see-all"
                    to={menuKey === 'tous' || menuKey === 'frais' ? '/produits' : `/produits?category=${selectedMega.slug}`}
                    onClick={() => setMenuKey(null)}
                  >
                    Tout le rayon <ArrowRight size={14} />
                  </Link>
                </div>
                <div className="mega-links">
                  {megaCats.map((category) => (
                    <Link
                      key={category.slug}
                      to={`/produits?category=${category.slug}`}
                      onClick={() => setMenuKey(null)}
                    >
                      {category.name}
                      <ChevronRight size={12} />
                    </Link>
                  ))}
                </div>
                <img src={selectedMega.image} alt={selectedMega.name} className="mega-photo" />
              </div>
            </div>
          )}
        </div>
      </header>

      <MobileNavDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        categories={megaCats}
      />

      <Dialog open={cityDialogOpen} onClose={() => setCityDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Choisir votre ville de livraison</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel>Ville</InputLabel>
            <Select
              value={deliveryCity}
              label="Ville"
              onChange={(e) => {
                setDeliveryCity(e.target.value)
                localStorage.setItem('dfl_city', e.target.value)
              }}
            >
              {CITIES.map((c) => (
                <MenuItem key={c} value={c}>{c}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button variant="contained" onClick={() => setCityDialogOpen(false)} sx={{ bgcolor: COLORS.primaryGreen }}>
            Confirmer
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

export default ClientHeader
