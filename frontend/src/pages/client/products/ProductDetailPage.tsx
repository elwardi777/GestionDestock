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
  ChevronLeft,
  ChevronRight,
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

  const maxStock = Math.max(0, Number(product.quantity || 0))
  const isOutOfStock = !product.is_active || maxStock <= 0 || product.stock_status === 'rupture'
  const isLowStock = !isOutOfStock && product.stock_status === 'faible'
  const relatedProducts = (relatedData?.products || []).filter((p: Product) => p.id !== product.id)
  const fav = isFavorite(product.id)
  const stockLabel = isOutOfStock ? 'Rupture' : isLowStock ? 'Stock faible' : 'En stock'
  const stockBg = isOutOfStock ? '#FDECEC' : isLowStock ? '#FFF4E5' : '#E8F5ED'
  const stockColor = isOutOfStock ? '#C62828' : isLowStock ? '#B45309' : '#176B45'
  const isWeightBased = product.unit === 'kg'
  const stepSize = isWeightBased ? 0.5 : 1

  const moveGallery = (step: number) => {
    if (galleryImages.length <= 1) return
    setSelectedIdx((prev) => (prev + step + galleryImages.length) % galleryImages.length)
  }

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
    <Box sx={{ bgcolor: '#FFFFFF', pb: { xs: 4, md: 6 }, overflowX: 'hidden' }} className="dfl-fade-in">
      <Box
        sx={{
          display: { xs: 'flex', md: 'none' },
          position: 'sticky',
          top: 0,
          zIndex: 30,
          bgcolor: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid #E5E7EB',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 1,
          py: 0.5,
        }}
      >
        <IconButton aria-label="Retour" onClick={() => navigate('/produits')} sx={{ color: '#1F2937' }}>
          <ArrowLeft size={18} />
        </IconButton>
        <Typography
          sx={{
            fontSize: '0.9rem',
            fontWeight: 700,
            color: '#1F2937',
            maxWidth: '55vw',
            textOverflow: 'ellipsis',
            overflow: 'hidden',
            whiteSpace: 'nowrap',
          }}
        >
          {product.name_fr}
        </Typography>
        <IconButton aria-label="Partager" onClick={handleShare} sx={{ color: '#176B45' }}>
          <Share2 size={18} />
        </IconButton>
      </Box>

      <Container maxWidth="xl" sx={{ pt: { xs: 1.5, md: 3 }, px: { xs: 1.5, sm: 2.5, md: 3 } }}>
        <Breadcrumbs sx={{ mb: { xs: 1.5, md: 3 }, fontSize: '0.84rem', color: '#6B7280' }}>
          <Link to="/" style={{ color: '#176B45', fontWeight: 500, textDecoration: 'none' }}>
            Accueil
          </Link>
          <Link to="/produits" style={{ color: '#176B45', fontWeight: 500, textDecoration: 'none' }}>
            Catalogue
          </Link>
          {product.category_name && (
            <Link
              to={`/produits?category=${product.category_slug || product.category_id}`}
              style={{ color: '#176B45', fontWeight: 500, textDecoration: 'none' }}
            >
              {product.category_name}
            </Link>
          )}
          <Typography sx={{ fontSize: '0.84rem', fontWeight: 600, color: '#1F2937' }}>{product.name_fr}</Typography>
        </Breadcrumbs>

        <Grid container spacing={{ xs: 2.5, md: 4, lg: 5 }} alignItems="flex-start">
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
                bgcolor: '#FFFFFF',
                borderRadius: '18px',
                border: '1px solid #E5E7EB',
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
                      objectFit: 'contain',
                      transition: 'transform 220ms ease, opacity 220ms ease',
                      transformOrigin: zoomOrigin ? `${zoomOrigin.x}% ${zoomOrigin.y}%` : 'center center',
                      transform: zoomOrigin ? 'scale(1.55)' : 'scale(1)',
                      animation: 'dflImgFade 220ms ease',
                      '@keyframes dflImgFade': {
                        from: { opacity: 0.4 },
                        to: { opacity: 1 },
                      },
                    }}
                  />

                  {galleryImages.length > 1 && (
                    <>
                      <IconButton
                        size="small"
                        aria-label="Image précédente"
                        onClick={(event) => {
                          event.stopPropagation()
                          moveGallery(-1)
                        }}
                        sx={{
                          position: 'absolute',
                          left: 10,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          bgcolor: 'rgba(255,255,255,0.94)',
                          border: '1px solid #E5E7EB',
                          color: '#176B45',
                          '&:hover': { bgcolor: '#FFFFFF' },
                        }}
                      >
                        <ChevronLeft size={18} />
                      </IconButton>
                      <IconButton
                        size="small"
                        aria-label="Image suivante"
                        onClick={(event) => {
                          event.stopPropagation()
                          moveGallery(1)
                        }}
                        sx={{
                          position: 'absolute',
                          right: 10,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          bgcolor: 'rgba(255,255,255,0.94)',
                          border: '1px solid #E5E7EB',
                          color: '#176B45',
                          '&:hover': { bgcolor: '#FFFFFF' },
                        }}
                      >
                        <ChevronRight size={18} />
                      </IconButton>
                    </>
                  )}

                  <IconButton
                    size="small"
                    aria-label="Agrandir l'image"
                    sx={{
                      position: 'absolute',
                      bottom: 12,
                      right: 12,
                      bgcolor: 'rgba(255,255,255,0.94)',
                      color: '#176B45',
                      border: '1px solid #E5E7EB',
                    }}
                  >
                    <ZoomIn size={18} />
                  </IconButton>
                </>
              ) : (
                <Leaf size={56} color="#176B45" />
              )}
            </Box>

            {galleryImages.length > 1 && (
              <Box
                sx={{
                  display: 'flex',
                  gap: 1,
                  mt: 1.5,
                  overflowX: 'auto',
                  pb: 0.25,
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
                        width: { xs: 62, sm: 72 },
                        height: { xs: 62, sm: 72 },
                        flexShrink: 0,
                        borderRadius: '12px',
                        overflow: 'hidden',
                        cursor: 'pointer',
                        bgcolor: '#FFFFFF',
                        border: active ? '2px solid #176B45' : '1px solid #E5E7EB',
                        opacity: active ? 1 : 0.7,
                        transition: 'all 160ms ease',
                        '&:hover': { opacity: 1, borderColor: '#176B45' },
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

          <Grid item xs={12} md={6} className="dfl-stagger-1">
            <Box sx={{ maxWidth: 700, ml: { md: 0 }, mr: 'auto' }}>
              {product.category_name && (
                <Chip
                  label={product.category_name}
                  size="small"
                  onClick={() => navigate(`/produits?category=${product.category_slug || product.category_id}`)}
                  sx={{
                    mb: 1.25,
                    bgcolor: '#E8F5ED',
                    color: '#176B45',
                    fontWeight: 700,
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    borderRadius: '8px',
                  }}
                />
              )}

              <Typography
                sx={{
                  fontWeight: 800,
                  color: '#1F2937',
                  mb: 0.5,
                  fontSize: { xs: '1.75rem', md: '2.25rem' },
                  lineHeight: 1.16,
                  letterSpacing: '-0.02em',
                }}
              >
                {product.name_fr}
              </Typography>

              {product.name_ar && (
                <Typography
                  sx={{
                    color: '#6B7280',
                    mb: 1.5,
                    fontWeight: 500,
                    fontSize: { xs: '1rem', md: '1.05rem' },
                  }}
                >
                  {product.name_ar}
                </Typography>
              )}

              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, my: 1.5, flexWrap: 'wrap' }}>
                <Typography sx={{ fontWeight: 800, color: '#176B45', fontSize: { xs: '2rem', md: '2.2rem' }, lineHeight: 1 }}>
                  {product.selling_price.toFixed(2)} DH
                </Typography>
                <Typography sx={{ color: '#6B7280', fontWeight: 600, fontSize: '1rem' }}>/ {product.unit}</Typography>
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 2, flexWrap: 'wrap' }}>
                <Typography sx={{ color: '#6B7280', fontWeight: 500, fontSize: '0.95rem' }}>
                  Total pour {qty} {product.unit}:
                </Typography>
                <Typography sx={{ fontWeight: 700, color: '#176B45', fontSize: '1.3rem' }}>
                  {(product.selling_price * qty).toFixed(2)} DH
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2.25, flexWrap: 'wrap' }}>
                <Chip
                  label={stockLabel}
                  size="small"
                  sx={{
                    fontWeight: 700,
                    bgcolor: stockBg,
                    color: stockColor,
                    borderRadius: '8px',
                    fontSize: '0.76rem',
                    '& .MuiChip-label': { px: 1.2 },
                  }}
                />
                {!isOutOfStock && (
                  <Typography sx={{ color: '#6B7280', fontWeight: 600, fontSize: '0.84rem' }}>
                    {maxStock} {product.unit} disponible{maxStock > 1 ? 's' : ''}
                  </Typography>
                )}
              </Box>

              <Box
                sx={{
                  mb: 2,
                  py: 2,
                  borderTop: '1px solid #E5E7EB',
                  borderBottom: '1px solid #E5E7EB',
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'center', sm: 'stretch' },
                    justifyContent: { xs: 'center', sm: 'flex-start' },
                    gap: 1.25,
                    width: '100%',
                  }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      border: '1px solid #E5E7EB',
                      borderRadius: '12px',
                      height: 48,
                      px: 0.8,
                      bgcolor: '#FFFFFF',
                      mx: { xs: 'auto', sm: 0 },
                      minWidth: 146,
                    }}
                  >
                    <IconButton
                      size="small"
                      disabled={isOutOfStock || qty <= stepSize}
                      onClick={() => setQty((q) => Math.max(stepSize, parseFloat((q - stepSize).toFixed(2))))}
                      aria-label="Diminuer la quantité"
                      sx={{ color: '#1F2937' }}
                    >
                      <Minus size={16} />
                    </IconButton>
                    <Typography sx={{ px: 2, fontWeight: 800, minWidth: 40, textAlign: 'center', color: '#1F2937' }}>
                      {qty}
                    </Typography>
                    <IconButton
                      size="small"
                      disabled={isOutOfStock || qty >= maxStock}
                      onClick={() => setQty((q) => Math.min(maxStock, parseFloat((q + stepSize).toFixed(2))))}
                      aria-label="Augmenter la quantité"
                      sx={{ color: '#1F2937' }}
                    >
                      <Plus size={16} />
                    </IconButton>
                  </Box>

                  <Button
                    variant="contained"
                    disabled={isOutOfStock}
                    startIcon={<ShoppingBasket size={18} />}
                    onClick={handleAddToBag}
                    sx={{
                      width: { xs: 'min(100%, 560px)', sm: 'auto' },
                      minWidth: { sm: 290 },
                      height: 48,
                      mx: { xs: 'auto', sm: 0 },
                      px: 3.25,
                      bgcolor: '#176B45',
                      color: '#FFFFFF',
                      borderRadius: '12px',
                      fontWeight: 700,
                      textTransform: 'none',
                      whiteSpace: 'nowrap',
                      '&:hover': { bgcolor: '#064B35' },
                    }}
                  >
                    {isOutOfStock
                      ? 'Produit indisponible'
                      : `Ajouter au panier — ${(product.selling_price * qty).toFixed(2)} DH`}
                  </Button>
                </Box>

                <Box
                  sx={{
                    mt: 1.4,
                    width: { xs: 'min(100%, 560px)', sm: '100%' },
                    mx: 'auto',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 1,
                    flexWrap: 'wrap',
                  }}
                >
                  <Button
                    variant="outlined"
                    size="small"
                    disabled={isPending(product.id)}
                    startIcon={<Heart size={15} fill={fav ? '#DC2626' : 'none'} color={fav ? '#DC2626' : '#176B45'} />}
                    onClick={() => toggleFavorite(product)}
                    sx={{
                      flex: { xs: '1 1 48%', sm: '0 1 auto' },
                      maxWidth: { xs: 270, sm: 'none' },
                      minHeight: 40,
                      borderRadius: '10px',
                      borderColor: fav ? '#FECACA' : '#E5E7EB',
                      color: fav ? '#DC2626' : '#176B45',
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
                      flex: { xs: '1 1 48%', sm: '0 1 auto' },
                      maxWidth: { xs: 270, sm: 'none' },
                      minHeight: 40,
                      borderRadius: '10px',
                      borderColor: '#E5E7EB',
                      color: '#6B7280',
                      textTransform: 'none',
                      fontWeight: 600,
                    }}
                  >
                    Partager
                  </Button>
                </Box>
              </Box>

              <Box sx={{ borderBottom: '1px solid #E5E7EB', mb: 1.5 }}>
                <Tabs
                  value={tab}
                  onChange={(_, v) => setTab(v)}
                  variant="scrollable"
                  allowScrollButtonsMobile
                  sx={{
                    minHeight: 38,
                    '& .MuiTab-root': {
                      textTransform: 'none',
                      fontWeight: 600,
                      minHeight: 38,
                      minWidth: 120,
                      px: 0,
                      mr: 2.5,
                      color: '#6B7280',
                    },
                    '& .Mui-selected': { color: '#176B45 !important' },
                    '& .MuiTabs-indicator': { backgroundColor: '#176B45', height: 2 },
                  }}
                >
                  <Tab label="Description détaillée" />
                  <Tab label="Caractéristiques" />
                </Tabs>
              </Box>

              {tab === 0 ? (
                <Box>
                  <Typography sx={{ color: '#374151', lineHeight: 1.8, mb: product.description_ar ? 1.5 : 0 }}>
                    {product.description || 'Produit frais sélectionné quotidiennement auprès de nos producteurs partenaires.'}
                  </Typography>
                  {product.description_ar && (
                    <Typography sx={{ color: '#6B7280', lineHeight: 1.9, direction: 'rtl', textAlign: 'right' }}>
                      {product.description_ar}
                    </Typography>
                  )}
                </Box>
              ) : (
                <Box sx={{ display: 'grid', rowGap: 0.9 }}>
                  <Typography sx={{ color: '#1F2937', fontSize: '0.9rem' }}><strong>Catégorie :</strong> {product.category_name || 'Fruits & Légumes'}</Typography>
                  <Typography sx={{ color: '#1F2937', fontSize: '0.9rem' }}><strong>Unité de vente :</strong> {product.unit}</Typography>
                  <Typography sx={{ color: '#1F2937', fontSize: '0.9rem' }}><strong>Disponibilité :</strong> {isOutOfStock ? 'Rupture' : `${maxStock} ${product.unit}`}</Typography>
                  <Typography sx={{ color: '#1F2937', fontSize: '0.9rem' }}><strong>Conservation :</strong> À conserver dans un endroit frais et sec ou au réfrigérateur.</Typography>
                </Box>
              )}

              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                  p: 2,
                  bgcolor: '#F7FBF9',
                  borderRadius: '12px',
                  border: '1px solid #E5E7EB',
                  mt: 2.25,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Truck size={16} color="#176B45" />
                  <Typography sx={{ fontSize: '0.9rem', fontWeight: 500, color: '#1F2937' }}>
                    Livraison rapide disponible (Paiement à la livraison)
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ShieldCheck size={16} color="#176B45" />
                  <Typography sx={{ fontSize: '0.9rem', fontWeight: 500, color: '#1F2937' }}>
                    Qualité sélectionnée DFL Fresh
                  </Typography>
                </Box>
              </Box>
            </Box>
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
              continuousAutoplay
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
              continuousAutoplay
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
