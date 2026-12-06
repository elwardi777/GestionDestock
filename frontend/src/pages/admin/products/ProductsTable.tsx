import React, { memo, useEffect, useMemo, useState } from 'react'
import {
  Box,
  Card,
  Chip,
  IconButton,
  LinearProgress,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material'
import { Leaf, Pencil, Trash2 } from 'lucide-react'
import { Product } from '../../../types'
import MobilePagination from '../../../components/pagination/MobilePagination'

interface ProductsTableProps {
  products: Product[]
  isLoading: boolean
  isFetching?: boolean
  apiUrl: string
  onEdit: (product: Product) => void
  onDelete: (product: Product) => void
}

const TABLE_UI = {
  bg: '#F6F8F7',
  white: '#FFFFFF',
  border: '#E5EBE7',
  textPrimary: '#172B24',
  textSecondary: '#5F6B65',
  green: '#176B45',
  lightGreen: '#E8F5EC',
}

const STOCK_BADGE_MAP: Record<string, { label: string; bg: string; color: string }> = {
  en_stock: { label: 'En stock', bg: '#E8F5EC', color: '#176B45' },
  faible: { label: 'Stock faible', bg: '#FFF4E5', color: '#B45309' },
  rupture: { label: 'Rupture', bg: '#FDECEC', color: '#C62828' },
}

const renderStockBadge = (status: Product['stock_status']) => {
  const cfg = STOCK_BADGE_MAP[status] || {
    label: status || '—',
    bg: '#F1F5F9',
    color: '#475569',
  }
  return (
    <Chip
      label={cfg.label}
      size="small"
      sx={{
        height: 24,
        bgcolor: cfg.bg,
        color: cfg.color,
        fontWeight: 600,
        fontSize: '0.74rem',
        borderRadius: '999px',
        '& .MuiChip-label': { px: 1.25 },
      }}
    />
  )
}

interface ProductThumbnailProps {
  src?: string
  alt: string
  size: number
  priority?: boolean
}

const ProductThumbnail: React.FC<ProductThumbnailProps> = memo(({ src, alt, size, priority = false }) => {
  const [loaded, setLoaded] = useState(false)
  const [errored, setErrored] = useState(false)

  useEffect(() => {
    setLoaded(false)
    setErrored(false)
  }, [src])

  const showImage = Boolean(src) && !errored

  return (
    <Box
      sx={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: '50%',
        bgcolor: TABLE_UI.lightGreen,
        border: `1px solid ${TABLE_UI.border}`,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {(!showImage || !loaded) && <Leaf size={18} color={TABLE_UI.green} />}
      {showImage && (
        <img
          src={src}
          alt={alt}
          width={size}
          height={size}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'low'}
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: loaded ? 1 : 0,
            transition: 'opacity 0.18s ease',
          }}
        />
      )}
    </Box>
  )
})

interface RowProps {
  product: Product
  apiUrl: string
  priority: boolean
  onEdit: (product: Product) => void
  onDelete: (product: Product) => void
}

