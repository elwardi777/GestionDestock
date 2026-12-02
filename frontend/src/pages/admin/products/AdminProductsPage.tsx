import React, { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdminCategoriesPage from '../categories/AdminCategoriesPage'
import {
  Box, Typography, Card, CardContent, Grid, Button, Table, TableHead,
  TableBody, TableRow, TableCell, TableContainer, Paper, IconButton,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem,
  Select, FormControl, InputLabel, Switch, FormControlLabel, Alert, Chip
} from '@mui/material'
import { Plus, Pencil, Trash2, Image, Leaf, FolderTree } from 'lucide-react'
import CategoriesManagerDialog from './CategoriesManagerDialog'
import ProductImageGalleryManager, {
  GalleryItem,
  resolveProductImgSrc,
} from '../../../components/products/ProductImageGalleryManager'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'
import { productsApi, categoriesApi } from '../../../services/api'
import { COLORS } from '../../../theme/theme'
import { Product } from '../../../types'
import StatusChip from '../../../components/common/StatusChip'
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
  const [categoriesOpen, setCategoriesOpen] = useState(false)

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

  const { data: productsData, isLoading, refetch: refetchProducts } = useQuery({
    queryKey: ['admin-products', search],
    queryFn: () => productsApi.list({ search: search || undefined, limit: 100 }).then(r => r.data),
  })

  useLiveSync(['products', 'stock'], () => {
    queryClient.invalidateQueries({ queryKey: ['admin-products'] })
    queryClient.invalidateQueries({ queryKey: ['all-categories'] })
    refetchProducts()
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
    setDialog({ open: true, product })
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
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, color: COLORS.textPrimary }}>
            Catalogue des Produits
          </Typography>
          <Typography variant="body2" sx={{ color: COLORS.textSecondary }}>
            {productsData?.total || 0} produits au total
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            startIcon={<FolderTree size={16} />}
            onClick={() => setCategoriesOpen(true)}
            sx={{
              borderColor: COLORS.primaryGreen,
              color: COLORS.primaryGreen,
              textTransform: 'none',
              fontWeight: 600,
              '&:hover': { borderColor: COLORS.darkGreen, bgcolor: '#E8F5EC' },
            }}
          >
            Gérer les catégories
          </Button>
          <Button variant="contained" startIcon={<Plus size={16} />} onClick={openCreate}
            sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}>
            + Ajouter un Produit
          </Button>
        </Box>
      </Box>

      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <TextField size="small" placeholder="Rechercher un produit..." value={search}
            onChange={(e) => setSearch(e.target.value)} sx={{ width: { xs: '100%', sm: 280 } }} />
        </CardContent>
      </Card>

      <TableContainer component={Paper} sx={{ borderRadius: 2 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Produit</TableCell>
              <TableCell>Catégorie</TableCell>
              <TableCell align="right">Prix Achat</TableCell>
              <TableCell align="right">Prix Vente</TableCell>
              <TableCell align="right">Stock</TableCell>
              <TableCell align="center">Statut</TableCell>
              <TableCell align="center">Visible</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(productsData?.products || []).map((product: Product) => (
              <TableRow key={product.id} hover>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{
                      width: 44, height: 44, borderRadius: 2, bgcolor: COLORS.lightGreen,
                      overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {product.image_url ? (
                        <img src={`${API_URL}${product.image_url}`} alt={product.name_fr}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : <Leaf size={20} color={COLORS.primaryGreen} />}
                    </Box>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{product.name_fr}</Typography>
                      {product.name_ar && (
                        <Typography variant="caption" sx={{ color: COLORS.textSecondary }}>{product.name_ar}</Typography>
                      )}
                    </Box>
                  </Box>
                </TableCell>
                <TableCell><Typography variant="body2">{product.category_name || '—'}</Typography></TableCell>
                <TableCell align="right"><Typography variant="body2">{product.purchase_price} DH</Typography></TableCell>
                <TableCell align="right">
                  <Typography variant="body2" sx={{ fontWeight: 600, color: COLORS.primaryGreen }}>
                    {product.selling_price} DH / kg
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Box><Typography variant="body2">{Number(product.quantity).toFixed(2)} kg</Typography>{Number(product.kg_per_unit || 0) > 0 && <Typography variant="caption" color="text.secondary">{(Number(product.quantity) / Number(product.kg_per_unit)).toFixed(2)} caisses</Typography>}</Box>
                </TableCell>
                <TableCell align="center"><StatusChip status={product.stock_status} /></TableCell>
                <TableCell align="center">
                  <Chip label={product.is_visible ? 'Oui' : 'Non'} size="small"
                    color={product.is_visible ? 'success' : 'default'} />
                </TableCell>
                <TableCell align="center">
                  <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                    <IconButton size="small" onClick={() => openEdit(product)} sx={{ color: COLORS.primaryGreen }}>
                      <Pencil size={15} />
                    </IconButton>
                    <IconButton size="small" color="error"
                      onClick={() => { if (window.confirm('Supprimer ce produit?')) deleteMutation.mutate(product.id) }}>
                      <Trash2 size={15} />
                    </IconButton>
                  </Box>
                </TableCell>
              </TableRow>
            ))}
            {(!productsData?.products || productsData.products.length === 0) && !isLoading && (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 4, color: COLORS.textSecondary }}>
                  Aucun produit trouvé
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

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

