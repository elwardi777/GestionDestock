import React, { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
} from '@mui/material'
import { FolderTree, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react'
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
      <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
        <DialogTitle
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 2,
            borderBottom: `1px solid ${COLORS.border}`,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <FolderTree size={20} color={COLORS.primaryGreen} />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, color: COLORS.textPrimary }}>
                Gestion des Catégories
              </Typography>
              <Typography variant="caption" sx={{ color: COLORS.textSecondary }}>
                {categories.length} catégorie{categories.length > 1 ? 's' : ''} au total
              </Typography>
            </Box>
          </Box>
          <Button
            variant="contained"
            size="small"
            startIcon={<Plus size={16} />}
            onClick={openCreate}
            sx={{
              bgcolor: COLORS.primaryGreen,
              textTransform: 'none',
              fontWeight: 600,
              '&:hover': { bgcolor: COLORS.darkGreen },
            }}
          >
            + Ajouter une catégorie
          </Button>
        </DialogTitle>

        <DialogContent sx={{ pt: '16px !important', minHeight: 300 }}>
          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress size={32} sx={{ color: COLORS.primaryGreen }} />
            </Box>
          ) : isError ? (
            <Alert severity="error">Impossible de charger les catégories.</Alert>
          ) : categories.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, color: COLORS.textPrimary }}>
                Aucune catégorie trouvée
              </Typography>
              <Typography variant="body2" sx={{ color: COLORS.textSecondary, mt: 0.5 }}>
                Créez votre première catégorie pour organiser vos produits.
              </Typography>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {categories.map((cat) => (
                <Box
                  key={cat.id}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    border: `1px solid ${COLORS.border}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 2,
                    flexWrap: 'wrap',
                    '&:hover': { borderColor: COLORS.primaryGreen },
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 200 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, color: COLORS.textPrimary }}>
                        {cat.name}
                      </Typography>
                      {cat.name_ar && (
                        <Typography variant="body2" sx={{ color: COLORS.textSecondary }}>
                          ({cat.name_ar})
                        </Typography>
                      )}
                      <Chip
                        label={`${getProductCount(cat)} produit${getProductCount(cat) > 1 ? 's' : ''}`}
                        size="small"
                        sx={{ height: 20, fontSize: '0.72rem', fontWeight: 600 }}
                      />
                      <Chip
                        label={cat.is_active ? 'Active' : 'Inactive'}
                        size="small"
                        color={cat.is_active ? 'success' : 'default'}
                        sx={{ height: 20, fontSize: '0.72rem', fontWeight: 600 }}
                      />
                    </Box>
                    {cat.description && (
                      <Typography variant="caption" sx={{ color: COLORS.textSecondary, display: 'block', mt: 0.5 }}>
                        {cat.description}
                      </Typography>
                    )}
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <IconButton size="small" onClick={() => openEdit(cat)} aria-label="Modifier">
                      <Pencil size={16} />
                    </IconButton>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => setDeleteTarget(cat)}
                      aria-label="Supprimer"
                    >
                      <Trash2 size={16} />
                    </IconButton>
                  </Box>
                </Box>
              ))}
            </Box>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, borderTop: `1px solid ${COLORS.border}` }}>
          <Button onClick={onClose} sx={{ textTransform: 'none', color: COLORS.textSecondary }}>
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