const ProductTableRow: React.FC<RowProps> = memo(({ product, apiUrl, priority, onEdit, onDelete }) => {
  const hasBoxes = Number(product.kg_per_unit || 0) > 0
  const boxes = hasBoxes ? (Number(product.quantity) / Number(product.kg_per_unit)).toFixed(2) : null
  const imgSrc = product.image_url
    ? product.image_url.startsWith('http')
      ? product.image_url
      : `${apiUrl}${product.image_url}`
    : undefined

  return (
    <TableRow
      hover
      sx={{
        bgcolor: TABLE_UI.white,
        '&:last-child td': { borderBottom: 0 },
        '&:hover': { bgcolor: '#FAFBFB' },
      }}
    >
      <TableCell>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <ProductThumbnail src={imgSrc} alt={product.name_fr} size={40} priority={priority} />
          <Box sx={{ minWidth: 0 }}>
            <Typography
              variant="body2"
              sx={{ fontWeight: 600, color: TABLE_UI.textPrimary, lineHeight: 1.3 }}
              noWrap
            >
              {product.name_fr}
            </Typography>
            {product.name_ar && (
              <Typography
                variant="caption"
                sx={{ color: TABLE_UI.textSecondary, display: 'block', lineHeight: 1.3 }}
                noWrap
              >
                {product.name_ar}
              </Typography>
            )}
          </Box>
        </Box>
      </TableCell>

      <TableCell>
        <Typography variant="body2" sx={{ color: TABLE_UI.textSecondary, fontSize: '0.85rem' }}>
          {product.category_name || '—'}
        </Typography>
      </TableCell>

      <TableCell align="right">
        <Typography variant="body2" sx={{ color: TABLE_UI.textSecondary, fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
          {product.purchase_price} DH
        </Typography>
      </TableCell>

      <TableCell align="right">
        <Typography
          variant="body2"
          sx={{ fontWeight: 600, color: TABLE_UI.green, fontSize: '0.85rem', whiteSpace: 'nowrap' }}
        >
          {product.selling_price} DH / kg
        </Typography>
      </TableCell>

      <TableCell align="right">
        <Box>
          <Typography
            variant="body2"
            sx={{ fontWeight: 600, color: TABLE_UI.textPrimary, fontSize: '0.85rem', whiteSpace: 'nowrap' }}
          >
            {Number(product.quantity).toFixed(2)} kg
          </Typography>
          {boxes !== null && (
            <Typography
              variant="caption"
              sx={{ color: TABLE_UI.textSecondary, display: 'block', whiteSpace: 'nowrap' }}
            >
              {boxes} caisses
            </Typography>
          )}
        </Box>
      </TableCell>

      <TableCell align="center">{renderStockBadge(product.stock_status)}</TableCell>

      <TableCell align="center">
        <Chip
          label={product.is_visible ? 'Oui' : 'Non'}
          size="small"
          sx={{
            height: 24,
            bgcolor: product.is_visible ? TABLE_UI.lightGreen : '#F1F5F9',
            color: product.is_visible ? TABLE_UI.green : '#64748B',
            fontWeight: 600,
            fontSize: '0.74rem',
            borderRadius: '999px',
            '& .MuiChip-label': { px: 1.25 },
          }}
        />
      </TableCell>

      <TableCell align="center">
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          <Tooltip title="Modifier">
            <IconButton
              size="small"
              onClick={() => onEdit(product)}
              aria-label={`Modifier ${product.name_fr}`}
              sx={{
                width: 32,
                height: 32,
                borderRadius: '8px',
                color: TABLE_UI.green,
                '&:hover': { bgcolor: TABLE_UI.lightGreen },
              }}
            >
              <Pencil size={15} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Supprimer">
            <IconButton
              size="small"
              onClick={() => onDelete(product)}
              aria-label={`Supprimer ${product.name_fr}`}
              sx={{
                width: 32,
                height: 32,
                borderRadius: '8px',
                color: '#C62828',
                '&:hover': { bgcolor: '#FDECEC' },
              }}
            >
              <Trash2 size={15} />
            </IconButton>
          </Tooltip>
        </Box>
      </TableCell>
    </TableRow>
  )
})

const ProductMobileCard: React.FC<RowProps> = memo(({ product, apiUrl, priority, onEdit, onDelete }) => {
  const hasBoxes = Number(product.kg_per_unit || 0) > 0
  const boxes = hasBoxes ? (Number(product.quantity) / Number(product.kg_per_unit)).toFixed(2) : null
  const imgSrc = product.image_url
    ? product.image_url.startsWith('http')
      ? product.image_url
      : `${apiUrl}${product.image_url}`
    : undefined

  return (
    <Card
      elevation={0}
      sx={{
        bgcolor: TABLE_UI.white,
        border: `1px solid ${TABLE_UI.border}`,
        borderRadius: '14px',
        p: 1.75,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.25 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0, flex: 1 }}>
          <ProductThumbnail src={imgSrc} alt={product.name_fr} size={42} priority={priority} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: TABLE_UI.textPrimary }} noWrap>
              {product.name_fr}
            </Typography>
            {product.name_ar && (
              <Typography variant="caption" sx={{ color: TABLE_UI.textSecondary, display: 'block' }} noWrap>
                {product.name_ar}
              </Typography>
            )}
            <Typography variant="caption" sx={{ color: TABLE_UI.textSecondary }}>
              {product.category_name || '—'}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, flexShrink: 0 }}>
          <IconButton
            size="small"
            onClick={() => onEdit(product)}
            aria-label={`Modifier ${product.name_fr}`}
            sx={{ width: 32, height: 32, borderRadius: '8px', color: TABLE_UI.green }}
          >
            <Pencil size={15} />
          </IconButton>
          <IconButton
            size="small"
            onClick={() => onDelete(product)}
            aria-label={`Supprimer ${product.name_fr}`}
            sx={{ width: 32, height: 32, borderRadius: '8px', color: '#C62828' }}
          >
            <Trash2 size={15} />
          </IconButton>
        </Box>
      </Box>

      <Box
        sx={{
          mt: 1.5,
          pt: 1.25,
          borderTop: `1px solid ${TABLE_UI.border}`,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 1,
        }}
      >
        <Box>
          <Typography variant="caption" sx={{ color: TABLE_UI.textSecondary, display: 'block' }}>
            Achat
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 500, color: TABLE_UI.textPrimary, fontSize: '0.82rem' }}>
            {product.purchase_price} DH
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" sx={{ color: TABLE_UI.textSecondary, display: 'block' }}>
            Vente
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600, color: TABLE_UI.green, fontSize: '0.82rem' }}>
            {product.selling_price} DH/kg
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" sx={{ color: TABLE_UI.textSecondary, display: 'block' }}>
            Stock
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600, color: TABLE_UI.textPrimary, fontSize: '0.82rem' }}>
            {Number(product.quantity).toFixed(2)} kg
          </Typography>
          {boxes !== null && (
            <Typography variant="caption" sx={{ color: TABLE_UI.textSecondary, display: 'block' }}>
              {boxes} caisses
            </Typography>
          )}
        </Box>
      </Box>

      <Box sx={{ mt: 1.25, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        {renderStockBadge(product.stock_status)}
        <Chip
          label={product.is_visible ? 'Visible' : 'Masqué'}
          size="small"
          sx={{
            height: 24,
            bgcolor: product.is_visible ? TABLE_UI.lightGreen : '#F1F5F9',
            color: product.is_visible ? TABLE_UI.green : '#64748B',
            fontWeight: 600,
            fontSize: '0.74rem',
            borderRadius: '999px',
          }}
        />
      </Box>
    </Card>
  )
})

