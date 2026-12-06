import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Chip, CircularProgress, Divider, IconButton, Paper, Typography } from '@mui/material'
import { ArrowRight, Clock, Plus, Search, Sparkles, Tag, X } from 'lucide-react'
import { useCart } from '../../contexts/CartContext'
import { API_URL, productsApi, promotionsApi } from '../../services/api'
import { Product } from '../../types'
import { formatCurrency } from '../../utils/currency'

interface CategoryItem {
  slug: string
  name: string
  image: string
  description?: string
}

interface Props {
  categories: CategoryItem[]
}

const PUBLIC_PAGES = [
  { label: 'Tous les produits', path: '/produits', keywords: 'catalogue fruits legumes' },
  { label: 'Promotions', path: '/produits?categorie=promotions', keywords: 'remises offres' },
  { label: 'Paniers Prêts', path: '/produits?categorie=paniers-prets', keywords: 'panier box' },
  { label: 'Fruits Exotiques', path: '/produits?categorie=fruits-exotiques', keywords: 'mangue avocat' },
]

const RECENT_KEY = 'dfl_client_recent_searches'

const ClientGlobalSearch: React.FC<Props> = ({ categories }) => {
  const navigate = useNavigate()
  const { addItem } = useCart()
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [tab, setTab] = useState<'all' | 'products' | 'categories' | 'promotions' | 'pages'>('all')
  const [loading, setLoading] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
  const [promotions, setPromotions] = useState<any[]>([])
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_KEY)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false)
      }
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocused(false)
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onEsc)
    }
  }, [])

  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setProducts([])
      setPromotions([])
      setLoading(false)
      return
    }
    setLoading(true)
    const timer = setTimeout(() => {
      Promise.all([
        productsApi.list({ search: q, limit: 8 }).then((r) => r.data?.products || r.data || []).catch(() => []),
        promotionsApi.list().then((r) => r.data?.promotions || r.data || []).catch(() => []),
      ])
        .then(([prods, promos]) => {
          setProducts(Array.isArray(prods) ? prods : [])
          const lower = q.toLowerCase()
          const matchedPromos = (Array.isArray(promos) ? promos : []).filter(
            (p: any) =>
              (p.title || '').toLowerCase().includes(lower) ||
              (p.product_name || '').toLowerCase().includes(lower) ||
              (p.code || '').toLowerCase().includes(lower)
          )
          setPromotions(matchedPromos.slice(0, 5))
        })
        .finally(() => setLoading(false))
    }, 250)
    return () => clearTimeout(timer)
  }, [query])

  const matchedCategories = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return categories.slice(0, 5)
    return categories.filter((c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q))
  }, [categories, query])

  const matchedPages = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return PUBLIC_PAGES
    return PUBLIC_PAGES.filter((p) => p.label.toLowerCase().includes(q) || p.keywords.includes(q))
  }, [query])

  const saveRecent = (term: string) => {
    const t = term.trim()
    if (!t) return
    const next = [t, ...recent.filter((r) => r.toLowerCase() !== t.toLowerCase())].slice(0, 5)
    setRecent(next)
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  const removeRecent = (e: React.MouseEvent, term: string) => {
    e.stopPropagation()
    const next = recent.filter((r) => r !== term)
    setRecent(next)
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    saveRecent(query)
    setFocused(false)
    navigate(`/produits?q=${encodeURIComponent(query.trim())}`)
  }

  const highlight = (text: string) => {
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

  const totalCount = products.length + matchedCategories.length + promotions.length + matchedPages.length

  return (
    <Box ref={containerRef} sx={{ position: 'relative', flex: 1, maxWidth: { xs: '100%', md: 480 }, mx: { md: 'auto' }, minWidth: 0 }}>
      <form
        className="search-form"
        role="search"
        onSubmit={handleSubmit}
        style={{ position: 'relative', display: 'flex', alignItems: 'center', flexWrap: 'nowrap' }}
      >
        <input
          aria-label="Rechercher un produit, fruit, légume..."
          placeholder="Rechercher un produit, fruit, légume..."
          value={query}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            if (!focused) setFocused(true)
          }}
          style={{ flex: 1, minWidth: 0, paddingRight: query ? 76 : 44 }}
        />
        {query && (
          <IconButton
            size="small"
            onClick={() => setQuery('')}
            aria-label="Effacer"
            sx={{
              position: 'absolute',
              right: 44,
              top: '50%',
              transform: 'translateY(-50%)',
              width: 26,
              height: 26,
              bgcolor: '#F1F3F2',
              color: '#064E32',
              zIndex: 2,
              '&:hover': { bgcolor: '#E8F5EC', color: '#087A3D' },
            }}
          >
            <X size={14} />
          </IconButton>
        )}
        <button type="submit" className="search-submit" aria-label="Rechercher" style={{ flexShrink: 0 }}>
          {loading ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : <Search size={18} />}
        </button>
      </form>

      {focused && (
        <Paper
          elevation={0}
          sx={{
            position: { xs: 'fixed', md: 'absolute' },
            top: { xs: 72, md: 'calc(100% + 8px)' },
            left: { xs: 12, md: 0 },
            right: { xs: 12, md: 0 },
            borderRadius: '16px',
            bgcolor: '#FFFFFF',
            border: '1px solid #E5EBE7',
            boxShadow: '0 16px 40px rgba(6, 78, 50, 0.14)',
            zIndex: 1400,
            maxHeight: { xs: 'calc(100vh - 96px)', md: 480 },
            overflowY: 'auto',
          }}
        >
          {/* Dropdown Top Bar with Close Button */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              px: 2,
              pt: 1.25,
              pb: query.trim() ? 0.5 : 1,
              borderBottom: !query.trim() && recent.length === 0 ? '1px solid #E5EBE7' : 'none',
            }}
          >
            <Typography variant="caption" sx={{ color: '#718078', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.68rem' }}>
              {query.trim() ? 'Résultats de recherche' : 'Recherche rapide'}
            </Typography>
            <IconButton
              size="small"
              onClick={() => setFocused(false)}
              aria-label="Fermer la recherche"
              sx={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                bgcolor: '#F1F3F2',
                color: '#064E32',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease',
                '&:hover': {
                  bgcolor: '#E8F5EC',
                  color: '#087A3D',
                },
              }}
            >
              <X size={15} />
            </IconButton>
          </Box>

          {!query.trim() && recent.length > 0 && (
            <Box sx={{ p: 1.5, borderBottom: '1px solid #E5EBE7' }}>
              <Typography variant="caption" sx={{ px: 1, color: '#718078', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                Recherches récentes
              </Typography>
              {recent.map((term) => (
                <Box
                  key={term}
                  onClick={() => setQuery(term)}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 1,
                    py: 0.75,
                    borderRadius: '8px',
                    cursor: 'pointer',
                    '&:hover': { bgcolor: '#E8F5EC' },
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Clock size={14} color="#718078" />
                    <Typography variant="body2" sx={{ fontSize: '0.85rem' }}>{term}</Typography>
                  </Box>
                  <IconButton size="small" onClick={(e) => removeRecent(e, term)} sx={{ p: 0.25 }}>
                    <X size={13} color="#718078" />
                  </IconButton>
                </Box>
              ))}
            </Box>
          )}

          {query.trim() && (
            <Box sx={{ display: 'flex', gap: 0.75, px: 2, pt: 1.5, pb: 1, overflowX: 'auto', borderBottom: '1px solid #E5EBE7' }}>
              {[
                { key: 'all', label: `Tout (${totalCount})` },
                { key: 'products', label: `Produits (${products.length})` },
                { key: 'categories', label: `Catégories (${matchedCategories.length})` },
                { key: 'promotions', label: `Promotions (${promotions.length})` },
                { key: 'pages', label: `Pages (${matchedPages.length})` },
              ].map((t) => (
                <Chip
                  key={t.key}
                  size="small"
                  label={t.label}
                  onClick={() => setTab(t.key as any)}
                  sx={{
                    height: 26,
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    bgcolor: tab === t.key ? '#087A3D' : '#F7F9F8',
                    color: tab === t.key ? '#FFFFFF' : '#718078',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </Box>
          )}

          <Box sx={{ p: 1.5 }}>
            {query.trim() && !loading && totalCount === 0 && (
              <Box sx={{ py: 4, textAlign: 'center' }}>
                <Typography variant="body2" sx={{ color: '#718078', fontWeight: 500 }}>
                  Aucun produit trouvé
                </Typography>
              </Box>
            )}

            {(tab === 'all' || tab === 'products') && products.length > 0 && (
              <Box sx={{ mb: 1.5 }}>
                <Typography variant="caption" sx={{ px: 1, color: '#718078', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                  Produits
                </Typography>
                {products.map((p) => {
                  const available = p.is_active && p.quantity > 0
                  return (
                    <Box
                      key={p.id}
                      onClick={() => {
                        saveRecent(query || p.name_fr)
                        setFocused(false)
                        navigate(`/produits/${p.id}`)
                      }}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.25,
                        p: 1,
                        borderRadius: '10px',
                        cursor: 'pointer',
                        '&:hover': { bgcolor: '#F7F9F8' },
                      }}
                    >
                      <Box
                        component="img"
                        src={p.image_url ? `${API_URL}${p.image_url}` : '/store-assets/frais-removebg-preview.png'}
                        alt={p.name_fr}
                        sx={{ width: 42, height: 42, borderRadius: '8px', objectFit: p.image_url ? 'cover' : 'contain', flexShrink: 0, bgcolor: '#F7F9F8' }}
                      />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: '#172B24', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {highlight(p.name_fr)}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#087A3D', fontWeight: 700 }}>
                          {formatCurrency(p.selling_price)} / {p.unit}
                        </Typography>
                        {!available && (
                          <Chip label="Rupture" size="small" sx={{ ml: 1, height: 18, fontSize: '0.65rem', bgcolor: '#FDECEC', color: '#C62828' }} />
                        )}
                      </Box>
                      <IconButton
                        size="small"
                        disabled={!available}
                        onClick={(e) => {
                          e.stopPropagation()
                          addItem(p, 1)
                        }}
                        aria-label="Ajouter au panier"
                        sx={{
                          bgcolor: available ? '#E8F5EC' : '#F1F3F2',
                          color: available ? '#087A3D' : '#9E9E9E',
                          '&:hover': { bgcolor: '#087A3D', color: '#FFFFFF' },
                        }}
                      >
                        <Plus size={16} />
                      </IconButton>
                    </Box>
                  )
                })}
              </Box>
            )}

            {(tab === 'all' || tab === 'categories') && matchedCategories.length > 0 && (
              <Box sx={{ mb: 1.5 }}>
                <Typography variant="caption" sx={{ px: 1, color: '#718078', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                  Catégories
                </Typography>
                {matchedCategories.map((c) => (
                  <Box
                    key={c.slug}
                    onClick={() => {
                      saveRecent(query || c.name)
                      setFocused(false)
                      navigate(`/produits?categorie=${c.slug}`)
                    }}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.25,
                      p: 1,
                      borderRadius: '10px',
                      cursor: 'pointer',
                      '&:hover': { bgcolor: '#E8F5EC' },
                    }}
                  >
                    <Box component="img" src={c.image} alt={c.name} sx={{ width: 32, height: 32, borderRadius: '8px', objectFit: 'cover' }} />
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: '#172B24' }}>{highlight(c.name)}</Typography>
                    </Box>
                    <ArrowRight size={15} color="#718078" />
                  </Box>
                ))}
              </Box>
            )}

            {(tab === 'all' || tab === 'promotions') && promotions.length > 0 && (
              <Box sx={{ mb: 1.5 }}>
                <Typography variant="caption" sx={{ px: 1, color: '#718078', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                  Promotions
                </Typography>
                {promotions.map((pr: any) => (
                  <Box
                    key={pr.id || pr._id}
                    onClick={() => {
                      setFocused(false)
                      navigate('/produits?categorie=promotions')
                    }}
                    sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1, borderRadius: '10px', cursor: 'pointer', '&:hover': { bgcolor: '#E8F5EC' } }}
                  >
                    <Tag size={16} color="#087A3D" />
                    <Typography variant="body2" sx={{ flex: 1, fontWeight: 600 }}>{pr.title || pr.product_name}</Typography>
                    {pr.discount_percent && <Chip label={`-${pr.discount_percent}%`} size="small" sx={{ bgcolor: '#E8F5EC', color: '#087A3D', fontWeight: 700 }} />}
                  </Box>
                ))}
              </Box>
            )}

            {(tab === 'all' || tab === 'pages') && matchedPages.length > 0 && (
              <Box>
                <Typography variant="caption" sx={{ px: 1, color: '#718078', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                  Pages
                </Typography>
                {matchedPages.map((pg) => (
                  <Box
                    key={pg.path}
                    onClick={() => {
                      setFocused(false)
                      navigate(pg.path)
                    }}
                    sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1, borderRadius: '10px', cursor: 'pointer', '&:hover': { bgcolor: '#E8F5EC' } }}
                  >
                    <Sparkles size={15} color="#087A3D" />
                    <Typography variant="body2" sx={{ flex: 1, fontWeight: 600 }}>{highlight(pg.label)}</Typography>
                    <ArrowRight size={15} color="#718078" />
                  </Box>
                ))}
              </Box>
            )}
          </Box>

          {query.trim() && (
            <>
              <Divider sx={{ borderColor: '#E5EBE7' }} />
              <Box
                onClick={handleSubmit}
                sx={{
                  p: 1.25,
                  textAlign: 'center',
                  cursor: 'pointer',
                  color: '#087A3D',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  '&:hover': { bgcolor: '#E8F5EC' },
                }}
              >
                Voir tous les résultats pour « {query.trim()} »
              </Box>
            </>
          )}
        </Paper>
      )}
    </Box>
  )
}

export default ClientGlobalSearch

