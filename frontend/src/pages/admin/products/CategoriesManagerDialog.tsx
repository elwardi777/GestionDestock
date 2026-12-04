import React, { useState } from 'react'
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material'
import {
  Apple,
  Carrot,
  Citrus,
  ImagePlus,
  Layers,
  Leaf,
  Package,
  Pencil,
  Plus,
  Search,
  ShoppingBasket,
  Trash2,
  X,
} from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { API_URL, categoriesApi } from '../../../services/api'
import { COLORS } from '../../../theme/theme'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'

interface CategoryItem {
  id: string
  name: string
  name_ar?: string
  slug?: string
  description?: string
  image_url?: string
  is_active: boolean
  product_count?: number
}

const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')

interface Props {
  open: boolean
  onClose: () => void
  products?: Array<{ category_id?: string }>
  onCategoriesChanged?: () => void
}

const getCategoryIcon = (slug?: string, name?: string) => {
  const key = (slug || name || '').toLowerCase()
  if (key.includes('legum')) return <Carrot size={19} color="#087D42" />
  if (key.includes('exot')) return <Citrus size={19} color="#087D42" />
  if (key.includes('fruit')) return <Apple size={19} color="#087D42" />
  if (key.includes('herb')) return <Leaf size={19} color="#087D42" />
  if (key.includes('panier')) return <ShoppingBasket size={19} color="#087D42" />
  return <Layers size={19} color="#087D42" />
}

