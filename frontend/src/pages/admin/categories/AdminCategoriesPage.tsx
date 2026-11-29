import React, { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fade,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Pagination,
  Select,
  Skeleton,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FolderTree,
  ImagePlus,
  Leaf,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'
import { API_URL, categoriesApi } from '../../../services/api'
import { Category } from '../../../types'
import { useLiveSync } from '../../../ws'

const PALETTE = {
  primary: '#087443',
  secondary: '#16B85C',
  darkGreen: '#064E3B',
  background: '#F3F8F5',
  border: '#E0EBE4',
  textPrimary: '#172B21',
  textSecondary: '#78857D',
}

type StatusFilter = 'all' | 'active' | 'inactive'
type SortOption = 'name_asc' | 'name_desc' | 'products_desc' | 'products_asc' | 'date_desc' | 'date_asc'

const ITEMS_PER_PAGE = 8

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const useAnimatedCount = (target: number, duration = 450) => {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    let rafId = 0
    const start = performance.now()
    const from = display

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(from + (target - from) * eased))
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration])

  return display
}

interface StatCardProps {
  title: string
  value: number
  accent: string
  icon: React.ReactNode
  loading?: boolean
}

const CategoryStatCard: React.FC<StatCardProps> = ({ title, value, accent, icon, loading }) => {
  const animatedValue = useAnimatedCount(value)

  return (
    <Card
      sx={{
        height: '100%',
        borderRadius: '18px',
        bgcolor: 'background.paper',
        border: `1px solid ${PALETTE.border}`,
        boxShadow: '0 4px 18px rgba(6, 78, 59, 0.05)',
        transition: 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease, border-color 0.25s ease',
        '&:hover': {
          transform: 'translateY(-4px)',
          boxShadow: '0 14px 30px rgba(6, 78, 59, 0.10)',
          borderColor: `${accent}55`,
        },
      }}
    >
      <CardContent sx={{ p: 2.5 }}>
        {loading ? (
          <Box>
            <Skeleton variant="text" width="55%" height={18} />
            <Skeleton variant="text" width="40%" height={40} sx={{ mt: 0.75 }} />
          </Box>
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="caption"
                sx={{
                  color: 'text.secondary',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  fontSize: '0.7rem',
                  display: 'block',
                }}
              >
                {title}
              </Typography>
              <Typography
                variant="h4"
                sx={{
                  fontWeight: 800,
                  color: 'text.primary',
                  mt: 0.65,
                  fontSize: 'clamp(1.5rem, 2.2vw, 1.9rem)',
                  letterSpacing: '-0.02em',
                }}
              >
                {animatedValue.toLocaleString('fr-FR')}
              </Typography>
            </Box>
            <Box
              sx={{
                width: 50,
                height: 50,
                borderRadius: '50%',
                bgcolor: `${accent}16`,
                border: `1px solid ${accent}28`,
                color: accent,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {icon}
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  )
}

interface CategoryFormState {
  name: string
  name_ar: string
  slug: string
  description: string
  image_url: string
  is_active: boolean
  order: number
}

const DEFAULT_FORM: CategoryFormState = {
  name: '',
  name_ar: '',
  slug: '',
  description: '',
  image_url: '',
  is_active: true,
  order: 0,
}

const AdminCategoriesPage: React.FC = () => {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sortBy, setSortBy] = useState<SortOption>('name_asc')
  const [page, setPage] = useState(1)

  const [modal, setModal] = useState<{ open: boolean; category?: Category }>({ open: false })
  const [form, setForm] = useState<CategoryFormState>({ ...DEFAULT_FORM })
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null)

  const {
    data: rawCategories,
    isLoading,
    isError,
    refetch,
  } = useQuery<Category[]>({
    queryKey: ['admin-categories'],
    queryFn: () => categoriesApi.listAll().then((r) => r.data),
  })

  useLiveSync(['products'], () => {
    queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
    queryClient.invalidateQueries({ queryKey: ['all-categories'] })
    refetch()
  })

  const categories = useMemo(() => (Array.isArray(rawCategories) ? rawCategories : []), [rawCategories])

  const stats = useMemo(() => {
    const total = categories.length
    const active = categories.filter((c) => c.is_active !== false).length
    const inactive = total - active
    const products = categories.reduce((sum, c) => sum + (c.product_count || 0), 0)
    return { total, active, inactive, products }
  }, [categories])

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = categories.filter((c) => {
      if (statusFilter === 'active' && c.is_active === false) return false
      if (statusFilter === 'inactive' && c.is_active !== false) return false
      if (!q) return true
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.name_ar || '').toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q)
      )
    })

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return (a.name || '').localeCompare(b.name || '', 'fr')
        case 'name_desc':
          return (b.name || '').localeCompare(a.name || '', 'fr')
        case 'products_desc':
          return (b.product_count || 0) - (a.product_count || 0)
        case 'products_asc':
          return (a.product_count || 0) - (b.product_count || 0)
        case 'date_desc':
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
        case 'date_asc':
          return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
        default:
          return 0
      }
    })
  }, [categories, search, statusFilter, sortBy])

  const totalPages = Math.max(1, Math.ceil(filteredCategories.length / ITEMS_PER_PAGE))
  const paginatedCategories = useMemo(() => {
    const safePage = Math.min(page, totalPages)
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return filteredCategories.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredCategories, page, totalPages])

  useEffect(() => {
    setPage(1)
  }, [search, statusFilter, sortBy])

  const saveMutation = useMutation({
    mutationFn: async () => {
      let finalImageUrl = form.image_url
      if (imageFile) {
        const fd = new FormData()
        fd.append('image', imageFile)
        const uploadRes = await categoriesApi.uploadImage(fd)
        finalImageUrl = uploadRes.data?.image_url || finalImageUrl
      }

      const payload = {
        name: form.name.trim(),
        name_ar: form.name_ar.trim(),
        slug: form.slug.trim() || slugify(form.name),
        description: form.description.trim(),
        image_url: finalImageUrl,
        is_active: form.is_active,
        order: form.order,
      }

      if (modal.category) {
        return categoriesApi.update(modal.category.id, payload)
      }
      return categoriesApi.create(payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
      queryClient.invalidateQueries({ queryKey: ['all-categories'] })
      queryClient.invalidateQueries({ queryKey: ['public-categories'] })
      setModal({ open: false })
      enqueueSnackbar(
        modal.category ? 'Catégorie mise à jour avec succès' : 'Catégorie créée avec succès',
        { variant: 'success' }
      )
    },
    onError: (err: any) => {
      enqueueSnackbar(err?.response?.data?.detail || 'Erreur lors de l’enregistrement', { variant: 'error' })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => categoriesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
      queryClient.invalidateQueries({ queryKey: ['all-categories'] })
      queryClient.invalidateQueries({ queryKey: ['public-categories'] })
      setDeleteTarget(null)
      enqueueSnackbar('Catégorie supprimée', { variant: 'success' })
    },
    onError: (err: any) => {
      enqueueSnackbar(err?.response?.data?.detail || 'Erreur lors de la suppression', { variant: 'error' })
    },
  })

  const openCreateModal = () => {
    setForm({ ...DEFAULT_FORM, order: categories.length + 1 })
    setImageFile(null)
    setImagePreview(null)
    setModal({ open: true })
  }

  const openEditModal = (cat: Category) => {
    setForm({
      name: cat.name || '',
      name_ar: cat.name_ar || '',
      slug: cat.slug || '',
      description: cat.description || '',
      image_url: cat.image_url || '',
      is_active: cat.is_active !== false,
      order: cat.order ?? 0,
    })
    setImageFile(null)
    setImagePreview(cat.image_url ? `${API_URL}${cat.image_url}` : null)
    setModal({ open: true, category: cat })
  }

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const clearImage = () => {
    setImageFile(null)
    setImagePreview(null)
    setForm((p) => ({ ...p, image_url: '' }))
  }

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'all' || sortBy !== 'name_asc'

  const resetFilters = () => {
    setSearch('')
    setStatusFilter('all')
    setSortBy('name_asc')
  }

  return (
    <Box className="dfl-fade-in">
      {/* 1. Page Header */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, color: 'text.primary', letterSpacing: '-0.02em' }}>
            Gestion des Catégories
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.35 }}>
            {isLoading
              ? 'Chargement des catégories...'
              : `${stats.total} catégorie${stats.total > 1 ? 's' : ''} au total · Organisez votre catalogue DFL Fresh`}
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<Plus size={18} />}
          onClick={openCreateModal}
          sx={{
            px: 2.5,
            py: 1.15,
            borderRadius: '12px',
            fontWeight: 700,
            background: `linear-gradient(135deg, ${PALETTE.primary} 0%, ${PALETTE.secondary} 100%)`,
            boxShadow: '0 8px 20px rgba(22, 184, 92, 0.28)',
            transition: 'transform 0.2s ease, box-shadow 0.2s ease',
            '&:hover': {
              background: `linear-gradient(135deg, ${PALETTE.darkGreen} 0%, ${PALETTE.primary} 100%)`,
              boxShadow: '0 12px 26px rgba(8, 116, 67, 0.36)',
              transform: 'translateY(-1px)',
            },
          }}
        >
          Ajouter une catégorie
        </Button>
      </Box>

      {/* 2. Statistics Cards */}
      <Grid container spacing={2.25} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} lg={3}>
          <CategoryStatCard
            title="Total catégories"
            value={stats.total}
            accent={PALETTE.primary}
            icon={<FolderTree size={22} />}
            loading={isLoading}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <CategoryStatCard
            title="Catégories actives"
            value={stats.active}
            accent="#0284C7"
            icon={<CheckCircle2 size={22} />}
            loading={isLoading}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <CategoryStatCard
            title="Catégories inactives"
            value={stats.inactive}
            accent="#D97706"
            icon={<EyeOff size={22} />}
            loading={isLoading}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <CategoryStatCard
            title="Produits associés"
            value={stats.products}
            accent="#7C3AED"
            icon={<Package size={22} />}
            loading={isLoading}
          />
        </Grid>
      </Grid>

      {/* 3. Search & Filters */}
      <Card
        sx={{
          mb: 3,
          borderRadius: '18px',
          border: `1px solid ${PALETTE.border}`,
          boxShadow: '0 4px 16px rgba(6, 78, 59, 0.04)',
        }}
      >
        <CardContent sx={{ p: { xs: 2, sm: 2.25 }, '&:last-child': { pb: { xs: 2, sm: 2.25 } } }}>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 1.75,
              alignItems: 'center',
            }}
          >
            <TextField
              size="small"
              placeholder="Rechercher par nom (FR / AR) ou description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ flex: '1 1 260px', minWidth: { xs: '100%', sm: 240 } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={17} color={PALETTE.textSecondary} />
                  </InputAdornment>
                ),
                sx: { borderRadius: '11px' },
              }}
            />

            <FormControl size="small" sx={{ minWidth: { xs: '48%', sm: 165 } }}>
              <InputLabel>Statut</InputLabel>
              <Select
                label="Statut"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                sx={{ borderRadius: '11px' }}
              >
                <MenuItem value="all">Tous les statuts</MenuItem>
                <MenuItem value="active">Actives</MenuItem>
                <MenuItem value="inactive">Inactives</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: { xs: '48%', sm: 205 } }}>
              <InputLabel>Trier par</InputLabel>
              <Select
                label="Trier par"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                sx={{ borderRadius: '11px' }}
              >
                <MenuItem value="name_asc">Nom (A → Z)</MenuItem>
                <MenuItem value="name_desc">Nom (Z → A)</MenuItem>
                <MenuItem value="products_desc">Produits (décroissant)</MenuItem>
                <MenuItem value="products_asc">Produits (croissant)</MenuItem>
                <MenuItem value="date_desc">Date de création (récent)</MenuItem>
                <MenuItem value="date_asc">Date de création (ancien)</MenuItem>
              </Select>
            </FormControl>

            {hasActiveFilters && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<RotateCcw size={15} />}
                onClick={resetFilters}
                sx={{
                  borderRadius: '10px',
                  borderColor: PALETTE.border,
                  color: 'text.secondary',
                  px: 1.75,
                  py: 0.9,
                  '&:hover': {
                    borderColor: PALETTE.primary,
                    color: PALETTE.primary,
                    bgcolor: '#ECFDF5',
                  },
                }}
              >
                Réinitialiser
              </Button>
            )}
          </Box>
        </CardContent>
      </Card>

      {isError && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: '14px' }}>
          Impossible de charger les catégories depuis le serveur.
        </Alert>
      )}

      {/* 4. Categories Grid */}
      {isLoading ? (
        <Grid container spacing={2.5}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <Grid item xs={12} sm={6} md={4} lg={3} key={n}>
              <Card sx={{ borderRadius: '18px', overflow: 'hidden' }}>
                <Skeleton variant="rectangular" height={156} />
                <CardContent sx={{ p: 2.25 }}>
                  <Skeleton variant="text" width="70%" height={24} />
                  <Skeleton variant="text" width="45%" height={18} />
                  <Skeleton variant="text" width="100%" height={16} sx={{ mt: 1 }} />
                  <Skeleton variant="text" width="80%" height={16} />
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      ) : paginatedCategories.length === 0 ? (
        <Card
          sx={{
            borderRadius: '20px',
            border: `1px dashed ${PALETTE.border}`,
            py: 7,
            px: 3,
            textAlign: 'center',
          }}
        >
          <Box
            sx={{
              width: 68,
              height: 68,
              borderRadius: '50%',
              bgcolor: '#ECFDF5',
              color: PALETTE.primary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              mx: 'auto',
              mb: 2,
            }}
          >
            <FolderTree size={30} />
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary', mb: 0.5 }}>
            {categories.length === 0 ? 'Aucune catégorie créée' : 'Aucune catégorie trouvée'}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: 420, mx: 'auto', mb: 2.5 }}>
            {categories.length === 0
              ? 'Commencez par créer votre première catégorie de fruits et légumes pour structurer votre boutique.'
              : 'Aucune catégorie ne correspond à vos critères de recherche ou de filtre.'}
          </Typography>
          {categories.length === 0 ? (
            <Button
              variant="contained"
              startIcon={<Plus size={17} />}
              onClick={openCreateModal}
              sx={{ bgcolor: PALETTE.primary, '&:hover': { bgcolor: PALETTE.darkGreen }, borderRadius: '12px' }}
            >
              Ajouter une catégorie
            </Button>
          ) : (
            <Button variant="outlined" onClick={resetFilters} sx={{ borderRadius: '10px' }}>
              Réinitialiser les filtres
            </Button>
          )}
        </Card>
      ) : (
        <>
          <Grid container spacing={2.5}>
            {paginatedCategories.map((cat) => {
              const isActive = cat.is_active !== false
              const count = cat.product_count ?? 0

              return (
                <Grid item xs={12} sm={6} md={4} lg={3} key={cat.id}>
                  <Card
                    sx={{
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      borderRadius: '18px',
                      border: `1px solid ${PALETTE.border}`,
                      boxShadow: '0 4px 16px rgba(6, 78, 59, 0.05)',
                      overflow: 'hidden',
                      transition: 'all 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
                      '&:hover': {
                        transform: 'translateY(-5px)',
                        borderColor: PALETTE.secondary,
                        boxShadow: '0 16px 34px rgba(8, 116, 67, 0.14), 0 0 0 1px rgba(22, 184, 92, 0.25)',
                        '& .dfl-cat-img': {
                          transform: 'scale(1.07)',
                        },
                      },
                    }}
                  >
                    {/* Image Header */}
                    <Box
                      sx={{
                        position: 'relative',
                        height: 156,
                        bgcolor: '#ECFDF5',
                        overflow: 'hidden',
                      }}
                    >
                      {cat.image_url ? (
                        <Box
                          component="img"
                          className="dfl-cat-img"
                          src={`${API_URL}${cat.image_url}`}
                          alt={cat.name}
                          sx={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                        />
                      ) : (
                        <Box
                          className="dfl-cat-img"
                          sx={{
                            width: '100%',
                            height: '100%',
                            background: 'linear-gradient(135deg, #064E3B 0%, #087443 58%, #16B85C 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'rgba(255,255,255,0.85)',
                            transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                        >
                          <Leaf size={42} />
                        </Box>
                      )}

                      {/* Status & Visibility Badges */}
                      <Box
                        sx={{
                          position: 'absolute',
                          top: 12,
                          left: 12,
                          right: 12,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 1,
                        }}
                      >
                        <Chip
                          label={isActive ? 'Active' : 'Inactive'}
                          size="small"
                          sx={{
                            height: 24,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            bgcolor: isActive ? 'rgba(22, 184, 92, 0.92)' : 'rgba(217, 119, 6, 0.92)',
                            color: '#FFFFFF',
                            backdropFilter: 'blur(6px)',
                          }}
                        />

                        <Tooltip title={isActive ? 'Visible sur la boutique' : 'Masquée sur la boutique'}>
                          <Box
                            sx={{
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              bgcolor: 'rgba(255, 255, 255, 0.92)',
                              color: isActive ? PALETTE.primary : PALETTE.textSecondary,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                            }}
                          >
                            {isActive ? <Eye size={14} /> : <EyeOff size={14} />}
                          </Box>
                        </Tooltip>
                      </Box>
                    </Box>

                    {/* Body */}
                    <CardContent sx={{ p: 2.25, flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                      <Box sx={{ mb: 1 }}>
                        <Typography
                          variant="subtitle1"
                          sx={{ fontWeight: 700, color: 'text.primary', lineHeight: 1.25 }}
                          noWrap
                        >
                          {cat.name}
                        </Typography>
                        {cat.name_ar && (
                          <Typography
                            variant="caption"
                            dir="rtl"
                            sx={{ color: PALETTE.primary, fontWeight: 600, display: 'block', mt: 0.2 }}
                            noWrap
                          >
                            {cat.name_ar}
                          </Typography>
                        )}
                      </Box>

                      <Typography
                        variant="body2"
                        sx={{
                          color: 'text.secondary',
                          fontSize: '0.82rem',
                          lineHeight: 1.45,
                          mb: 2,
                          minHeight: '2.9em',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {cat.description || 'Aucune description renseignée pour cette catégorie.'}
                      </Typography>

                      <Box
                        sx={{
                          mt: 'auto',
                          pt: 1.5,
                          borderTop: `1px solid ${PALETTE.border}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 1,
                        }}
                      >
                        <Box
                          sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.65,
                            px: 1.1,
                            py: 0.4,
                            borderRadius: '999px',
                            bgcolor: '#ECFDF5',
                            color: PALETTE.primary,
                          }}
                        >
                          <Package size={13} />
                          <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.73rem' }}>
                            {count} produit{count > 1 ? 's' : ''}
                          </Typography>
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Tooltip title="Modifier">
                            <IconButton
                              size="small"
                              onClick={() => openEditModal(cat)}
                              sx={{
                                color: PALETTE.primary,
                                bgcolor: '#ECFDF5',
                                transition: 'transform 0.18s ease, background-color 0.18s ease',
                                '&:hover': {
                                  bgcolor: PALETTE.primary,
                                  color: '#FFFFFF',
                                  transform: 'scale(1.08)',
                                },
                              }}
                            >
                              <Pencil size={15} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Supprimer">
                            <IconButton
                              size="small"
                              onClick={() => setDeleteTarget(cat)}
                              sx={{
                                color: '#DC2626',
                                bgcolor: '#FEF2F2',
                                transition: 'transform 0.18s ease, background-color 0.18s ease',
                                '&:hover': {
                                  bgcolor: '#DC2626',
                                  color: '#FFFFFF',
                                  transform: 'scale(1.08)',
                                },
                              }}
                            >
                              <Trash2 size={15} />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              )
            })}
          </Grid>

          {totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3.5 }}>
              <Pagination
                count={totalPages}
                page={page}
                onChange={(_, val) => setPage(val)}
                color="primary"
                shape="rounded"
              />
            </Box>
          )}
        </>
      )}

      {/* 5. Add / Edit Category Modal */}
      <Dialog
        open={modal.open}
        onClose={() => setModal({ open: false })}
        TransitionComponent={Fade}
        transitionDuration={220}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: { borderRadius: '20px' },
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, pb: 1 }}>
          {modal.category ? 'Modifier la catégorie' : 'Ajouter une catégorie'}
        </DialogTitle>
        <DialogContent sx={{ pt: 1.5 }}>
          <Grid container spacing={2}>
            {/* Image Upload & Preview */}
            <Grid item xs={12}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 2,
                  p: 1.75,
                  borderRadius: '14px',
                  bgcolor: 'background.default',
                  border: `1px dashed ${PALETTE.border}`,
                }}
              >
                <Box
                  sx={{
                    width: 84,
                    height: 84,
                    borderRadius: '12px',
                    bgcolor: '#ECFDF5',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    position: 'relative',
                  }}
                >
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Aperçu"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <ImagePlus size={26} color={PALETTE.primary} />
                  )}
                </Box>

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.75 }}>
                    Image de la catégorie
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    <Button
                      variant="outlined"
                      component="label"
                      size="small"
                      startIcon={<ImagePlus size={15} />}
                      sx={{
                        borderRadius: '9px',
                        borderColor: PALETTE.primary,
                        color: PALETTE.primary,
                      }}
                    >
                      Choisir une image
                      <input type="file" hidden accept="image/*" onChange={handleImagePick} />
                    </Button>
                    {imagePreview && (
                      <Button
                        size="small"
                        color="error"
                        startIcon={<X size={14} />}
                        onClick={clearImage}
                        sx={{ borderRadius: '9px' }}
                      >
                        Retirer
                      </Button>
                    )}
                  </Box>
                </Box>
              </Box>
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                required
                label="Nom (Français)"
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value
                  setForm((p) => ({
                    ...p,
                    name,
                    slug: modal.category ? p.slug : slugify(name),
                  }))
                }}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Nom (Arabe)"
                inputProps={{ dir: 'rtl' }}
                value={form.name_ar}
                onChange={(e) => setForm((p) => ({ ...p, name_ar: e.target.value }))}
              />
            </Grid>

            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                multiline
                rows={3}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              />
            </Grid>

            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={form.is_active}
                    onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                    color="success"
                  />
                }
                label={form.is_active ? 'Catégorie active (visible)' : 'Catégorie inactive (masquée)'}
              />
            </Grid>
          </Grid>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setModal({ open: false })} color="inherit" sx={{ borderRadius: '10px' }}>
            Annuler
          </Button>
          <Button
            variant="contained"
            disabled={!form.name.trim() || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
            sx={{
              borderRadius: '10px',
              px: 2.5,
              bgcolor: PALETTE.primary,
              '&:hover': { bgcolor: PALETTE.darkGreen },
            }}
          >
            {saveMutation.isPending
              ? 'Enregistrement...'
              : modal.category
                ? 'Mettre à jour'
                : 'Enregistrer'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: '18px' } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Supprimer la catégorie</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Voulez-vous vraiment supprimer la catégorie{' '}
            <Box component="span" sx={{ fontWeight: 700, color: 'text.primary' }}>
              {deleteTarget?.name}
            </Box>{' '}
            ? Cette action est irréversible.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.25 }}>
          <Button onClick={() => setDeleteTarget(null)} color="inherit" sx={{ borderRadius: '10px' }}>
            Annuler
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={deleteMutation.isPending}
            onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            sx={{ borderRadius: '10px' }}
          >
            Supprimer
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default AdminCategoriesPage

