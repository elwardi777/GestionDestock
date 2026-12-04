import React, { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Grid2x2,
  Headset,
  Home,
  LogIn,
  LogOut,
  Package,
  ShoppingCart,
  Tag,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useCart } from '../../contexts/CartContext'

export interface MobileNavCategory {
  slug: string
  name: string
  image: string
}

interface MobileNavDrawerProps {
  open: boolean
  onClose: () => void
  categories: MobileNavCategory[]
}

const ROLE_LABELS: Record<string, string> = {
  client: 'Client DFL Fresh',
  administrator: 'Administrateur',
  admin: 'Administrateur',
  gestionnaire: 'Gestionnaire',
  commercial: 'Commercial',
  acheteur: 'Acheteur',
  livreur: 'Livreur',
}

const MobileNavDrawer: React.FC<MobileNavDrawerProps> = ({ open, onClose, categories }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuth()
  const { totalItems } = useCart()
  const [categoriesExpanded, setCategoriesExpanded] = useState(false)

  // Close on Escape key
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  // Prevent background scrolling while drawer is open
  useEffect(() => {
    if (!open) return
    const prevBodyOverflow = document.body.style.overflow
    const prevHtmlOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevBodyOverflow
      document.documentElement.style.overflow = prevHtmlOverflow
    }
  }, [open])

  // Auto-expand categories if user is currently on a category filter route
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (location.pathname === '/produits' && params.get('category')) {
      setCategoriesExpanded(true)
    }
  }, [location.pathname, location.search])

  const handleNavigate = (path: string) => {
    onClose()
    navigate(path)
  }

  const handleLogout = async () => {
    onClose()
    await logout()
  }

  const searchParams = new URLSearchParams(location.search)
  const activeCategory = searchParams.get('category')
  const isPromoActive = location.pathname === '/produits' && searchParams.get('promo') === 'true'
  const isProductsActive =
    location.pathname === '/produits' && !activeCategory && !isPromoActive

  const accountPath =
    !user
      ? '/login'
      : user.role === 'client'
        ? '/profil'
        : user.role === 'livreur'
          ? '/delivery'
          : '/admin'

  const userInitial = user?.full_name?.trim().charAt(0).toUpperCase() || 'U'

  return (
    <div
      className={`mnav-root${open ? ' mnav-root--open' : ''}`}
      aria-hidden={!open}
    >
      {/* Semi-transparent dark overlay */}
      <div
        className="mnav-overlay"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Left-side slide-in drawer */}
      <aside
        className="mnav-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Menu de navigation mobile DFL Fresh"
      >
        {/* Top Brand Row + Close Button */}
        <div className="mnav-top">
          <button
            type="button"
            className="mnav-brand"
            onClick={() => handleNavigate('/')}
          >
            <img src="/logo.png" alt="DFL Fresh" className="mnav-brand-logo" />
            <span className="mnav-brand-name">DFL Fresh</span>
          </button>

          <button
            type="button"
            className="mnav-close"
            onClick={onClose}
            aria-label="Fermer le menu"
          >
            <X size={20} strokeWidth={2} />
          </button>
        </div>

        <div className="mnav-divider" />

        {/* Scrollable Navigation Menu */}
        <nav className="mnav-scroll" aria-label="Navigation principale">
          <div className="mnav-section-label">Menu</div>

          <ul className="mnav-list">
            <li>
              <button
                type="button"
                className={`mnav-item${location.pathname === '/' ? ' mnav-item--active' : ''}`}
                onClick={() => handleNavigate('/')}
              >
                <Home size={19} strokeWidth={1.9} className="mnav-icon" />
                <span className="mnav-label">Accueil</span>
              </button>
            </li>

            <li>
              <button
                type="button"
                className={`mnav-item${isProductsActive ? ' mnav-item--active' : ''}`}
                onClick={() => handleNavigate('/produits')}
              >
                <Package size={19} strokeWidth={1.9} className="mnav-icon" />
                <span className="mnav-label">Produits</span>
              </button>
            </li>

            <li>
              <button
                type="button"
                className={`mnav-item${activeCategory ? ' mnav-item--active' : ''}`}
                aria-expanded={categoriesExpanded}
                onClick={() => setCategoriesExpanded((prev) => !prev)}
              >
                <Grid2x2 size={19} strokeWidth={1.9} className="mnav-icon" />
                <span className="mnav-label">Catégories</span>
                <ChevronDown
                  size={16}
                  className={`mnav-chevron${categoriesExpanded ? ' mnav-chevron--open' : ''}`}
                />
              </button>

              {categoriesExpanded && (
                <ul className="mnav-sublist">
                  {categories.map((cat) => {
                    const isCatActive = location.pathname === '/produits' && activeCategory === cat.slug
                    return (
                      <li key={cat.slug}>
                        <button
                          type="button"
                          className={`mnav-subitem${isCatActive ? ' mnav-subitem--active' : ''}`}
                          onClick={() => handleNavigate(`/produits?category=${cat.slug}`)}
                        >
                          <span className="mnav-subdot" />
                          <span>{cat.name}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>

            <li>
              <button
                type="button"
                className={`mnav-item${isPromoActive ? ' mnav-item--active' : ''}`}
                onClick={() => handleNavigate('/produits?promo=true')}
              >
                <Tag size={19} strokeWidth={1.9} className="mnav-icon" />
                <span className="mnav-label">Promotions</span>
              </button>
            </li>

            <li>
              <button
                type="button"
                className={`mnav-item${location.pathname === '/panier' || location.pathname === '/cart' ? ' mnav-item--active' : ''}`}
                onClick={() => handleNavigate('/panier')}
              >
                <ShoppingCart size={19} strokeWidth={1.9} className="mnav-icon" />
                <span className="mnav-label">Panier</span>
                {totalItems > 0 && (
                  <span className="mnav-badge">{totalItems > 99 ? '99+' : totalItems}</span>
                )}
              </button>
            </li>

            <li>
              <button
                type="button"
                className={`mnav-item${location.pathname === '/mes-commandes' ? ' mnav-item--active' : ''}`}
                onClick={() => handleNavigate('/mes-commandes')}
              >
                <ClipboardList size={19} strokeWidth={1.9} className="mnav-icon" />
                <span className="mnav-label">Mes Commandes</span>
              </button>
            </li>

            <li>
              <button
                type="button"
                className={`mnav-item${location.pathname === '/profil' ? ' mnav-item--active' : ''}`}
                onClick={() => handleNavigate(accountPath)}
              >
                <UserRound size={19} strokeWidth={1.9} className="mnav-icon" />
                <span className="mnav-label">Mon Compte</span>
              </button>
            </li>

            <li>
              <button
                type="button"
                className={`mnav-item${location.pathname === '/contact' ? ' mnav-item--active' : ''}`}
                onClick={() => handleNavigate('/contact')}
              >
                <Headset size={19} strokeWidth={1.9} className="mnav-icon" />
                <span className="mnav-label">Contact</span>
              </button>
            </li>
          </ul>
        </nav>

        {/* Bottom Footer: Profile Card + Logout / CTA */}
        <div className="mnav-footer">
          <div className="mnav-divider" />

          <div className="mnav-profile-section">
            {user ? (
              <button
                type="button"
                className="mnav-profile-card"
                onClick={() => handleNavigate(accountPath)}
              >
                <div className="mnav-avatar" aria-hidden="true">
                  {userInitial}
                </div>
                <div className="mnav-profile-info">
                  <strong className="mnav-profile-name">{user.full_name}</strong>
                  <span className="mnav-profile-meta">
                    {user.email || ROLE_LABELS[user.role] || 'Compte client'}
                  </span>
                </div>
                <ChevronRight size={16} className="mnav-profile-arrow" />
              </button>
            ) : (
              <div className="mnav-auth-card">
                <div className="mnav-auth-header">
                  <div className="mnav-avatar mnav-avatar--guest" aria-hidden="true">
                    <UserRound size={18} strokeWidth={1.8} />
                  </div>
                  <div className="mnav-profile-info">
                    <strong className="mnav-profile-name">Bienvenue</strong>
                    <span className="mnav-profile-meta">Connectez-vous à votre compte</span>
                  </div>
                </div>
                <div className="mnav-auth-actions">
                  <button
                    type="button"
                    className="mnav-auth-btn mnav-auth-btn--primary"
                    onClick={() => handleNavigate('/login')}
                  >
                    <LogIn size={15} />
                    <span>Connexion</span>
                  </button>
                  <button
                    type="button"
                    className="mnav-auth-btn mnav-auth-btn--secondary"
                    onClick={() => handleNavigate('/register')}
                  >
                    <UserPlus size={15} />
                    <span>Inscription</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {user ? (
            <button
              type="button"
              className="mnav-logout-btn"
              onClick={handleLogout}
            >
              <LogOut size={18} strokeWidth={1.9} />
              <span>Déconnexion</span>
            </button>
          ) : (
            <button
              type="button"
              className="mnav-cta-card"
              onClick={() => handleNavigate('/produits?promo=true')}
            >
              <span>Découvrir nos offres</span>
              <ChevronRight size={17} />
            </button>
          )}
        </div>
      </aside>
    </div>
  )
}

export default MobileNavDrawer