const CategoriesManagerDialog: React.FC<Props> = ({
  open,
  onClose,
  products = [],
  onCategoriesChanged,
}) => {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CategoryItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null)
  const [saving, setSaving] = useState(false)
  const [catSearch, setCatSearch] = useState('')

  const [form, setForm] = useState({
    name: '',
    name_ar: '',
    description: '',
    image_url: '',
    is_active: true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)

  const resolveImg = (url?: string) => {
    if (!url) return null
    return url.startsWith('http') ? url : `${API_URL}${url}`
  }

  const { data: categories = [], isLoading, isError } = useQuery<CategoryItem[]>({
    queryKey: ['admin-categories-manager'],
    queryFn: () =>
      categoriesApi
        .listAll()
        .then((r) => (Array.isArray(r.data) ? r.data : r.data?.categories || [])),
    enabled: open,
  })

  const getProductCount = (cat: CategoryItem) => {
    if (typeof cat.product_count === 'number') return cat.product_count
    return products.filter((p) => p.category_id === cat.id).length
  }

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-categories-manager'] })
    onCategoriesChanged?.()
  }

  const openCreate = () => {
    setEditing(null)
    setForm({ name: '', name_ar: '', description: '', image_url: '', is_active: true })
    setImageFile(null)
    setImagePreview(null)
    setErrors({})
    setFormOpen(true)
  }

  const openEdit = (cat: CategoryItem) => {
    setEditing(cat)
    setForm({
      name: cat.name || '',
      name_ar: cat.name_ar || '',
      description: cat.description || '',
      image_url: cat.image_url || '',
      is_active: cat.is_active !== false,
    })
    setImageFile(null)
    setImagePreview(resolveImg(cat.image_url))
    setErrors({})
    setFormOpen(true)
  }

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    const reader = new FileReader()
    reader.onload = () => setImagePreview(reader.result as string)
    reader.readAsDataURL(file)
  }

  const handleClearImage = () => {
    setImageFile(null)
    setImagePreview(null)
    setForm((prev) => ({ ...prev, image_url: '' }))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      setErrors({ name: 'Le nom de la catégorie (FR) est requis' })
      return
    }
    setSaving(true)
    try {
      let finalImageUrl = form.image_url.trim() || undefined
      if (imageFile) {
        const fd = new FormData()
        fd.append('image', imageFile)
        const uploadRes = await categoriesApi.uploadImage(fd)
        finalImageUrl = uploadRes.data?.image_url || finalImageUrl
      }

      const payload = {
        name: form.name.trim(),
        name_ar: form.name_ar.trim(),
        slug: editing?.slug || slugify(form.name),
        description: form.description.trim(),
        image_url: finalImageUrl || '',
        is_active: form.is_active,
      }
      if (editing) {
        await categoriesApi.update(editing.id, payload)
        enqueueSnackbar('Catégorie mise à jour avec succès', { variant: 'success' })
      } else {
        await categoriesApi.create(payload)
        enqueueSnackbar('Catégorie créée avec succès', { variant: 'success' })
      }
      setFormOpen(false)
      refresh()
    } catch (err: any) {
      enqueueSnackbar(err?.response?.data?.detail || "Erreur lors de l'enregistrement de la catégorie", {
        variant: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await categoriesApi.delete(deleteTarget.id)
      enqueueSnackbar('Catégorie supprimée', { variant: 'info' })
      setDeleteTarget(null)
      refresh()
    } catch {
      enqueueSnackbar('Impossible de supprimer cette catégorie', { variant: 'error' })
    }
  }

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth={false}
        PaperProps={{
          sx: {
            width: { xs: 'calc(100vw - 24px)', md: 720 },
            maxWidth: 760,
            maxHeight: '85vh',
            m: { xs: 1.5, sm: 3 },
            borderRadius: '16px',
            bgcolor: '#FFFFFF',
            border: '1px solid #E5EBE7',
            boxShadow: '0 20px 50px rgba(6, 75, 45, 0.14)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          },
        }}
      >
        <DialogTitle
          sx={{
            px: { xs: 2, sm: 3 },
            py: 2,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1.5,
            borderBottom: '1px solid #E5EBE7',
            bgcolor: '#FFFFFF',
            flexShrink: 0,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '12px',
                bgcolor: '#E8F5ED',
                color: '#087D42',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Layers size={20} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#172B24', lineHeight: 1.25 }} noWrap>
                Gestion des Catégories
              </Typography>
              <Typography variant="caption" sx={{ color: '#5F6B65' }}>
                {categories.length} catégorie{categories.length > 1 ? 's' : ''} au total
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: 'auto' }}>
            <Button
              variant="contained"
              size="small"
              startIcon={<Plus size={16} />}
              onClick={openCreate}
              sx={{
                height: 36,
                px: 1.75,
                borderRadius: '10px',
                bgcolor: '#087D42',
                textTransform: 'none',
                fontWeight: 600,
                boxShadow: 'none',
                '&:hover': { bgcolor: '#064B2D', boxShadow: 'none' },
              }}
            >
              Ajouter une catégorie
            </Button>
            <IconButton
              size="small"
              onClick={onClose}
              aria-label="Fermer"
              sx={{
                color: '#5F6B65',
                borderRadius: '10px',
                '&:hover': { bgcolor: '#E8F5ED', color: '#087D42' },
              }}
            >
              <X size={18} />
            </IconButton>
          </Box>
        </DialogTitle>

        <DialogContent
          sx={{
            p: { xs: 2, sm: 3 },
            bgcolor: '#FFFFFF',
            flex: '1 1 auto',
            overflowY: 'auto',
            minHeight: 280,
          }}
        >
          <TextField
            size="small"
            placeholder="Rechercher une catégorie..."
            value={catSearch}
            onChange={(e) => setCatSearch(e.target.value)}
            sx={{
              mb: 2,
              width: { xs: '100%', sm: 340 },
              '& .MuiOutlinedInput-root': {
                borderRadius: '10px',
                bgcolor: '#FFFFFF',
                '& fieldset': { borderColor: '#E5EBE7' },
              },
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={16} color="#5F6B65" />
                </InputAdornment>
              ),
            }}
          />

          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress size={32} sx={{ color: '#087D42' }} />
            </Box>
          ) : isError ? (
            <Typography color="error" variant="body2">Impossible de charger les catégories.</Typography>
          ) : categories.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#172B24' }}>
                Aucune catégorie trouvée
              </Typography>
              <Typography variant="body2" sx={{ color: '#5F6B65', mt: 0.5 }}>
                Créez votre première catégorie pour organiser vos produits.
              </Typography>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {categories
                .filter((cat) => {
                  const q = catSearch.trim().toLowerCase()
                  if (!q) return true
                  return cat.name.toLowerCase().includes(q) || (cat.name_ar || '').toLowerCase().includes(q)
                })
                .map((cat) => {
                const count = getProductCount(cat)
                return (
                  <Box
                    key={cat.id}
                    sx={{
                      px: { xs: 1.5, sm: 2 },
                      py: 1.35,
                      bgcolor: '#FFFFFF',
                      borderRadius: '14px',
                      border: '1px solid #E5EBE7',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 1.5,
                      transition: 'border-color 0.16s ease, box-shadow 0.16s ease',
                      '&:hover': {
                        borderColor: '#087D42',
                        boxShadow: '0 4px 12px rgba(6, 75, 45, 0.06)',
                      },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 180, flex: 1 }}>
                      <Box
                        sx={{
                          width: 40,
                          height: 40,
                          borderRadius: '12px',
                          bgcolor: '#E8F5ED',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {getCategoryIcon(cat.slug, cat.name)}
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#172B24', lineHeight: 1.25 }} noWrap>
                          {cat.name}
                        </Typography>
                        {cat.name_ar && (
                          <Typography variant="caption" sx={{ color: '#5F6B65', display: 'block', lineHeight: 1.3 }} noWrap>
                            {cat.name_ar}
                          </Typography>
                        )}
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
                      <Chip
                        icon={<Package size={13} color="#475569" />}
                        label={`${count} produit${count > 1 ? 's' : ''}`}
                        size="small"
                        variant="outlined"
                        sx={{
                          height: 26,
                          borderColor: '#E5EBE7',
                          bgcolor: '#FFFFFF',
                          color: '#172B24',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                        }}
                      />
                      <Chip
                        icon={
                          <Box
                            component="span"
                            sx={{
                              width: 7,
                              height: 7,
                              borderRadius: '50%',
                              bgcolor: cat.is_active ? '#087D42' : '#94A3B8',
                              ml: 0.75,
                            }}
                          />
                        }
                        label={cat.is_active ? 'Active' : 'Inactive'}
                        size="small"
                        sx={{
                          height: 26,
                          bgcolor: cat.is_active ? '#E8F5ED' : '#F1F5F9',
                          color: cat.is_active ? '#087D42' : '#64748B',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                        }}
                      />
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
                      <IconButton
                        size="small"
                        onClick={() => openEdit(cat)}
                        aria-label="Modifier"
                        sx={{
                          width: 34,
                          height: 34,
                          borderRadius: '10px',
                          bgcolor: '#E8F5ED',
                          color: '#087D42',
                          '&:hover': { bgcolor: '#D5EEDF' },
                        }}
                      >
                        <Pencil size={15} />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={() => setDeleteTarget(cat)}
                        aria-label="Supprimer"
                        sx={{
                          width: 34,
                          height: 34,
                          borderRadius: '10px',
                          bgcolor: '#FDECEC',
                          color: '#C62828',
                          '&:hover': { bgcolor: '#FAD7D7' },
                        }}
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </Box>
                  </Box>
                )
              })}
            </Box>
          )}
        </DialogContent>

        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 1.75, borderTop: '1px solid #E5EBE7', bgcolor: '#FFFFFF', flexShrink: 0 }}>
          <Button
            variant="outlined"
            onClick={onClose}
            sx={{
              borderRadius: '10px',
              borderColor: '#E5EBE7',
              color: '#172B24',
              textTransform: 'none',
              fontWeight: 600,
              '&:hover': { bgcolor: '#F6FAF7', borderColor: '#CBD5E1' },
            }}
          >
            Fermer
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add / Edit Category Form Dialog */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} fullWidth maxWidth="sm">
        <form onSubmit={handleSave}>
          <DialogTitle sx={{ fontWeight: 700 }}>
            {editing ? 'Modifier la catégorie' : 'Ajouter une catégorie'}
          </DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>
            <TextField
              label="Nom de la catégorie (FR)"
              fullWidth
              size="small"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              error={Boolean(errors.name)}
              helperText={errors.name}
              required
            />
            <TextField
              label="Nom de la catégorie (AR)"
              fullWidth
              size="small"
              value={form.name_ar}
              onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
              inputProps={{ dir: 'rtl' }}
            />
            <TextField
              label="Description (optionnelle)"
              fullWidth
              size="small"
              multiline
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                p: 1.75,
                borderRadius: '12px',
                bgcolor: COLORS.background,
                border: `1px dashed ${COLORS.border}`,
              }}
            >
              <Box
                sx={{
                  width: 72,
                  height: 72,
                  borderRadius: '10px',
                  bgcolor: COLORS.lightGreen,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Aperçu"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <ImagePlus size={24} color={COLORS.primaryGreen} />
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
                      borderColor: COLORS.primaryGreen,
                      color: COLORS.primaryGreen,
                      textTransform: 'none',
                    }}
                  >
                    Choisir une image
                    <input type="file" hidden accept="image/*" onChange={handleImagePick} />
                  </Button>
                  {imagePreview && (
                    <Button
                      size="small"
                      color="error"
                      onClick={handleClearImage}
                      sx={{ textTransform: 'none' }}
                    >
                      Supprimer
                    </Button>
                  )}
                </Box>
              </Box>
            </Box>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setFormOpen(false)} sx={{ textTransform: 'none', color: COLORS.textSecondary }}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              sx={{
                bgcolor: COLORS.primaryGreen,
                textTransform: 'none',
                fontWeight: 600,
                '&:hover': { bgcolor: COLORS.darkGreen },
              }}
            >
              {saving ? 'Enregistrement...' : editing ? 'Enregistrer' : 'Créer'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Supprimer la catégorie ?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: COLORS.textSecondary }}>
            Êtes-vous sûr de vouloir supprimer la catégorie <strong>{deleteTarget?.name}</strong> ?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteTarget(null)} sx={{ textTransform: 'none', color: COLORS.textSecondary }}>
            Annuler
          </Button>
          <Button onClick={confirmDelete} color="error" variant="contained" sx={{ textTransform: 'none' }}>
            Supprimer
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

export default CategoriesManagerDialog

