import React, { useState } from 'react'
import {
  Box,
  Button,
  Chip,
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  Popover,
  Select,
  TextField,
  Typography,
} from '@mui/material'
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'

export interface ProductFilterCategory {
  id: string
  name: string
  slug?: string
}

export interface ProductsFilterState {
  categoryId: string
  stockStatus: '' | 'en_stock' | 'faible' | 'rupture'
  visibility: '' | 'visible' | 'hidden'
}

interface ProductsFilterToolbarProps {
  search: string
  onSearchChange: (value: string) => void
  filters: ProductsFilterState
  onFiltersChange: (next: ProductsFilterState) => void
  onResetFilters: () => void
  categories: ProductFilterCategory[]
  totalCount: number
  filteredCount: number
}

const BRAND_GREEN = '#176B45'
const BRAND_GREEN_DARK = '#115235'
const BRAND_LIGHT = '#E8F5ED'

const STOCK_STATUS_LABELS: Record<string, string> = {
  en_stock: 'En stock',
  faible: 'Stock faible',
  rupture: 'Rupture',
}

const VISIBILITY_LABELS: Record<string, string> = {
  visible: 'Visible',
  hidden: 'Masqué',
}

const ProductsFilterToolbar: React.FC<ProductsFilterToolbarProps> = ({
  search,
  onSearchChange,
  filters,
  onFiltersChange,
  onResetFilters,
  categories,
  totalCount,
  filteredCount,
}) => {
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null)

  const activeFilterCount =
    (filters.categoryId ? 1 : 0) +
    (filters.stockStatus ? 1 : 0) +
    (filters.visibility ? 1 : 0)

  const hasAnyFilter = activeFilterCount > 0 || search.trim().length > 0
  const popoverOpen = Boolean(anchorEl)

  const activeCategoryName = categories.find((c) => c.id === filters.categoryId)?.name

  return (
    <Box
      sx={{
        mb: 2.5,
        bgcolor: '#FFFFFF',
        border: '1px solid #E5EBE7',
        borderRadius: '14px',
        boxShadow: '0 2px 12px rgba(6, 78, 53, 0.05)',
        p: { xs: 1.5, sm: 1.75 },
      }}
    >
      {/* Main Unified Row: Search on Left, Filter Controls on Right */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'stretch', sm: 'center' },
          gap: 1.25,
        }}
      >
        <TextField
          size="small"
          placeholder="Rechercher un produit par nom..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          fullWidth
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search size={17} color="#64748B" />
              </InputAdornment>
            ),
            endAdornment: search ? (
              <InputAdornment position="end">
                <Button
                  size="small"
                  onClick={() => onSearchChange('')}
                  aria-label="Effacer la recherche"
                  sx={{
                    minWidth: 26,
                    width: 26,
                    height: 26,
                    p: 0,
                    borderRadius: '50%',
                    color: '#64748B',
                    '&:hover': { bgcolor: '#F1F5F9', color: '#0F172A' },
                  }}
                >
                  <X size={14} />
                </Button>
              </InputAdornment>
            ) : null,
          }}
          sx={{
            flex: 1,
            minWidth: 0,
            '& .MuiOutlinedInput-root': {
              height: 40,
              borderRadius: '10px',
              bgcolor: '#F8FAF9',
              fontSize: '0.88rem',
              transition: 'background-color 0.16s ease, box-shadow 0.16s ease',
              '& fieldset': {
                borderColor: '#DCE5DF',
              },
              '&:hover fieldset': {
                borderColor: '#B8C9BF',
              },
              '&.Mui-focused': {
                bgcolor: '#FFFFFF',
                boxShadow: '0 0 0 3px rgba(23, 107, 69, 0.12)',
              },
              '&.Mui-focused fieldset': {
                borderColor: BRAND_GREEN,
                borderWidth: '1.5px',
              },
            },
          }}
        />

        {/* Right Controls */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            flexShrink: 0,
            justifyContent: { xs: 'space-between', sm: 'flex-end' },
          }}
        >
          {hasAnyFilter && (
            <Button
              size="small"
              onClick={onResetFilters}
              startIcon={<RotateCcw size={14} />}
              sx={{
                height: 40,
                px: 1.5,
                borderRadius: '10px',
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '0.82rem',
                color: '#64748B',
                '&:hover': {
                  bgcolor: '#F1F5F9',
                  color: '#0F172A',
                },
              }}
            >
              Réinitialiser les filtres
            </Button>
          )}

          <Button
            variant="outlined"
            onClick={(e) => setAnchorEl(e.currentTarget)}
            startIcon={<SlidersHorizontal size={16} />}
            aria-expanded={popoverOpen}
            aria-haspopup="dialog"
            sx={{
              height: 40,
              px: 1.75,
              borderRadius: '10px',
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.86rem',
              flex: { xs: hasAnyFilter ? '0 0 auto' : 1, sm: '0 0 auto' },
              borderColor: activeFilterCount > 0 || popoverOpen ? BRAND_GREEN : '#DCE5DF',
              bgcolor: activeFilterCount > 0 || popoverOpen ? BRAND_LIGHT : '#FFFFFF',
              color: activeFilterCount > 0 || popoverOpen ? BRAND_GREEN : '#1E293B',
              '&:hover': {
                borderColor: BRAND_GREEN,
                bgcolor: BRAND_LIGHT,
                color: BRAND_GREEN_DARK,
              },
            }}
          >
            <span>Filtres</span>
            {activeFilterCount > 0 && (
              <Box
                component="span"
                sx={{
                  ml: 1,
                  minWidth: 20,
                  height: 20,
                  px: 0.75,
                  borderRadius: '999px',
                  bgcolor: BRAND_GREEN,
                  color: '#FFFFFF',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {activeFilterCount}
              </Box>
            )}
          </Button>
        </Box>
      </Box>

      {/* Active Filter Chips Indicator */}
      {activeFilterCount > 0 && (
        <Box
          sx={{
            mt: 1.25,
            pt: 1.25,
            borderTop: '1px solid #EEF2EF',
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 0.75,
          }}
        >
          <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, mr: 0.5 }}>
            Filtres actifs ({filteredCount}/{totalCount}) :
          </Typography>

          {activeCategoryName && (
            <Chip
              size="small"
              label={`Catégorie : ${activeCategoryName}`}
              onDelete={() => onFiltersChange({ ...filters, categoryId: '' })}
              sx={{
                bgcolor: BRAND_LIGHT,
                color: BRAND_GREEN,
                fontWeight: 600,
                fontSize: '0.76rem',
                '& .MuiChip-deleteIcon': {
                  color: BRAND_GREEN,
                  '&:hover': { color: BRAND_GREEN_DARK },
                },
              }}
            />
          )}

          {filters.stockStatus && (
            <Chip
              size="small"
              label={`Statut : ${STOCK_STATUS_LABELS[filters.stockStatus]}`}
              onDelete={() => onFiltersChange({ ...filters, stockStatus: '' })}
              sx={{
                bgcolor: BRAND_LIGHT,
                color: BRAND_GREEN,
                fontWeight: 600,
                fontSize: '0.76rem',
                '& .MuiChip-deleteIcon': {
                  color: BRAND_GREEN,
                  '&:hover': { color: BRAND_GREEN_DARK },
                },
              }}
            />
          )}

          {filters.visibility && (
            <Chip
              size="small"
              label={`Visibilité : ${VISIBILITY_LABELS[filters.visibility]}`}
              onDelete={() => onFiltersChange({ ...filters, visibility: '' })}
              sx={{
                bgcolor: BRAND_LIGHT,
                color: BRAND_GREEN,
                fontWeight: 600,
                fontSize: '0.76rem',
                '& .MuiChip-deleteIcon': {
                  color: BRAND_GREEN,
                  '&:hover': { color: BRAND_GREEN_DARK },
                },
              }}
            />
          )}
        </Box>
      )}

      {/* Filter Popover */}
      <Popover
        open={popoverOpen}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          sx: {
            mt: 1,
            width: { xs: 'min(320px, calc(100vw - 32px))', sm: 320 },
            borderRadius: '14px',
            border: '1px solid #E5EBE7',
            boxShadow: '0 12px 32px rgba(6, 78, 53, 0.14)',
            p: 2,
          },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.75 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#0F172A' }}>
            Filtrer les produits
          </Typography>
          <Button
            size="small"
            disabled={activeFilterCount === 0}
            onClick={() => onFiltersChange({ categoryId: '', stockStatus: '', visibility: '' })}
            sx={{
              textTransform: 'none',
              fontSize: '0.76rem',
              fontWeight: 600,
              color: BRAND_GREEN,
              minWidth: 'auto',
              px: 1,
              '&:hover': { bgcolor: BRAND_LIGHT },
            }}
          >
            Réinitialiser
          </Button>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
          <FormControl size="small" fullWidth>
            <InputLabel sx={{ '&.Mui-focused': { color: BRAND_GREEN } }}>Catégorie</InputLabel>
            <Select
              value={filters.categoryId}
              label="Catégorie"
              onChange={(e) => onFiltersChange({ ...filters, categoryId: e.target.value })}
              sx={{
                borderRadius: '10px',
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: BRAND_GREEN,
                },
              }}
            >
              <MenuItem value="">Toutes les catégories</MenuItem>
              {categories.map((cat) => (
                <MenuItem key={cat.id} value={cat.id}>
                  {cat.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" fullWidth>
            <InputLabel sx={{ '&.Mui-focused': { color: BRAND_GREEN } }}>Statut du stock</InputLabel>
            <Select
              value={filters.stockStatus}
              label="Statut du stock"
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  stockStatus: e.target.value as ProductsFilterState['stockStatus'],
                })
              }
              sx={{
                borderRadius: '10px',
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: BRAND_GREEN,
                },
              }}
            >
              <MenuItem value="">Tous les statuts</MenuItem>
              <MenuItem value="en_stock">En stock</MenuItem>
              <MenuItem value="faible">Stock faible</MenuItem>
              <MenuItem value="rupture">Rupture</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small" fullWidth>
            <InputLabel sx={{ '&.Mui-focused': { color: BRAND_GREEN } }}>Visibilité</InputLabel>
            <Select
              value={filters.visibility}
              label="Visibilité"
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  visibility: e.target.value as ProductsFilterState['visibility'],
                })
              }
              sx={{
                borderRadius: '10px',
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: BRAND_GREEN,
                },
              }}
            >
              <MenuItem value="">Tous</MenuItem>
              <MenuItem value="visible">Visible</MenuItem>
              <MenuItem value="hidden">Masqué</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </Popover>
    </Box>
  )
}

export default ProductsFilterToolbar

