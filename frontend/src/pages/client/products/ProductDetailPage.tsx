import React, { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Container,
  Box,
  Typography,
  Grid,
  Button,
  IconButton,
  Tabs,
  Tab,
  Breadcrumbs,
  Chip,
  Skeleton,
  Divider,
  Dialog,
} from '@mui/material'
import {
  Plus,
  Minus,
  Heart,
  Truck,
  ShieldCheck,
  Leaf,
  ArrowLeft,
  Share2,
  ShoppingBasket,
  ZoomIn,
  X,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'
import { productsApi, API_URL } from '../../../services/api'
import { useCart } from '../../../contexts/CartContext'
import { useFavorites } from '../../../contexts/FavoritesContext'
import { COLORS } from '../../../theme/theme'
import { Product } from '../../../types'
import ProductCarousel from '../../../components/products/ProductCarousel'
import { RevealOnScroll } from '../../../components/common/Motion'

const RECENTLY_VIEWED_KEY = 'dfl_recently_viewed'

const resolveImg = (url?: string) => {
  if (!url) return ''
  return url.startsWith('http') ? url : `${API_URL}${url}`
}

const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { addItem, openDrawer } = useCart()
  const { enqueueSnackbar } = useSnackbar()
  const { isFavorite, isPending, toggleFavorite } = useFavorites()

  const [qty, setQty] = useState(1)
  const [tab, setTab] = useState(0)
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number } | null>(null)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([])

  useEffect(() => {
    setQty(1)
    setTab(0)
    setSelectedIdx(0)
    setZoomOrigin(null)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [slug])

  const { data: product, isLoading, isError } = useQuery<Product>({
    queryKey: ['product-detail', slug],
    queryFn: () => productsApi.get(slug!).then((r) => r.data),
    enabled: !!slug,
  })

  const { data: relatedData, isLoading: relatedLoading } = useQuery({
    queryKey: ['related-products', product?.category_slug || product?.category_id],
    queryFn: () =>
      productsApi
        .listPublic({
          category_id: product?.category_slug || product?.category_id,
          limit: 12,
        })
        .then((r) => r.data),
    enabled: !!product,
  })

  // SEO title & meta description + Recently viewed persistence
  useEffect(() => {
    if (!product) return
    document.title = `${product.name_fr} | DFL Fresh`
    const metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        product.description || `${product.name_fr} frais à ${product.selling_price.toFixed(2)} DH / ${product.unit} sur DFL Fresh.`
      )
    }

    try {
      const saved: Product[] = JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || '[]')
      const others = saved.filter((p) => p.id !== product.id)
      setRecentlyViewed(others.slice(0, 8))
      const updated = [product, ...others].slice(0, 10)
      localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated))
    } catch {
      // ignore storage errors
    }
  }, [product])

  const galleryImages = useMemo(() => {
    if (!product) return []
    if (Array.isArray(product.images) && product.images.length > 0) {
      const sorted = [...product.images].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      const primaryIdx = sorted.findIndex((i) => i.isPrimary)
      if (primaryIdx > 0) {
        const [primary] = sorted.splice(primaryIdx, 1)
        sorted.unshift(primary)
      }
      return sorted.map((i) => resolveImg(i.url)).filter(Boolean)
    }
    return product.image_url ? [resolveImg(product.image_url)] : []
  }, [product])

  const activeImage = galleryImages[selectedIdx] || galleryImages[0] || ''

  if (isLoading) {
    return (
      <Container maxWidth="lg" sx={{ py: 5 }}>
        <Skeleton width={260} height={24} sx={{ mb: 4 }} />
        <Grid container spacing={5}>
          <Grid item xs={12} md={6}>
            <Skeleton variant="rounded" height={440} sx={{ borderRadius: '18px' }} />
          </Grid>
          <Grid item xs={12} md={6}>
            <Skeleton height={48} width="70%" sx={{ mb: 2 }} />
            <Skeleton height={32} width="40%" sx={{ mb: 3 }} />
            <Skeleton height={160} />
          </Grid>
        </Grid>
      </Container>
    )
  }

  if (isError || !product) {
    return (
      <Container maxWidth="md" sx={{ py: 10, textAlign: 'center' }}>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
          Produit introuvable
        </Typography>
        <Button
          startIcon={<ArrowLeft size={18} />}
          onClick={() => navigate('/produits')}
          variant="contained"
          sx={{ bgcolor: '#064E35', '&:hover': { bgcolor: '#168A45' } }}
        >
          Retour au catalogue
        </Button>
      </Container>
    )
  }

  const maxStock = Math.max(0, Math.floor(Number(product.quantity || 0)))
  const isOutOfStock = !product.is_active || maxStock <= 0 || product.stock_status === 'rupture'
  const isLowStock = !isOutOfStock && product.stock_status === 'faible'
  const relatedProducts = (relatedData?.products || []).filter((p: Product) => p.id !== product.id)
  const fav = isFavorite(product.id)

  const handleAddToBag = () => {
    if (isOutOfStock || qty > maxStock) return
    addItem(product, qty)
    enqueueSnackbar(`${qty} × ${product.name_fr} ajouté au panier`, { variant: 'success' })
    openDrawer()
  }

  const handleShare = async () => {
    const shareUrl = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name_fr, url: shareUrl })
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl)
        enqueueSnackbar('Lien du produit copié', { variant: 'info' })
      }
    } catch {
      // user cancelled share
    }
  }

  return (
    <Box sx={{ bgcolor: COLORS.white, pb: 6 }} className="dfl-fade-in">
      <Container maxWidth="lg" sx={{ pt: 3 }}>
        {/* Breadcrumb */}
        <Breadcrumbs sx={{ mb: 3, fontSize: '0.84rem' }}>
          <Link to="/" style={{ color: '#064E35', fontWeight: 500 }}>
            Accueil
          </Link>
          <Link to="/produits" style={{ color: '#064E35', fontWeight: 500 }}>
            Catalogue
          </Link>
          {product.category_name && (
            <Link
              to={`/produits?category=${product.category_slug || product.category_id}`}
              style={{ color: '#064E35', fontWeight: 500 }}
            >
              {product.category_name}
            </Link>
          )}
          <Typography color="text.primary" sx={{ fontSize: '0.84rem', fontWeight: 600 }}>
            {product.name_fr}
          </Typography>
        </Breadcrumbs>

        {/* Main 2-Column Layout: LEFT = Gallery, RIGHT = Product Info */}
        <Grid container spacing={{ xs: 3.5, md: 6 }} alignItems="flex-start">
          {/* LEFT SIDE – Product Gallery */}
          <Grid item xs={12} md={6}>
            <Box
              onMouseMove={(e) => {
                if (!activeImage) return
                const rect = e.currentTarget.getBoundingClientRect()
                const x = ((e.clientX - rect.left) / rect.width) * 100
                const y = ((e.clientY - rect.top) / rect.height) * 100
                setZoomOrigin({ x, y })
              }}
              onMouseLeave={() => setZoomOrigin(null)}
              onClick={() => activeImage && setLightboxOpen(true)}
              sx={{
                position: 'relative',
                width: '100%',
                aspectRatio: '1 / 1',
                maxHeight: 480,
                bgcolor: '#F8FAF8',
                borderRadius: '18px',
                border: `1px solid ${COLORS.border}`,
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: activeImage ? 'zoom-in' : 'default',
              }}
            >
              {activeImage ? (
                <>
                  <Box
                    key={activeImage}
                    component="img"
                    src={activeImage}
                    alt={product.name_fr}
                    sx={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      transition: 'transform 220ms ease, opacity 260ms ease',
                      transformOrigin: zoomOrigin ? `${zoomOrigin.x}% ${zoomOrigin.y}%` : 'center center',
                      transform: zoomOrigin ? 'scale(1.6)' : 'scale(1)',
                      '@keyframes dflImgFade': {
                        from: { opacity: 0.4 },
                        to: { opacity: 1 },
                      },
                      animation: 'dflImgFade 260ms ease',
                    }}
                  />
                  <IconButton
                    size="small"
                    aria-label="Agrandir l'image"
                    sx={{
                      position: 'absolute',
                      bottom: 12,
                      right: 12,
                      bgcolor: 'rgba(255,255,255,0.92)',
                      color: '#064E35',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                    }}
                  >
                    <ZoomIn size={18} />
                  </IconButton>
                </>
              ) : (
                <Leaf size={64} color="#168A45" />
              )}
            </Box>

            {/* Thumbnail Strip (only when > 1 image) */}
            {galleryImages.length > 1 && (
              <Box
                sx={{
                  display: 'flex',
                  gap: 1.25,
                  mt: 1.75,
                  overflowX: 'auto',
                  pb: 0.5,
                  scrollbarWidth: 'thin',
                }}
              >
                {galleryImages.map((imgUrl, idx) => {
                  const active = idx === selectedIdx
                  return (
                    <Box
                      key={`${imgUrl}-${idx}`}
                      component="button"
                      type="button"
                      onClick={() => setSelectedIdx(idx)}
                      aria-label={`Voir image ${idx + 1}`}
                      sx={{
                        p: 0,
                        width: 72,
                        height: 72,
                        flexShrink: 0,
                        borderRadius: '12px',
                        overflow: 'hidden',
                        cursor: 'pointer',
                        bgcolor: '#F8FAF8',
                        border: active ? '2px solid #064E35' : `1px solid ${COLORS.border}`,
                        opacity: active ? 1 : 0.72,
                        transition: 'all 180ms ease',
                        '&:hover': { opacity: 1, borderColor: '#168A45' },
                      }}
                    >
                      <Box
                        component="img"
                        src={imgUrl}
                        alt={`${product.name_fr} ${idx + 1}`}
                        loading="lazy"
                        sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </Box>
                  )
                })}
              </Box>
            )}
          </Grid>

          {/* RIGHT SIDE – Product Information */}
          <Grid item xs={12} md={6} className="dfl-stagger-1">
            {product.category_name && (
              <Chip
                label={product.category_name}
                size="small"
                onClick={() => navigate(`/produits?category=${product.category_slug || product.category_id}`)}
                sx={{
                  mb: 1.25,
                  bgcolor: '#E8F5EC',
                  color: '#064E35',
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                }}
              />
            )}

            <Typography
              variant="h3"
              sx={{
                fontWeight: 800,
                color: '#172B24',
                mb: 0.5,
                fontSize: { xs: '1.65rem', md: '2.15rem' },
                lineHeight: 1.2,
              }}
            >
              {product.name_fr}
            </Typography>
            {product.name_ar && (
              <Typography variant="body1" sx={{ color: COLORS.textSecondary, mb: 1.5, fontWeight: 500 }}>
                {product.name_ar}
              </Typography>
            )}

            {/* Price & Unit */}
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, my: 2 }}>
              <Typography variant="h4" sx={{ fontWeight: 800, color: '#064E35', fontSize: '1.75rem' }}>
                {product.selling_price.toFixed(2)} DH
              </Typography>
              <Typography variant="body1" sx={{ color: COLORS.textSecondary, fontWeight: 600 }}>
                / {product.unit}
              </Typography>
            </Box>

            {/* Availability */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2, flexWrap: 'wrap' }}>
              <Chip
                label={
                  isOutOfStock
                    ? 'Rupture de stock'
                    : isLowStock
                    ? `Stock limité (${maxStock} ${product.unit})`
                    : 'En stock'
                }
                size="small"
                color={isOutOfStock ? 'error' : isLowStock ? 'warning' : 'success'}
                sx={{ fontWeight: 700 }}
              />
              {!isOutOfStock && (
                <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontWeight: 500 }}>
                  {maxStock} {product.unit} disponible{maxStock > 1 ? 's' : ''}
                </Typography>
              )}
            </Box>

            {product.description && (
              <Typography variant="body2" sx={{ color: '#475569', lineHeight: 1.65, mb: 2.5 }}>
                {product.description}
              </Typography>
            )}

            {/* Quantity Selector + Add to Cart */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mb: 2 }}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: '12px',
                  height: 46,
                  px: 0.75,
                  bgcolor: '#FAFDFB',
                }}
              >
                <IconButton
                  size="small"
                  disabled={isOutOfStock || qty <= 1}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Diminuer la quantité"
                >
                  <Minus size={16} />
                </IconButton>
                <Typography sx={{ px: 2, fontWeight: 700, minWidth: 36, textAlign: 'center' }}>
                  {qty}
                </Typography>
                <IconButton
                  size="small"
                  disabled={isOutOfStock || qty >= maxStock}
                  onClick={() => setQty((q) => Math.min(maxStock, q + 1))}
                  aria-label="Augmenter la quantité"
                >
                  <Plus size={16} />
                </IconButton>
              </Box>

              <Button
                variant="contained"
                size="large"
                disabled={isOutOfStock}
                startIcon={<ShoppingBasket size={18} />}
                onClick={handleAddToBag}
                sx={{
                  flex: { xs: '1 1 100%', sm: '1 1 auto' },
                  bgcolor: '#064E35',
                  color: '#FFFFFF',
                  borderRadius: '12px',
                  px: 3.5,
                  height: 46,
                  fontWeight: 700,
                  textTransform: 'none',
                  boxShadow: '0 6px 16px rgba(6, 78, 53, 0.2)',
                  '&:hover': { bgcolor: '#168A45' },
                }}
              >
                {isOutOfStock
                  ? 'Produit indisponible'
                  : `Ajouter au panier — ${(product.selling_price * qty).toFixed(2)} DH`}
              </Button>
            </Box>

            {/* Favorite & Share */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
              <Button
                variant="outlined"
                size="small"
                disabled={isPending(product.id)}
                startIcon={<Heart size={15} fill={fav ? '#DC2626' : 'none'} color={fav ? '#DC2626' : '#064E35'} />}
                onClick={() => toggleFavorite(product)}
                sx={{
                  borderRadius: '10px',
                  borderColor: fav ? '#FECACA' : COLORS.border,
                  color: fav ? '#DC2626' : '#064E35',
                  textTransform: 'none',
                  fontWeight: 600,
                }}
              >
                {fav ? 'Dans vos favoris' : 'Ajouter aux favoris'}
              </Button>

              <Button
                variant="outlined"
                size="small"
                startIcon={<Share2 size={15} />}
                onClick={handleShare}
                sx={{
                  borderRadius: '10px',
                  borderColor: COLORS.border,
                  color: COLORS.textSecondary,
                  textTransform: 'none',
                  fontWeight: 600,
                }}
              >
                Partager
              </Button>
            </Box>

            {/* Trust Highlights */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 2, bgcolor: '#F4F8F5', borderRadius: '12px', mb: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Truck size={16} color="#168A45" />
                <Typography variant="body2" sx={{ fontWeight: 500, color: '#172B24' }}>
                  Livraison rapide disponible (Paiement à la livraison)
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ShieldCheck size={16} color="#168A45" />
                <Typography variant="body2" sx={{ fontWeight: 500, color: '#172B24' }}>
                  Qualité sélectionnée DFL Fresh
                </Typography>
              </Box>
            </Box>

            {/* Details Tabs */}
            <Box sx={{ borderBottom: `1px solid ${COLORS.border}`, mb: 2 }}>
              <Tabs
                value={tab}
                onChange={(_, v) => setTab(v)}
                sx={{
                  '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, minWidth: 100, px: 0, mr: 3 },
                  '& .Mui-selected': { color: '#064E35 !important' },
                  '& .MuiTabs-indicator': { backgroundColor: '#168A45' },
                }}
              >
                <Tab label="Description détaillée" />
                <Tab label="Caractéristiques" />
              </Tabs>
            </Box>

            {tab === 0 ? (
              <Box>
                <Typography variant="body2" sx={{ color: '#374151', lineHeight: 1.75, mb: 1.5 }}>
                  {product.description || 'Produit frais sélectionné quotidiennement auprès de nos producteurs partenaires.'}
                </Typography>
                {product.description_ar && (
                  <Typography variant="body2" sx={{ color: COLORS.textSecondary, lineHeight: 1.75 }}>
                    {product.description_ar}
                  </Typography>
                )}
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="body2"><strong>Catégorie :</strong> {product.category_name || 'Fruits & Légumes'}</Typography>
                <Typography variant="body2"><strong>Unité de vente :</strong> {product.unit}</Typography>
                <Typography variant="body2"><strong>Disponibilité :</strong> {isOutOfStock ? 'Rupture' : `${maxStock} ${product.unit}`}</Typography>
                <Typography variant="body2"><strong>Conservation :</strong> À conserver dans un endroit frais et sec ou au réfrigérateur.</Typography>
              </Box>
            )}
          </Grid>
        </Grid>

        {/* Similar Products */}
        {relatedProducts.length > 0 && (
          <RevealOnScroll>
            <Divider sx={{ my: 5 }} />
            <ProductCarousel
              title="Vous pourriez aussi aimer"
              products={relatedProducts}
              isLoading={relatedLoading}
              seeAllPath={`/produits?category=${product.category_slug || ''}`}
            />
          </RevealOnScroll>
        )}

        {/* Recently Viewed Products */}
        {recentlyViewed.length > 0 && (
          <RevealOnScroll delayMs={60}>
            <Divider sx={{ my: 5 }} />
            <ProductCarousel
              title="Récemment consultés"
              products={recentlyViewed}
              seeAllPath="/produits"
            />
          </RevealOnScroll>
        )}
      </Container>

      {/* Image Lightbox Modal */}
      <Dialog open={lightboxOpen} onClose={() => setLightboxOpen(false)} maxWidth="md" fullWidth>
        <Box sx={{ position: 'relative', bgcolor: '#000', display: 'flex', justifyContent: 'center', p: 2 }}>
          <IconButton
            onClick={() => setLightboxOpen(false)}
            aria-label="Fermer"
            sx={{ position: 'absolute', top: 10, right: 10, color: '#fff', bgcolor: 'rgba(0,0,0,0.5)' }}
          >
            <X size={20} />
          </IconButton>
          {activeImage && (
            <Box
              component="img"
              src={activeImage}
              alt={product.name_fr}
              sx={{ maxHeight: '80vh', maxWidth: '100%', objectFit: 'contain' }}
            />
          )}
        </Box>
      </Dialog>
    </Box>
  )
}

export default ProductDetailPage