const ProductsTable: React.FC<ProductsTableProps> = ({
  products,
  isLoading,
  isFetching = false,
  apiUrl,
  onEdit,
  onDelete,
}) => {
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(25)
  const [mobilePage, setMobilePage] = useState(1)
  const itemsPerPage = 6

  useEffect(() => {
    setPage(0)
    setMobilePage(1)
  }, [products.length])

  const paginatedProducts = useMemo(() => {
    const start = page * rowsPerPage
    return products.slice(start, start + rowsPerPage)
  }, [products, page, rowsPerPage])

  const paginatedMobileProducts = useMemo(() => {
    const start = (mobilePage - 1) * itemsPerPage
    const end = start + itemsPerPage
    return products.slice(start, end)
  }, [products, mobilePage, itemsPerPage])

  const totalMobilePages = Math.ceil(products.length / itemsPerPage)

  const showSkeleton = isLoading && products.length === 0

  return (
    <>
      {/* Desktop & Tablet SaaS Table */}
      <TableContainer
        component={Paper}
        elevation={0}
        sx={{
          bgcolor: TABLE_UI.white,
          border: `1px solid ${TABLE_UI.border}`,
          borderRadius: '14px',
          boxShadow: '0 1px 3px rgba(16, 24, 40, 0.04)',
          width: '100%',
          overflowX: 'auto',
          display: { xs: 'none', md: 'block' },
          position: 'relative',
        }}
      >
        {isFetching && !showSkeleton && (
          <LinearProgress
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 2,
              bgcolor: TABLE_UI.lightGreen,
              '& .MuiLinearProgress-bar': { bgcolor: TABLE_UI.green },
            }}
          />
        )}

        <Table
          sx={{
            width: '100%',
            '& .MuiTableCell-root': {
              px: { md: 2, lg: 2.5 },
              py: 1.65,
              borderBottom: `1px solid ${TABLE_UI.border}`,
              verticalAlign: 'middle',
            },
            '& .MuiTableCell-head': {
              bgcolor: TABLE_UI.bg,
              color: TABLE_UI.textSecondary,
              fontSize: '0.75rem',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              py: 1.45,
              whiteSpace: 'nowrap',
            },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell>Produit</TableCell>
              <TableCell>Catégorie</TableCell>
              <TableCell align="right">Prix achat</TableCell>
              <TableCell align="right">Prix vente</TableCell>
              <TableCell align="right">Stock</TableCell>
              <TableCell align="center">Statut</TableCell>
              <TableCell align="center">Visible</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {showSkeleton ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <TableRow key={`skeleton-${idx}`}>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Skeleton variant="circular" width={40} height={40} />
                      <Box sx={{ flex: 1 }}>
                        <Skeleton variant="text" width="60%" height={18} />
                        <Skeleton variant="text" width="38%" height={14} />
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell><Skeleton variant="text" width={80} /></TableCell>
                  <TableCell align="right"><Skeleton variant="text" width={54} sx={{ ml: 'auto' }} /></TableCell>
                  <TableCell align="right"><Skeleton variant="text" width={68} sx={{ ml: 'auto' }} /></TableCell>
                  <TableCell align="right"><Skeleton variant="text" width={60} sx={{ ml: 'auto' }} /></TableCell>
                  <TableCell align="center"><Skeleton variant="rounded" width={74} height={24} sx={{ mx: 'auto', borderRadius: '999px' }} /></TableCell>
                  <TableCell align="center"><Skeleton variant="rounded" width={44} height={24} sx={{ mx: 'auto', borderRadius: '999px' }} /></TableCell>
                  <TableCell align="center"><Skeleton variant="rounded" width={64} height={28} sx={{ mx: 'auto' }} /></TableCell>
                </TableRow>
              ))
            ) : (
              paginatedProducts.map((product, index) => (
                <ProductTableRow
                  key={product.id}
                  product={product}
                  apiUrl={apiUrl}
                  priority={page === 0 && index < 8}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))
            )}

            {products.length === 0 && !isLoading && (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 5, color: TABLE_UI.textSecondary }}>
                  Aucun produit trouvé
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        {products.length > 25 && (
          <TablePagination
            component="div"
            count={products.length}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10))
              setPage(0)
            }}
            rowsPerPageOptions={[25, 50, 100]}
            labelRowsPerPage="Lignes par page :"
            sx={{ borderTop: `1px solid ${TABLE_UI.border}`, color: TABLE_UI.textSecondary }}
          />
        )}
      </TableContainer>

      {/* Mobile Card View */}
      <Box sx={{ display: { xs: 'flex', md: 'none' }, flexDirection: 'column', gap: 1.25 }}>
        {showSkeleton ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <Card
              key={`m-skeleton-${idx}`}
              elevation={0}
              sx={{
                bgcolor: TABLE_UI.white,
                border: `1px solid ${TABLE_UI.border}`,
                borderRadius: '14px',
                p: 1.75,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <Skeleton variant="circular" width={42} height={42} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" width="55%" height={18} />
                  <Skeleton variant="text" width="35%" height={14} />
                </Box>
              </Box>
            </Card>
          ))
        ) : products.length === 0 && !isLoading ? (
          <Card
            elevation={0}
            sx={{
              bgcolor: TABLE_UI.white,
              border: `1px solid ${TABLE_UI.border}`,
              borderRadius: '14px',
              p: 4,
              textAlign: 'center',
              color: TABLE_UI.textSecondary,
            }}
          >
            Aucun produit trouvé
          </Card>
        ) : (
          paginatedMobileProducts.map((product, index) => (
            <ProductMobileCard
              key={product.id}
              product={product}
              apiUrl={apiUrl}
              priority={mobilePage === 1 && index < 6}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))
        )}
      </Box>

      {/* Mobile Pagination */}
      <MobilePagination
        currentPage={mobilePage}
        totalPages={totalMobilePages}
        onPageChange={setMobilePage}
        totalItems={products.length}
        itemsPerPage={itemsPerPage}
      />
    </>
  )
}

export default memo(ProductsTable)
