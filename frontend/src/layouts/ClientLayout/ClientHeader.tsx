import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import {
  Menu, MenuItem, ListItemIcon, Divider, Typography, Box,
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Select, FormControl, InputLabel
} from '@mui/material'
import {
  Search, UserRound, LogOut, ChevronDown, ChevronRight,
  LayoutDashboard, Truck, Tag, Apple, Cherry,
  Carrot, Citrus, Leaf, ShoppingBasket, Sparkles, MapPin, ArrowRight, X,
  Menu as MenuIcon, Headset, Home
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../../contexts/AuthContext'
import { API_URL, categoriesApi, productsApi } from '../../services/api'
import { Category, Product } from '../../types'
import { COLORS } from '../../theme/theme'
import ClientGlobalSearch from './ClientGlobalSearch'
import MobileNavDrawer from './MobileNavDrawer'

const STORE_CATEGORY_ASSETS: Record<string, string> = {
  fruits: '/store-assets/fruits-removebg-preview.png',
  legumes: '/store-assets/legumes-removebg-preview.png',
  'fruits-exotiques': '/store-assets/exotiques-removebg-preview.png',
  herbes: '/store-assets/herbes-removebg-preview.png',
  'paniers-prets': '/store-assets/paniers-removebg-preview.png',
}

const getTransparentCategoryAsset = (slug: string, name?: string): string | undefined => {
  const s = (slug || '').toLowerCase()
  if (STORE_CATEGORY_ASSETS[s]) return STORE_CATEGORY_ASSETS[s]
  const n = (name || '').toLowerCase()
  const key = `${s} ${n}`
  if (key.includes('herbe')) return STORE_CATEGORY_ASSETS.herbes
  if (key.includes('exotique')) return STORE_CATEGORY_ASSETS['fruits-exotiques']
  if (key.includes('panier')) return STORE_CATEGORY_ASSETS['paniers-prets']
  if (key.includes('legume') || key.includes('légume')) return STORE_CATEGORY_ASSETS.legumes
  if (key.includes('fruit')) return STORE_CATEGORY_ASSETS.fruits
  return undefined
}

const FALLBACK_MEGA_CATS = [
  { slug: 'fruits', name: 'Fruits', image: '/store-assets/fruits-removebg-preview.png' },
  { slug: 'legumes', name: 'Légumes', image: '/store-assets/legumes-removebg-preview.png' },
  { slug: 'fruits-exotiques', name: 'Fruits Exotiques', image: '/store-assets/exotiques-removebg-preview.png' },
  { slug: 'herbes', name: 'Herbes', image: '/store-assets/herbes-removebg-preview.png' },
  { slug: 'paniers-prets', name: 'Paniers Prêts', image: '/store-assets/paniers-removebg-preview.png' },
]

const CATEGORY_CONTENT: Record<string, {
  title: string
  description: string
  icon: any
  popularItems: string[]
  categorySlug: string
}> = {
  all: {
    title: 'Fruits & Légumes Frais de saison',
    description: 'Une large sélection de produits locaux et de qualité.',
    icon: Sparkles,
    popularItems: [],
    categorySlug: '',
  },
  fruits: {
    title: 'Fruits Frais et Juteux',
    description: 'Découvrez notre sélection de fruits de saison, cueillis à maturité.',
    icon: Apple,
    popularItems: ['Pommes', 'Bananes', 'Oranges & Agrumes', 'Raisins', 'Fruits de saison'],
    categorySlug: 'fruits',
  },
  legumes: {
    title: 'Légumes Frais du Jardin',
    description: 'Des légumes locaux, frais et croquants pour vos recettes.',
    icon: Carrot,
    popularItems: ['Tomates', 'Carottes', 'Pommes de terre', 'Oignons', 'Courgettes'],
    categorySlug: 'legumes',
  },
  'fruits-exotiques': {
    title: 'Fruits Exotiques d\'Exception',
    description: 'Voyagez avec nos fruits exotiques venus des quatre coins du monde.',
    icon: Citrus,
    popularItems: ['Mangues', 'Ananas', 'Kiwi', 'Avocats', 'Fruits de la passion'],
    categorySlug: 'fruits-exotiques',
  },
  herbes: {
    title: 'Herbes Aromatiques Fraîches',
    description: 'Relevez vos plats avec nos herbes aromatiques de qualité.',
    icon: Leaf,
    popularItems: ['Basilic', 'Persil', 'Coriandre', 'Menthe', 'Ciboulette'],
    categorySlug: 'herbes',
  },
}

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
  const { user, logout } = useAuth()
  const [searchQuery, setSearchQuery] = useState('')
  const [menuKey, setMenuKey] = useState<string | null>(null)
  const [hoveredCategory, setHoveredCategory] = useState<string>('all')
  const [accountOpen, setAccountOpen] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [deliveryCity, setDeliveryCity] = useState(() => localStorage.getItem('dfl_city') || 'Casablanca')
  const [cityDialogOpen, setCityDialogOpen] = useState(false)
  const [announcementVisible, setAnnouncementVisible] = useState(
    () => localStorage.getItem(ANNOUNCEMENT_DISMISSED_KEY) !== 'true'
  )
  const [announcementClosing, setAnnouncementClosing] = useState(false)
  const [announcementIndex, setAnnouncementIndex] = useState(0)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isHeroVisible, setIsHeroVisible] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const accountRef = useRef<HTMLDivElement>(null)
  const closeTimerRef = useRef<number | null>(null)
  const menuCloseTimerRef = useRef<number | null>(null)
  const heroObserverRef = useRef<IntersectionObserver | null>(null)

  const { data: dbCategories } = useQuery<Category[]>({
    queryKey: ['public-categories'],
    queryFn: () => categoriesApi.list().then((r) => r.data),
  })

  const { data: megaProductsData } = useQuery<{ products?: Product[] }>({
    queryKey: ['mega-menu-products'],
    queryFn: () => productsApi.listPublic({ limit: 100 }).then((r) => r.data),
  })

  const megaProducts: Product[] = megaProductsData?.products || []

  const menuCategories = useMemo<Array<{ id?: string; slug: string; name: string; description?: string; image?: string }>>(() => {
    if (dbCategories?.length) {
      return dbCategories.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        image:
          getTransparentCategoryAsset(c.slug, c.name) ||
          (c.image_url ? `${API_URL}${c.image_url}` : undefined),
      }))
    }
    return FALLBACK_MEGA_CATS.map((c) => ({ slug: c.slug, name: c.name, image: c.image }))
  }, [dbCategories])

  const activeMenuCategory = useMemo(
    () => (hoveredCategory === 'all' ? null : menuCategories.find((c) => c.slug === hoveredCategory) || null),
    [hoveredCategory, menuCategories]
  )

  const popularProducts = useMemo(() => {
    const list = activeMenuCategory?.id
      ? megaProducts.filter(
          (p) => p.category_id === activeMenuCategory.id || p.category_slug === activeMenuCategory.slug
        )
      : megaProducts
    return list.slice(0, 7)
  }, [megaProducts, activeMenuCategory])

  const cancelMenuClose = () => {
    if (menuCloseTimerRef.current !== null) {
      window.clearTimeout(menuCloseTimerRef.current)
      menuCloseTimerRef.current = null
    }
  }

  const scheduleMenuClose = () => {
    cancelMenuClose()
    menuCloseTimerRef.current = window.setTimeout(() => setMenuKey(null), 140)
  }

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
      }
      if (menuCloseTimerRef.current !== null) {
        window.clearTimeout(menuCloseTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // IntersectionObserver to track Hero section visibility on homepage
  useEffect(() => {
    if (location.pathname !== '/') {
      setIsHeroVisible(false)
      if (heroObserverRef.current) {
        heroObserverRef.current.disconnect()
        heroObserverRef.current = null
      }
      return
    }

    const heroElement = document.querySelector('.hero-cinematic')
    if (!heroElement) {
      setIsHeroVisible(false)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        setIsHeroVisible(entry.isIntersecting)
      },
      {
        threshold: 0,
        rootMargin: '-70px 0px 0px 0px'
      }
    )

    observer.observe(heroElement)
    heroObserverRef.current = observer

    return () => {
      observer.disconnect()
      heroObserverRef.current = null
    }
  }, [location.pathname])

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
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target) &&
        !menuTriggerRef.current?.contains(event.target)
      ) {
        cancelMenuClose()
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
    cancelMenuClose()
    setMenuKey(null)
    setMobileDrawerOpen(false)
    setHoveredCategory('all')
  }, [location.pathname, location.search])

  useEffect(() => {
    if (!menuKey) {
      setHoveredCategory('all')
    } else if (menuKey === 'fruits-legumes' && hoveredCategory === 'all') {
      // Reset to 'all' when opening the menu
      setHoveredCategory('all')
    }
  }, [menuKey])

  const navItems = [
    { name: 'Toutes les catégories', icon: Sparkles, slug: 'categories-all', isPill: true },
    { name: 'Accueil', icon: Home, slug: 'accueil' },
    { name: 'Promotions', icon: Tag, slug: 'promotions' },
    { name: 'Contact', icon: Headset, slug: 'contact' },
  ]

  // Use static nav items only
  const allNavItems = navItems

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setMenuKey(null)
    navigate(`/produits?q=${encodeURIComponent(searchQuery)}`)
  }

  // Sync active state with URL parameters
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const categorySlug = params.get('category')
    if (categorySlug && location.pathname === '/produits') {
      // Highlight the corresponding nav item if on products page with category filter
      // Don't open the mega-menu, just highlight
    }
  }, [location.pathname, location.search])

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

      <header className={`site-header${isScrolled ? ' site-header--scrolled' : ''}${location.pathname === '/' && isHeroVisible && !isScrolled ? ' site-header--home' : ''}`}>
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

          {/* Unified Navigation */}
          <nav className="header-nav" aria-label="Navigation principale">
            {allNavItems.map((item) => {
              const Icon = item.icon
              const hasDropdown = item.slug === 'categories-all'
              return (
                <button
                  key={item.slug}
                  type="button"
                  ref={hasDropdown ? menuTriggerRef : undefined}
                  className={`nav-item ${item.isPill ? 'nav-item--pill' : ''}`}
                  data-slug={item.slug}
                  data-active={
                    item.slug === 'accueil'
                      ? location.pathname === '/'
                      : item.slug === 'contact'
                      ? location.pathname === '/contact'
                      : menuKey === item.slug
                  }
                  aria-expanded={hasDropdown ? menuKey === item.slug : undefined}
                  onMouseEnter={() => {
                    if (hasDropdown) {
                      cancelMenuClose()
                      setMenuKey(item.slug)
                      setHoveredCategory('all')
                    } else {
                      cancelMenuClose()
                      setMenuKey(null)
                    }
                  }}
                  onMouseLeave={() => {
                    if (hasDropdown) {
                      scheduleMenuClose()
                    }
                  }}
                  onClick={(e) => {
                    if (window.innerWidth <= 760 && hasDropdown) {
                      e.preventDefault()
                      setMenuKey(menuKey === item.slug ? null : item.slug)
                    } else {
                      if (item.slug === 'accueil') {
                        navigate('/')
                        setMenuKey(null)
                      } else if (item.slug === 'promotions') {
                        navigate('/produits?promo=true')
                        setMenuKey(null)
                      } else if (item.slug === 'categories-all') {
                        if (window.innerWidth > 760) {
                          setMenuKey(item.slug)
                        } else {
                          navigate('/produits')
                          setMenuKey(null)
                        }
                      } else if (item.slug === 'contact') {
                        navigate('/contact')
                        setMenuKey(null)
                      }
                    }
                  }}
                >
                  <Icon size={16} />
                  <span>{item.name}</span>
                  {hasDropdown && <ChevronDown size={12} />}
                </button>
              )
            })}
          </nav>

          <ClientGlobalSearch categories={FALLBACK_MEGA_CATS} />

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
          </div>
        </div>
      {/* Mega Menu */}
      {menuKey === 'categories-all' && (
        <div
          className="mega-menu"
          ref={menuRef}
          onMouseEnter={() => {
            cancelMenuClose()
            setMenuKey('categories-all')
          }}
          onMouseLeave={scheduleMenuClose}
        >
          <div className="shell mega-inner">
            {/* Column 1 - Main Categories */}
            <div className="mega-column mega-column--main">
              <button
                type="button"
                className="mega-cat-header"
                onMouseEnter={() => setHoveredCategory('all')}
                onClick={() => {
                  navigate('/produits')
                  setMenuKey(null)
                }}
              >
                <Sparkles size={18} />
                <span>Tous les Fruits & Légumes</span>
                <ChevronRight size={14} />
              </button>
              <div className="mega-cat-list">
                {menuCategories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    className={`mega-cat-item ${hoveredCategory === cat.slug ? 'mega-cat-item--active' : ''}`}
                    onMouseEnter={() => setHoveredCategory(cat.slug)}
                    onClick={() => {
                      navigate(`/produits?category=${cat.slug}`)
                      setMenuKey(null)
                    }}
                  >
                    <span>{cat.name}</span>
                    <ChevronRight size={14} />
                  </button>
                ))}
              </div>
            </div>

            {/* Column 2 - Popular Products */}
            <div className="mega-column">
              <div className="mega-section-header">
                <Leaf size={20} />
                <h3>
                  {activeMenuCategory ? `${activeMenuCategory.name} populaires` : 'Produits populaires'}
                </h3>
              </div>
              <div className="mega-divider" />
              <div className="mega-links-vertical">
                {popularProducts.length > 0
                  ? popularProducts.map((p) => (
                      <Link
                        key={p.id}
                        to={`/products/${p.slug || p.id}`}
                        onClick={() => setMenuKey(null)}
                      >
                        {p.name_fr}
                      </Link>
                    ))
                  : (CATEGORY_CONTENT[hoveredCategory]?.popularItems || []).map((name) => (
                      <Link key={name} to={`/produits?q=${encodeURIComponent(name)}`} onClick={() => setMenuKey(null)}>
                        {name}
                      </Link>
                    ))}
                <Link
                  to={activeMenuCategory ? `/produits?category=${activeMenuCategory.slug}` : '/produits'}
                  className="mega-see-all"
                  onClick={() => setMenuKey(null)}
                >
                  {activeMenuCategory ? `Voir tout ${activeMenuCategory.name}` : 'Voir tout le catalogue'}{' '}
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            {/* Column 3 - Categories */}
            <div className="mega-column">
              <div className="mega-section-header">
                <Tag size={20} />
                <h3>Catégories</h3>
              </div>
              <div className="mega-divider" />
              <div className="mega-links-vertical">
                {menuCategories.map((cat) => (
                  <Link
                    key={cat.slug}
                    to={`/produits?category=${cat.slug}`}
                    onClick={() => setMenuKey(null)}
                    className={hoveredCategory === cat.slug ? 'mega-link--active' : undefined}
                  >
                    {cat.name}
                  </Link>
                ))}
                <Link to="/produits" className="mega-see-all" onClick={() => setMenuKey(null)}>
                  Voir tout le catalogue <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            {/* Column 4 - Promotional Banner */}
            <div className="mega-column mega-column--banner">
              <div className="mega-banner">
                <div className="mega-banner-content">
                  <h3>
                    {activeMenuCategory?.name || CATEGORY_CONTENT[hoveredCategory]?.title || 'Fruits & Légumes Frais'}
                  </h3>
                  <p>
                    {activeMenuCategory?.description ||
                      CATEGORY_CONTENT[hoveredCategory]?.description ||
                      'Une large sélection de produits frais et de saison.'}
                  </p>
                  <button
                    className="mega-banner-cta"
                    onClick={() => {
                      navigate(activeMenuCategory ? `/produits?category=${activeMenuCategory.slug}` : '/produits')
                      setMenuKey(null)
                    }}
                  >
                    Découvrir <ArrowRight size={16} />
                  </button>
                </div>
                <img
                  src={
                    activeMenuCategory?.image ||
                    (hoveredCategory === 'all'
                      ? FALLBACK_MEGA_CATS[1].image
                      : FALLBACK_MEGA_CATS.find((c) => c.slug === hoveredCategory)?.image ||
                        FALLBACK_MEGA_CATS[0].image)
                  }
                  alt={activeMenuCategory?.name || 'Promotion'}
                  className="mega-banner-image"
                />
              </div>
            </div>
          </div>
        </div>
      )}
      </header>

      <MobileNavDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        categories={FALLBACK_MEGA_CATS}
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
