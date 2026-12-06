import React, { startTransition, useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdminCategoriesPage from '../categories/AdminCategoriesPage'
import {
  Box, Typography, Grid, Button,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem,
  Select, FormControl, InputLabel, Switch, FormControlLabel, Alert, CircularProgress
} from '@mui/material'
import { Plus, Image, FolderTree, ChevronRight } from 'lucide-react'
import CategoriesManagerDialog from './CategoriesManagerDialog'
import ProductsFilterToolbar, { ProductsFilterState } from './ProductsFilterToolbar'
import ProductsTable from './ProductsTable'
import ProductImageGalleryManager, {
  GalleryItem,
  resolveProductImgSrc,
} from '../../../components/products/ProductImageGalleryManager'
import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'
import { productsApi, categoriesApi } from '../../../services/api'
import { COLORS } from '../../../theme/theme'
import { Product } from '../../../types'
import { useLiveSync } from '../../../ws'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

const UNITS = ['kg']

const FALLBACK_CATEGORIES = [
  { id: 'cat-legumes', name: 'Légumes', slug: 'legumes' },
  { id: 'cat-fruits', name: 'Fruits', slug: 'fruits' },
  { id: 'cat-fruits-exotiques', name: 'Fruits Exotiques', slug: 'fruits-exotiques' },
  { id: 'cat-herbes', name: 'Herbes', slug: 'herbes' },
  { id: 'cat-paniers-prets', name: 'Paniers Prêts', slug: 'paniers-prets' },
]

const DEFAULT_FORM = {
  name_fr: '', name_ar: '', description: '', category_id: '',
  purchase_price: '', selling_price: '', unit: 'kg', kg_per_unit: '',
  quantity: '0', stock_threshold: '5',
  is_active: true, is_visible: true,
}

const AdminProductsPageContent: React.FC = () => {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()
  const [dialog, setDialog] = useState<{ open: boolean; product?: Product }>({ open: false })
  const [form, setForm] = useState({ ...DEFAULT_FORM })
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([])
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [filters, setFilters] = useState<ProductsFilterState>({
    categoryId: '',
    stockStatus: '',
    visibility: '',
  })
  const [categoriesOpen, setCategoriesOpen] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const { data: rawCategories, isLoading: categoriesLoading, isError: categoriesError } = useQuery({
    queryKey: ['all-categories'],
    queryFn: async () => {
      try {
        const res = await categoriesApi.listAll()
        if (Array.isArray(res.data) && res.data.length > 0) {
          return res.data
        }
      } catch (err) {
        console.warn('Erreur lors du chargement des catégories /all, tentative avec /categories publiques...', err)
      }
      try {
        const publicRes = await categoriesApi.list()
        if (Array.isArray(publicRes.data) && publicRes.data.length > 0) {
          return publicRes.data
        }
      } catch (err) {
        console.error('Échec du chargement des catégories:', err)
      }
      return []
    },
  })

  // Normalize categories supporting id / _id and name / nom / name_fr with fallback
  const categories = React.useMemo(() => {
    if (Array.isArray(rawCategories) && rawCategories.length > 0) {
      return rawCategories.map((c: any) => ({
        id: String(c.id || c._id || c.slug || ''),
        name: String(c.name || c.nom || c.name_fr || c.slug || 'Catégorie sans nom'),
        slug: c.slug || '',
      })).filter(c => Boolean(c.id && c.name))
    }
    return FALLBACK_CATEGORIES
  }, [rawCategories])

  const {
    data: productsData,
    isLoading,
    isFetching,
    isError: productsError,
    refetch: refetchProducts,
  } = useQuery({
    queryKey: ['admin-products', debouncedSearch],
    queryFn: () => productsApi.list({ search: debouncedSearch || undefined, limit: 500 }).then(r => r.data),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    retry: 2,
  })

  const productsList: Product[] = React.useMemo(() => {
    if (Array.isArray(productsData?.products)) return productsData.products
    if (Array.isArray(productsData)) return productsData as Product[]
    return []
  }, [productsData])

  const totalProducts = typeof productsData?.total === 'number'
    ? productsData.total
    : productsList.length

  const filteredProducts = React.useMemo(() => {
    const list: Product[] = productsList
    return list.filter((product) => {
      if (filters.categoryId && String(product.category_id) !== filters.categoryId) {
        return false
      }
      if (filters.stockStatus && product.stock_status !== filters.stockStatus) {
        return false
      }
      if (filters.visibility === 'visible' && !product.is_visible) {
        return false
      }
      if (filters.visibility === 'hidden' && product.is_visible) {
        return false
      }
      return true
    })
  }, [productsList, filters])

  const handleResetFilters = useCallback(() => {
    setSearch('')
    setDebouncedSearch('')
    setFilters({ categoryId: '', stockStatus: '', visibility: '' })
  }, [])

  useLiveSync(['products', 'stock'], () => {
    queryClient.invalidateQueries({ queryKey: ['admin-products'] })
    queryClient.invalidateQueries({ queryKey: ['all-categories'] })
  })

  const createMutation = useMutation({
    mutationFn: (data: FormData) => productsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      setDialog({ open: false })
      enqueueSnackbar('Produit créé avec succès', { variant: 'success' })
    },
    onError: (err: any) => enqueueSnackbar(err.response?.data?.detail || 'Erreur', { variant: 'error' }),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: FormData }) => productsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      setDialog({ open: false })
      enqueueSnackbar('Produit mis à jour', { variant: 'success' })
    },
    onError: (err: any) => enqueueSnackbar(err.response?.data?.detail || 'Erreur', { variant: 'error' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => productsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      enqueueSnackbar('Produit supprimé', { variant: 'success' })
    },
    onError: (err: any) => enqueueSnackbar(err.response?.data?.detail || 'Erreur', { variant: 'error' }),
  })

  const openCreate = () => {
    setForm({ ...DEFAULT_FORM })
    setGalleryItems([])
    setDialog({ open: true })
  }

  const openEdit = (product: Product) => {
    setDialog({ open: true, product })

    startTransition(() => {
      setForm({
        name_fr: product.name_fr,
        name_ar: product.name_ar || '',
        description: product.description || '',
        category_id: product.category_id,
        purchase_price: String(product.purchase_price),
        selling_price: String(product.selling_price),
        unit: 'kg',
        kg_per_unit: product.kg_per_unit ? String(product.kg_per_unit) : '',
        quantity: String(product.quantity),
        stock_threshold: String(product.stock_threshold),
        is_active: product.is_active,
        is_visible: product.is_visible,
      })

      const existingGallery: GalleryItem[] =
        product.images && product.images.length > 0
          ? product.images.map((img, idx) => ({
              id: `existing_${idx}_${img.url}`,
              url: img.url,
              preview: resolveProductImgSrc(img.url),
              isPrimary: img.isPrimary,
              order: img.order ?? idx,
            }))
          : product.image_url
          ? [
              {
                id: `existing_0_${product.image_url}`,
                url: product.image_url,
                preview: resolveProductImgSrc(product.image_url),
                isPrimary: true,
                order: 0,
              },
            ]
          : []

      setGalleryItems(existingGallery)
    })
  }

  const handleSubmit = () => {
    const fd = new FormData()
    Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)))

    let uploadIdx = 0
    const meta = galleryItems.map((item, idx) => {
      if (item.file) {
        fd.append('images', item.file)
        const entry = { uploadIndex: uploadIdx, isPrimary: item.isPrimary, order: idx }
        uploadIdx += 1
        return entry
      }
      return { url: item.url, isPrimary: item.isPrimary, order: idx }
    })
    fd.append('gallery_meta', JSON.stringify(meta))

    if (dialog.product) {
      updateMutation.mutate({ id: dialog.product.id, data: fd })
    } else {
      createMutation.mutate(fd)
    }
  }

  const priceDiff = parseFloat(form.selling_price) - parseFloat(form.purchase_price)
  const priceWarning = !isNaN(priceDiff) && priceDiff < 0

  return (
    <Box>
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'stretch', md: 'center' }, mb: 3, gap: { xs: 2, md: 0 } }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, color: COLORS.textPrimary }}>
            Catalogue des Produits
          </Typography>
          <Typography variant="body2" sx={{ color: COLORS.textSecondary }}>
            {isLoading ? 'Chargement des produits...' : `${totalProducts} produits au total`}
          </Typography>
        </Box>
        <Box sx={{ display: { xs: 'flex', md: 'flex' }, flexDirection: { xs: 'column', md: 'row' }, gap: { xs: 1.5, md: 1.5 }, flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            onClick={() => setCategoriesOpen(true)}
            sx={{
              width: { xs: '100%', md: 'auto' },
              height: { xs: 46, md: 'auto' },
              borderColor: COLORS.primaryGreen,
              color: COLORS.primaryGreen,
              borderRadius: { xs: '14px', md: '10px' },
              px: { xs: 2, md: 2.25 },
              py: { xs: 0, md: 1 },
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.875rem',
              boxShadow: { xs: '0 2px 8px rgba(8, 122, 61, 0.2)', md: 'none' },
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              justifyContent: { xs: 'space-between', md: 'center' },
              gap: 1,
              transition: 'all 0.2s ease',
              '&:hover': {
                bgcolor: COLORS.lightGreen,
                boxShadow: { xs: '0 4px 12px rgba(8, 122, 61, 0.26)', md: 'none' },
              },
              '&:active': {
                transform: 'scale(0.985)',
              },
            }}
          >
            <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center' }}>
              <FolderTree size={17} color={COLORS.primaryGreen} />
            </Box>
            <Box component="span" sx={{ flex: { xs: 1, md: 'unset' }, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Gérer les catégories
            </Box>
            <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center' }}>
              <ChevronRight size={17} color={COLORS.primaryGreen} />
            </Box>
          </Button>
          <Button
            variant="contained"
            onClick={openCreate}
            sx={{
              width: { xs: '100%', md: 'auto' },
              height: { xs: 46, md: 'auto' },
              bgcolor: COLORS.primaryGreen,
              color: COLORS.white,
              borderRadius: { xs: '14px', md: '10px' },
              px: { xs: 2, md: 2.25 },
              py: { xs: 0, md: 1 },
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.875rem',
              boxShadow: { xs: '0 2px 8px rgba(8, 122, 61, 0.2)', md: 'none' },
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              justifyContent: { xs: 'space-between', md: 'center' },
              gap: 1,
              transition: 'all 0.2s ease',
              '&:hover': {
                bgcolor: COLORS.darkGreen,
                boxShadow: { xs: '0 4px 12px rgba(8, 122, 61, 0.26)', md: 'none' },
              },
              '&:active': {
                transform: 'scale(0.985)',
              },
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <Plus size={17} color={COLORS.white} />
            </Box>
            <Box component="span" sx={{ flex: { xs: 1, md: 'unset' }, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Ajouter un produit
            </Box>
          </Button>
        </Box>
      </Box>

      <ProductsFilterToolbar
        search={search}
        onSearchChange={setSearch}
        filters={filters}
        onFiltersChange={setFilters}
        onResetFilters={handleResetFilters}
        categories={categories}
        totalCount={productsList.length}
        filteredCount={filteredProducts.length}
      />

      {productsError && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => refetchProducts()}>
              Réessayer
            </Button>
          }
        >
          Impossible de charger les produits. Vérifiez la connexion API puis réessayez.
        </Alert>
      )}

      <ProductsTable
        products={filteredProducts}
        isLoading={isLoading}
        isFetching={isFetching}
        apiUrl={API_URL}
        onEdit={openEdit}
        onDelete={(product) => {
          if (window.confirm('Supprimer ce produit?')) deleteMutation.mutate(product.id)
        }}
      />

      {/* Product Dialog */}
      <Dialog open={dialog.open} onClose={() => setDialog({ open: false })} maxWidth="md" fullWidth>
        <DialogTitle>{dialog.product ? 'Modifier le produit' : 'Ajouter un produit'}</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Grid container spacing={2}>
            {/* Multi-image gallery manager */}
            <Grid item xs={12}>
              <ProductImageGalleryManager
                items={galleryItems}
                onChange={setGalleryItems}
                uploading={createMutation.isPending || updateMutation.isPending}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField fullWidth required label="Nom (Français)" value={form.name_fr}
                onChange={(e) => setForm(p => ({ ...p, name_fr: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Nom (Arabe)" value={form.name_ar}
                onChange={(e) => setForm(p => ({ ...p, name_ar: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth label="Description" multiline rows={2} value={form.description}
                onChange={(e) => setForm(p => ({ ...p, description: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth required>
                <InputLabel id="category-select-label">Catégorie</InputLabel>
                <Select
                  labelId="category-select-label"
                  value={form.category_id}
                  onChange={(e) => setForm(p => ({ ...p, category_id: e.target.value }))}
                  label="Catégorie"
                  MenuProps={{
                    disablePortal: false,
                    PaperProps: {
                      sx: {
                        zIndex: 2000,
                        maxHeight: 300,
                      },
                    },
                  }}
                >
                  {categories.length === 0 ? (
                    <MenuItem disabled value="">
                      <em>Aucune catégorie disponible</em>
                    </MenuItem>
                  ) : (
                    categories.map((cat: any) => (
                      <MenuItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </MenuItem>
                    ))
                  )}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth value="kg" label="Unité principale" disabled helperText="Tous les stocks sont gérés en kilogrammes (kg)." />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Poids d'une caisse (kg) — facultatif" type="number" inputProps={{ min: 0, step: 0.01 }}
                value={form.kg_per_unit} onChange={(e) => setForm(p => ({ ...p, kg_per_unit: e.target.value }))}
                helperText="Exemple : 5 signifie qu'une caisse contient 5 kg. Laissez vide si le produit n'a pas de caisse." />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField fullWidth required label="Prix d'achat (DH)" type="number"
                value={form.purchase_price} onChange={(e) => setForm(p => ({ ...p, purchase_price: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField fullWidth required label="Prix de vente (DH)" type="number"
                value={form.selling_price} onChange={(e) => setForm(p => ({ ...p, selling_price: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField fullWidth label="Stock initial (kg)" type="number"
                value={form.quantity} onChange={(e) => setForm(p => ({ ...p, quantity: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Seuil d'alerte stock (kg)" type="number"
                value={form.stock_threshold} onChange={(e) => setForm(p => ({ ...p, stock_threshold: e.target.value }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>
                <FormControlLabel control={<Switch checked={form.is_active} onChange={(e) => setForm(p => ({ ...p, is_active: e.target.checked }))} />} label="Actif" />
                <FormControlLabel control={<Switch checked={form.is_visible} onChange={(e) => setForm(p => ({ ...p, is_visible: e.target.checked }))} />} label="Visible" />
              </Box>
            </Grid>
            {priceWarning && (
              <Grid item xs={12}>
                <Alert severity="warning">Le prix de vente est inférieur au prix d'achat.</Alert>
              </Grid>
            )}
            {!isNaN(priceDiff) && form.purchase_price && form.selling_price && !priceWarning && (
              <Grid item xs={12}>
                <Alert severity="success">
                  Marge: {priceDiff.toFixed(2)} DH
                  ({form.purchase_price ? ((priceDiff / parseFloat(form.purchase_price)) * 100).toFixed(1) : 0}%)
                </Alert>
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDialog({ open: false })}>Annuler</Button>
          <Button variant="contained" onClick={handleSubmit}
            disabled={createMutation.isPending || updateMutation.isPending}
            sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}>
            {dialog.product ? 'Mettre à jour' : 'Créer'}
          </Button>
        </DialogActions>
      </Dialog>
      <CategoriesManagerDialog
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        products={productsData?.products || []}
        onCategoriesChanged={() => {
          queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
          queryClient.invalidateQueries({ queryKey: ['admin-products'] })
        }}
      />
    </Box>
  )
}

const AdminProductsPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  if (searchParams.get('tab') === 'categories') {
    return <AdminCategoriesPage />
  }
  return <AdminProductsPageContent />
}

export default AdminProductsPage

