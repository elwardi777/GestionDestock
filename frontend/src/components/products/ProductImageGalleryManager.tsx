import React, { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  Tooltip,
  Typography,
} from '@mui/material'
import { GripVertical, ImagePlus, RefreshCw, Star, Trash2, UploadCloud } from 'lucide-react'
import { API_URL } from '../../services/api'
import { COLORS } from '../../theme/theme'

export interface GalleryItem {
  id: string
  url?: string
  file?: File
  preview: string
  isPrimary: boolean
  order: number
}

interface Props {
  items: GalleryItem[]
  onChange: (items: GalleryItem[]) => void
  uploading?: boolean
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
const MAX_SIZE_BYTES = 5 * 1024 * 1024

export const resolveProductImgSrc = (url?: string) => {
  if (!url) return ''
  return url.startsWith('http') || url.startsWith('blob:') ? url : `${API_URL}${url}`
}

const ProductImageGalleryManager: React.FC<Props> = ({ items, onChange, uploading = false }) => {
  const [dragActive, setDragActive] = useState(false)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const addFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    setErrorMsg('')
    const added: GalleryItem[] = []

    Array.from(fileList).forEach((file) => {
      if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
        setErrorMsg(`Format non supporté pour "${file.name}". Utilisez JPG, JPEG, PNG ou WEBP.`)
        return
      }
      if (file.size > MAX_SIZE_BYTES) {
        setErrorMsg(`"${file.name}" dépasse la limite de 5 Mo.`)
        return
      }
      added.push({
        id: `new_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        preview: URL.createObjectURL(file),
        isPrimary: items.length === 0 && added.length === 0,
        order: items.length + added.length,
      })
    })

    if (added.length > 0) {
      const merged = [...items, ...added].map((it, idx) => ({ ...it, order: idx }))
      onChange(merged)
    }
  }

  const handleSetPrimary = (id: string) => {
    onChange(items.map((it) => ({ ...it, isPrimary: it.id === id })))
  }

  const handleDelete = (id: string) => {
    const filtered = items.filter((it) => it.id !== id)
    if (filtered.length > 0 && !filtered.some((it) => it.isPrimary)) {
      filtered[0] = { ...filtered[0], isPrimary: true }
    }
    onChange(filtered.map((it, idx) => ({ ...it, order: idx })))
  }

  const handleReplace = (id: string, fileList: FileList | null) => {
    const file = fileList?.[0]
    if (!file) return
    setErrorMsg('')
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setErrorMsg(`Format non supporté pour "${file.name}". Utilisez JPG, JPEG, PNG ou WEBP.`)
      return
    }
    if (file.size > MAX_SIZE_BYTES) {
      setErrorMsg(`"${file.name}" dépasse la limite de 5 Mo.`)
      return
    }
    onChange(
      items.map((it) =>
        it.id === id ? { ...it, url: undefined, file, preview: URL.createObjectURL(file) } : it
      )
    )
  }

  const handleReorderDrop = (targetIdx: number) => {
    if (dragIndex === null || dragIndex === targetIdx) {
      setDragIndex(null)
      return
    }
    const next = [...items]
    const [moved] = next.splice(dragIndex, 1)
    next.splice(targetIdx, 0, moved)
    onChange(next.map((it, idx) => ({ ...it, order: idx })))
    setDragIndex(null)
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.25, flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: COLORS.textPrimary }}>
            Images du produit
          </Typography>
          <Typography variant="caption" sx={{ color: COLORS.textSecondary }}>
            JPG, JPEG, PNG ou WEBP (max 5 Mo par image). Glissez-déposez pour réorganiser.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          component="label"
          size="small"
          startIcon={<ImagePlus size={15} />}
          sx={{
            borderColor: COLORS.primaryGreen,
            color: COLORS.primaryGreen,
            borderRadius: '9px',
            textTransform: 'none',
            fontWeight: 600,
          }}
        >
          Ajouter des images
          <input
            type="file"
            hidden
            multiple
            accept=".jpg,.jpeg,.png,.webp"
            onChange={(e) => {
              addFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </Button>
      </Box>

      {errorMsg && (
        <Alert severity="error" sx={{ mb: 1.5, borderRadius: '10px' }} onClose={() => setErrorMsg('')}>
          {errorMsg}
        </Alert>
      )}

      {uploading && (
        <Box sx={{ mb: 1.5 }}>
          <LinearProgress color="success" sx={{ borderRadius: 99, height: 6 }} />
          <Typography variant="caption" sx={{ color: COLORS.primaryGreen, fontWeight: 600 }}>
            Téléversement des images en cours...
          </Typography>
        </Box>
      )}

      {/* Drag & Drop Upload Zone */}
      <Box
        onDragOver={(e) => {
          e.preventDefault()
          setDragActive(true)
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragActive(false)
          if (e.dataTransfer.files?.length) {
            addFiles(e.dataTransfer.files)
          }
        }}
        sx={{
          p: 2,
          mb: items.length > 0 ? 2 : 0,
          borderRadius: '12px',
          border: `1.5px dashed ${dragActive ? COLORS.primaryGreen : COLORS.border}`,
          bgcolor: dragActive ? '#ECFDF5' : '#FAFDFB',
          textAlign: 'center',
          transition: 'all 0.2s ease',
        }}
      >
        <UploadCloud size={24} color={COLORS.primaryGreen} style={{ marginBottom: 4 }} />
        <Typography variant="body2" sx={{ fontWeight: 600, color: COLORS.textPrimary }}>
          Glissez-déposez vos images ici ou cliquez sur « Ajouter des images »
        </Typography>
      </Box>

      {/* Gallery Preview Grid */}
      {items.length > 0 && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' },
            gap: 1.5,
          }}
        >
          {items.map((item, idx) => (
            <Box
              key={item.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleReorderDrop(idx)}
              sx={{
                position: 'relative',
                borderRadius: '12px',
                border: `1.5px solid ${item.isPrimary ? COLORS.primaryGreen : COLORS.border}`,
                bgcolor: '#FFFFFF',
                overflow: 'hidden',
                cursor: 'grab',
                boxShadow: item.isPrimary ? '0 4px 12px rgba(21, 128, 61, 0.14)' : 'none',
              }}
            >
              <Box sx={{ position: 'relative', height: 105, bgcolor: '#F4F8F5' }}>
                <img
                  src={item.preview}
                  alt={`Produit ${idx + 1}`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <Box
                  sx={{
                    position: 'absolute',
                    top: 6,
                    left: 6,
                    bgcolor: 'rgba(255,255,255,0.9)',
                    borderRadius: '6px',
                    p: 0.25,
                    display: 'flex',
                  }}
                >
                  <GripVertical size={14} color={COLORS.textSecondary} />
                </Box>
                {item.isPrimary && (
                  <Chip
                    label="Principale"
                    size="small"
                    sx={{
                      position: 'absolute',
                      bottom: 6,
                      left: 6,
                      height: 20,
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      bgcolor: COLORS.primaryGreen,
                      color: '#FFFFFF',
                    }}
                  />
                )}
              </Box>

              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  px: 0.75,
                  py: 0.5,
                  bgcolor: '#FAFDFB',
                  borderTop: `1px solid ${COLORS.border}`,
                }}
              >
                <Tooltip title={item.isPrimary ? 'Image principale' : 'Définir comme principale'}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={item.isPrimary}
                      onClick={() => handleSetPrimary(item.id)}
                      sx={{ color: item.isPrimary ? COLORS.primaryGreen : COLORS.textSecondary }}
                    >
                      <Star size={15} fill={item.isPrimary ? 'currentColor' : 'none'} />
                    </IconButton>
                  </span>
                </Tooltip>

                <Tooltip title="Remplacer l'image">
                  <IconButton size="small" component="label" sx={{ color: COLORS.textSecondary }}>
                    <RefreshCw size={14} />
                    <input
                      type="file"
                      hidden
                      accept=".jpg,.jpeg,.png,.webp"
                      onChange={(e) => {
                        handleReplace(item.id, e.target.files)
                        e.target.value = ''
                      }}
                    />
                  </IconButton>
                </Tooltip>

                <Tooltip title="Supprimer">
                  <IconButton size="small" color="error" onClick={() => handleDelete(item.id)}>
                    <Trash2 size={14} />
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}

export default ProductImageGalleryManager

