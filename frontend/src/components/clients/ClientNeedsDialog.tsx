import React, { useMemo, useState } from 'react'
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  ArrowDownUp,
  Check,
  Grid2X2,
  LayoutGrid,
  List as ListIcon,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { API_URL, categoriesApi, clientsApi, productsApi } from '../../services/api'
import { Category, ClientNeed, ClientNeedStatus, CommercialClient, Product } from '../../types'
import { useLiveSync } from '../../ws'
import { useAppSnackbar as useSnackbar } from '../notifications/ToastProvider'

const NEED_STATUS_CONFIG: Record<string, { label: string; color: 'warning' | 'info' | 'success' | 'error' | 'default' }> = {
  EN_ATTENTE_ACHAT: { label: 'En attente achat', color: 'warning' },
  ACHETE: { label: 'Acheté', color: 'info' },
  LIVRE: { label: 'Livré', color: 'success' },
  ANNULE: { label: 'Annulé', color: 'error' },
}

const getProductImageUrl = (imageUrl?: string | null): string | null => {
  if (!imageUrl) return null
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return imageUrl
  return `${API_URL}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`
}

interface SelectedNeedItem {
  product: Product
  quantity: number
  unit: string
  quantityKg: number
}

interface Props {
  client: CommercialClient | null
  onClose: () => void
  activityLabel: string
}

let catalogEndpointMissing = false

export const ClientNeedsDialog: React.FC<Props> = ({ client, onClose, activityLabel }) => {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const [search, setSearch] = useState('')
  const [needQtyDrafts, setNeedQtyDrafts] = useState<Record<number, string>>({})
  const [categoryFilter, setCategoryFilter] = useState('')
  const [availabilityFilter, setAvailabilityFilter] = useState('')
  const [sortBy, setSortBy] = useState<'name_asc' | 'stock_desc' | 'stock_asc' | 'price_asc'>('name_asc')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  // Per-card quantity stepper values as strings so direct typing works smoothly
  const [cardQuantities, setCardQuantities] = useState<Record<string, string>>({})
  const [cardUnits, setCardUnits] = useState<Record<string, string>>({})
  // Confirmed selected items in cart/selection
  const [selectedItems, setSelectedItems] = useState<Record<string, SelectedNeedItem>>({})
  const [confirmOpen, setConfirmOpen] = useState(false)

  const { data: catalogData, isLoading: catalogLoading, refetch: refetchCatalog } = useQuery({
    queryKey: ['clients-products-catalog'],
    queryFn: async () => {
      if (!catalogEndpointMissing) {
        try {
          const res = await clientsApi.productsCatalog()
          return res.data
        } catch (err: any) {
          if (err?.response?.status === 404) {
            catalogEndpointMissing = true
          }
        }
      }
      const [prodRes, catRes] = await Promise.all([
        productsApi.list({ limit: 500 }),
        categoriesApi.listAll().catch(() => ({ data: [] })),
      ])
      const cats = Array.isArray(catRes.data) ? catRes.data : catRes.data?.categories || []
      return {
        products: prodRes.data?.products || [],
        categories: cats,
      }
    },
    enabled: Boolean(client),
  })

  useLiveSync(['products', 'stock'], () => {
    queryClient.invalidateQueries({ queryKey: ['clients-products-catalog'] })
    refetchCatalog()
  })

  const products: Product[] = catalogData?.products || []
  const categories: Category[] = catalogData?.categories || []

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = products.filter((p) => {
      if (q && !p.name_fr.toLowerCase().includes(q) && !(p.name_ar || '').toLowerCase().includes(q)) {
        return false
      }
      if (categoryFilter && p.category_id !== categoryFilter) {
        return false
      }
      if (availabilityFilter && p.stock_status !== availabilityFilter) {
        return false
      }
      return true
    })

    return list.slice().sort((a, b) => {
      if (sortBy === 'stock_desc') return (b.quantity || 0) - (a.quantity || 0)
      if (sortBy === 'stock_asc') return (a.quantity || 0) - (b.quantity || 0)
      if (sortBy === 'price_asc') return (a.selling_price || 0) - (b.selling_price || 0)
      return a.name_fr.localeCompare(b.name_fr, 'fr')
    })
  }, [products, search, categoryFilter, availabilityFilter, sortBy])

  const addBatchMutation = useMutation({
    mutationFn: async ({ clientId, items }: { clientId: string; items: object[] }) => {
      try {
        return await clientsApi.addNeedsBatch(clientId, items)
      } catch (err: any) {
        const status = err?.response?.status
        if (status === 404 || status === 405) {
          let lastRes: any = null
          for (const item of items) {
            lastRes = await clientsApi.addNeed(clientId, item)
          }
          return lastRes
        }
        throw err
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['clients-products-catalog'] })
      setSelectedItems({})
      setCardQuantities({})
      setCardUnits({})
      setConfirmOpen(false)
      enqueueSnackbar('Besoins du jour enregistrés avec succès', { variant: 'success' })
    },
    onError: (err: any) =>
      enqueueSnackbar(err.response?.data?.detail || 'Erreur lors de l’enregistrement', { variant: 'error' }),
  })

  const updateNeedMutation = useMutation({
    mutationFn: ({ clientId, needId, data }: { clientId: string; needId: string; data: object }) =>
      clientsApi.updateNeed(clientId, needId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['clients-products-catalog'] })
      queryClient.invalidateQueries({ queryKey: ['products'] })
      queryClient.invalidateQueries({ queryKey: ['admin-products'] })
      queryClient.invalidateQueries({ queryKey: ['stock-overview'] })
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      enqueueSnackbar('Besoin mis à jour', { variant: 'success' })
    },
    onError: (err: any) =>
      enqueueSnackbar(err.response?.data?.detail || 'Erreur lors de la mise à jour', { variant: 'error' }),
  })

  const deleteNeedMutation = useMutation({
    mutationFn: ({ clientId, needId }: { clientId: string; needId: string }) =>
      clientsApi.deleteNeed(clientId, needId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      enqueueSnackbar('Besoin supprimé', { variant: 'info' })
    },
    onError: (err: any) =>
      enqueueSnackbar(err.response?.data?.detail || 'Erreur', { variant: 'error' }),
  })

  const getCardQtyInput = (product: Product): string => {
    const raw = cardQuantities[product.id]
    if (raw !== undefined) return raw
    return '1'
  }

  const getCardQty = (product: Product): number => {
    const raw = getCardQtyInput(product).replace(',', '.')
    const parsed = parseFloat(raw)
    if (isNaN(parsed) || parsed <= 0) return 0
    return parsed
  }

  // Pour les produits vendus en caisse, le commercial peut saisir en kg ou en caisse.
  // Le backend reçoit toujours la quantité normalisée en kg.
  const getCardUnit = (product: Product): string =>
    cardUnits[product.id] || 'kg'

  const getKgPerUnit = (product: Product): number => {
    const factor = Number((product as any).kg_per_unit ?? 1)
    return Number.isFinite(factor) && factor > 0 ? factor : 1
  }

  const getQuantityKg = (product: Product, quantity = getCardQty(product), unit = getCardUnit(product)): number =>
    Number((quantity * (unit === 'caisse' ? getKgPerUnit(product) : 1)).toFixed(3))

  const handleQtyTextChange = (product: Product, rawValue: string) => {
    const normalized = rawValue.replace(',', '.')
    if (normalized === '' || /^\d*\.?\d*$/.test(normalized)) {
      setCardQuantities((prev) => ({ ...prev, [product.id]: normalized }))
    }
  }

  const handleQtyBlur = (product: Product) => {
    const parsed = getCardQty(product)
    if (parsed <= 0) {
      setCardQuantities((prev) => ({ ...prev, [product.id]: '1' }))
      return
    }
  }

  const updateCardQty = (product: Product, next: number) => {
    if (isNaN(next) || next <= 0) {
      setCardQuantities((prev) => ({ ...prev, [product.id]: '0.5' }))
      return
    }
    setCardQuantities((prev) => ({ ...prev, [product.id]: String(Number(next.toFixed(2))) }))
  }

  const handleAddProduct = (product: Product) => {
    const qty = getCardQty(product)
    if (qty <= 0) {
      enqueueSnackbar(`Quantité invalide pour ${product.name_fr}`, { variant: 'error' })
      return
    }
    const unit = getCardUnit(product)
    const quantityKg = getQuantityKg(product, qty, unit)
    setSelectedItems((prev) => ({
      ...prev,
      [product.id]: { product, quantity: qty, unit, quantityKg },
    }))
    const needsProcurement = quantityKg > (product.quantity || 0)
    enqueueSnackbar(
      needsProcurement
        ? `${qty} ${unit} (${quantityKg} kg) de ${product.name_fr} ajouté(s) (à approvisionner)`
        : `${qty} ${unit} de ${product.name_fr} ajouté(s)`,
      { variant: 'success' }
    )
  }

  const handleRemoveSelected = (productId: string) => {
    setSelectedItems((prev) => {
      const next = { ...prev }
      delete next[productId]
      return next
    })
  }

  const selectedList = useMemo(() => Object.values(selectedItems), [selectedItems])

  const summary = useMemo(() => {
    let totalQtyKg = 0
    let totalValue = 0
    for (const item of selectedList) {
      const sellingPrice = Number(item.product.selling_price) || 0
      // selling_price is always expressed per kg in the new product model.
      const pricePerKg = sellingPrice
      totalQtyKg += item.quantityKg
      totalValue += item.quantityKg * pricePerKg
    }
    return {
      count: selectedList.length,
      totalQty: Number(totalQtyKg.toFixed(2)),
      totalValue: Number(totalValue.toFixed(2)),
    }
  }, [selectedList])

  const handleValidateSubmit = () => {
    if (!client || selectedList.length === 0) return
    addBatchMutation.mutate({
      clientId: client.id,
      items: selectedList.map((d) => ({
        product_id: d.product.id,
        produit: d.product.name_fr,
        quantite_kg: d.quantityKg,
        unit: 'kg',
        quantity_requested: d.quantity,
        unit_requested: d.unit,
        kg_per_unit_snapshot: getKgPerUnit(d.product),
        status: 'EN_ATTENTE_ACHAT',
      })),
    })
  }

  const handleCloseMain = () => {
    setSelectedItems({})
    setCardQuantities({})
    setCardUnits({})
    setConfirmOpen(false)
    setSearch('')
    setCategoryFilter('')
    setAvailabilityFilter('')
    onClose()
  }

  if (!client) return null

  return (
    <>
      <Dialog
        open={Boolean(client)}
        onClose={handleCloseMain}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: '16px',
            bgcolor: '#F4F7F5',
            boxShadow: '0 24px 60px rgba(23, 75, 50, 0.20)',
            overflow: 'hidden',
            maxHeight: '92vh',
          },
        }}
      >
        {/* Clean Modal Header */}
        <DialogTitle
          sx={{
            px: { xs: 2, sm: 3 },
            py: 2,
            bgcolor: '#FFFFFF',
            borderBottom: '1px solid #E3EAE5',
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
              <Avatar
                sx={{
                  bgcolor: '#174B32',
                  color: '#FFFFFF',
                  width: 44,
                  height: 44,
                  fontWeight: 700,
                  fontSize: '1.05rem',
                  flexShrink: 0,
                }}
              >
                {client.name.charAt(0).toUpperCase()}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2, color: '#192B21' }} noWrap>
                  {client.name}
                </Typography>
                <Typography variant="caption" sx={{ color: '#78847C', fontWeight: 500 }}>
                  {activityLabel}
                  {client.quartier ? ` • ${client.quartier}` : ''}
                  {client.city ? ` (${client.city})` : ''}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2.5 }, flexShrink: 0 }}>
              <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 2, color: '#78847C', fontSize: '0.8rem' }}>
                {client.phone && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                    <Phone size={14} />
                    <span>{client.phone}</span>
                  </Box>
                )}
                {(client.address || client.quartier) && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                    <MapPin size={14} />
                    <span>{client.address || client.quartier}</span>
                  </Box>
                )}
              </Box>
              <Tooltip title="Fermer">
                <IconButton
                  onClick={handleCloseMain}
                  aria-label="Fermer"
                  size="small"
                  sx={{
                    bgcolor: '#F4F7F5',
                    color: '#192B21',
                    '&:hover': { bgcolor: '#E8F5E9', color: '#174B32' },
                  }}
                >
                  <X size={18} />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        </DialogTitle>

        {/* Scrollable Content */}
        <DialogContent sx={{ px: { xs: 2, sm: 3 }, py: 2.5, bgcolor: '#F4F7F5' }}>
          {/* Existing Saved Needs at Top */}
          {(client.needs?.length || 0) > 0 && (
            <Paper
              elevation={0}
              sx={{
                mb: 3,
                borderRadius: '12px',
                border: '1px solid #E3EAE5',
                bgcolor: '#FFFFFF',
                overflow: 'hidden',
              }}
            >
              <Box sx={{ px: 2, py: 1.25, borderBottom: '1px solid #E3EAE5', bgcolor: '#FAFCFA' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#174B32' }}>
                  Besoins enregistrés ({client.needs?.length || 0})
                </Typography>
              </Box>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Produit</TableCell>
                      <TableCell align="right">Quantité</TableCell>
                      <TableCell align="center">Statut</TableCell>
                      <TableCell align="center">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(client.needs || []).map((need: ClientNeed) => {
                      const statusCfg = NEED_STATUS_CONFIG[need.status] || { label: need.status, color: 'default' as const }
                      const unitLabel = need.unit || 'kg'
                      const matchedProduct = products.find((p) =>
                        (need as any).product_id ? p.id === (need as any).product_id : p.name === need.produit
                      )
                      const kgPerUnit = Number(
                        (need as any).kg_per_unit_snapshot || (matchedProduct as any)?.kg_per_unit || 0
                      )
                      const draftVal = needQtyDrafts[need.id]
                      const currentQty =
                        draftVal !== undefined && !isNaN(parseFloat(draftVal))
                          ? parseFloat(draftVal)
                          : Number(need.quantite_kg || 0)
                      const requestedUnit = ((need as any).unit_requested || need.unit || 'kg').toLowerCase()
                      const showBoxEquivalent = requestedUnit === 'caisse' && kgPerUnit > 0
                      const equivalentBoxes = showBoxEquivalent ? currentQty / kgPerUnit : 0
                      const boxLabel = equivalentBoxes === 1 ? 'caisse' : 'caisses'
                      return (
                        <TableRow key={need.id} hover>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 600, color: '#192B21' }}>
                              {need.produit}
                            </Typography>
                            {showBoxEquivalent && (
                              <Typography variant="caption" sx={{ color: '#78847C', display: 'block', mt: 0.25 }}>
                                Équivalent : {equivalentBoxes.toFixed(2)} {boxLabel}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell align="right">
                            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
                              <TextField
                                size="small"
                                type="number"
                                defaultValue={need.quantite_kg}
                                inputProps={{ min: 0.1, step: 'any', style: { textAlign: 'right', width: 65 } }}
                                onChange={(e) =>
                                  setNeedQtyDrafts((prev) => ({ ...prev, [need.id]: e.target.value }))
                                }
                                onBlur={(e) => {
                                  const nextQty = parseFloat(e.target.value)
                                  if (!isNaN(nextQty) && nextQty > 0 && nextQty !== need.quantite_kg) {
                                    updateNeedMutation.mutate({
                                      clientId: client.id,
                                      needId: need.id,
                                      data: { quantite_kg: nextQty },
                                    })
                                  }
                                }}
                              />
                              <Typography variant="caption" sx={{ color: '#78847C' }}>
                                {unitLabel}
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell align="center">
                            <FormControl size="small" sx={{ minWidth: 150 }}>
                              <Select
                                value={need.status}
                                onChange={(e) =>
                                  updateNeedMutation.mutate({
                                    clientId: client.id,
                                    needId: need.id,
                                    data: { status: e.target.value as ClientNeedStatus },
                                  })
                                }
                                renderValue={(val) => (
                                  <Chip label={NEED_STATUS_CONFIG[val]?.label || val} size="small" color={statusCfg.color} />
                                )}
                              >
                                {Object.entries(NEED_STATUS_CONFIG).map(([key, cfg]) => (
                                  <MenuItem key={key} value={key}>
                                    {cfg.label}
                                  </MenuItem>
                                ))}
                              </Select>
                            </FormControl>
                          </TableCell>
                          <TableCell align="center">
                            <Tooltip title="Supprimer">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() =>
                                  deleteNeedMutation.mutate({
                                    clientId: client.id,
                                    needId: need.id,
                                  })
                                }
                              >
                                <Trash2 size={15} />
                              </IconButton>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          )}

          {/* Title & Description */}
          <Box sx={{ mb: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 800, color: '#174B32', lineHeight: 1.25 }}>
              Ajouter des produits aux besoins
            </Typography>
            <Typography variant="body2" sx={{ color: '#78847C', mt: 0.25 }}>
              Sélectionnez les produits et les quantités souhaitées.
            </Typography>
          </Box>

          {/* Search & Filter Toolbar */}
          <Paper
            elevation={0}
            sx={{
              p: 1.5,
              mb: 2.5,
              borderRadius: '12px',
              bgcolor: '#FFFFFF',
              border: '1px solid #E3EAE5',
            }}
          >
            <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', alignItems: 'center' }}>
              <TextField
                size="small"
                placeholder="Rechercher un produit..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ flex: { sm: 2 }, width: { xs: '100%', sm: 'auto' }, minWidth: { sm: 200 } }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} color="#78847C" />
                    </InputAdornment>
                  ),
                }}
              />

              <FormControl size="small" sx={{ minWidth: 155 }}>
                <InputLabel>Catégorie</InputLabel>
                <Select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  label="Catégorie"
                  startAdornment={<Grid2X2 size={15} color="#78847C" style={{ marginRight: 6 }} />}
                >
                  <MenuItem value="">Toutes</MenuItem>
                  {categories.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      {c.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 165 }}>
                <InputLabel>Disponibilité</InputLabel>
                <Select
                  value={availabilityFilter}
                  onChange={(e) => setAvailabilityFilter(e.target.value)}
                  label="Disponibilité"
                  startAdornment={<Package size={15} color="#78847C" style={{ marginRight: 6 }} />}
                >
                  <MenuItem value="">Tous</MenuItem>
                  <MenuItem value="en_stock">Stock disponible</MenuItem>
                  <MenuItem value="faible">Stock faible</MenuItem>
                  <MenuItem value="rupture">Rupture de stock</MenuItem>
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 175 }}>
                <InputLabel>Trier</InputLabel>
                <Select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  label="Trier"
                  startAdornment={<ArrowDownUp size={15} color="#78847C" style={{ marginRight: 6 }} />}
                >
                  <MenuItem value="name_asc">Nom (A → Z)</MenuItem>
                  <MenuItem value="stock_desc">Stock (décroissant)</MenuItem>
                  <MenuItem value="stock_asc">Stock (croissant)</MenuItem>
                  <MenuItem value="price_asc">Prix (croissant)</MenuItem>
                </Select>
              </FormControl>

              <ToggleButtonGroup
                size="small"
                value={viewMode}
                exclusive
                onChange={(_, val) => val && setViewMode(val)}
                aria-label="Mode d'affichage"
              >
                <ToggleButton value="grid" aria-label="Vue grille">
                  <LayoutGrid size={16} />
                </ToggleButton>
                <ToggleButton value="list" aria-label="Vue liste">
                  <ListIcon size={16} />
                </ToggleButton>
              </ToggleButtonGroup>
            </Box>
          </Paper>

          {/* Selected Products Chips Bar (if any) */}
          {selectedList.length > 0 && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 2 }}>
              {selectedList.map((item) => (
                <Chip
                  key={item.product.id}
                  label={`${item.product.name_fr} : ${item.quantity} ${item.unit} (${item.quantityKg} kg)`}
                  onDelete={() => handleRemoveSelected(item.product.id)}
                  size="small"
                  sx={{
                    bgcolor: '#E8F5E9',
                    color: '#174B32',
                    fontWeight: 700,
                    border: '1px solid rgba(33, 140, 53, 0.28)',
                  }}
                />
              ))}
            </Box>
          )}

          {/* Product Grid / List */}
          {catalogLoading ? (
            <Grid container spacing={2}>
              {Array.from({ length: 8 }).map((_, idx) => (
                <Grid item xs={12} sm={6} md={4} lg={3} key={idx}>
                  <Skeleton variant="rounded" height={290} sx={{ borderRadius: '14px' }} />
                </Grid>
              ))}
            </Grid>
          ) : viewMode === 'grid' ? (
            <Grid container spacing={2}>
              {filteredProducts.map((product) => {
                const imgUrl = getProductImageUrl(product.image_url)
                const isOut = product.quantity <= 0 || product.stock_status === 'rupture'
                const isLow = product.stock_status === 'faible'
                const currentQty = getCardQty(product)
                const isSelected = Boolean(selectedItems[product.id])

                return (
                  <Grid item xs={12} sm={6} md={4} lg={3} key={product.id}>
                    <Card
                      elevation={0}
                      sx={{
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        borderRadius: '14px',
                        bgcolor: '#FFFFFF',
                        border: isSelected ? '1.5px solid #218C35' : '1px solid #E3EAE5',
                        boxShadow: '0 4px 14px rgba(23, 75, 50, 0.05)',
                        transition: 'transform 0.22s ease, box-shadow 0.22s ease',
                        '&:hover': {
                          transform: 'translateY(-4px)',
                          boxShadow: '0 14px 28px rgba(23, 75, 50, 0.12)',
                          '& .dfl-prod-img': {
                            transform: 'scale(1.06)',
                          },
                        },
                      }}
                    >
                      <Box
                        sx={{
                          height: 150,
                          bgcolor: '#FAFCFA',
                          borderBottom: '1px solid #F0F4F1',
                          borderTopLeftRadius: '14px',
                          borderTopRightRadius: '14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          position: 'relative',
                          overflow: 'hidden',
                          p: 1.75,
                        }}
                      >
                        {imgUrl ? (
                          <Box
                            component="img"
                            src={imgUrl}
                            alt={product.name_fr}
                            className="dfl-prod-img"
                            sx={{
                              maxHeight: '100%',
                              maxWidth: '100%',
                              objectFit: 'contain',
                              transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
                            }}
                          />
                        ) : (
                          <Package size={42} color="#9FB3A6" />
                        )}
                        {product.category_name && (
                          <Chip
                            label={product.category_name}
                            size="small"
                            sx={{
                              position: 'absolute',
                              top: 10,
                              left: 10,
                              bgcolor: 'rgba(255, 255, 255, 0.94)',
                              color: '#174B32',
                              fontWeight: 700,
                              fontSize: '0.68rem',
                              border: '1px solid #E3EAE5',
                            }}
                          />
                        )}
                      </Box>

                      <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 1.75 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, mb: 0.4 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#192B21', lineHeight: 1.3 }}>
                            {product.name_fr}
                          </Typography>
                          {typeof product.selling_price === 'number' && (
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#218C35', whiteSpace: 'nowrap' }}>
                              {product.selling_price.toFixed(2)} DH / kg
                            </Typography>
                          )}
                        </Box>

                        <Typography variant="caption" sx={{ color: '#78847C', mb: 1 }}>
                          Unité principale : <strong>kg</strong>
                        </Typography>

                        {/* Stock Indicator */}
                        <Box sx={{ mb: 1.5 }}>
                          {isOut ? (
                            <Chip
                              label={`Rupture de stock : 0 ${'kg'}`}
                              size="small"
                              sx={{ bgcolor: '#FEE2E2', color: '#B91C1C', fontWeight: 700, fontSize: '0.7rem' }}
                            />
                          ) : isLow ? (
                            <Chip
                              label={`Stock faible : ${product.quantity} ${'kg'}`}
                              size="small"
                              sx={{ bgcolor: '#FFF4E5', color: '#B45309', fontWeight: 700, fontSize: '0.7rem' }}
                            />
                          ) : (
                            <Chip
                              label={`Stock disponible : ${product.quantity} ${'kg'}`}
                              size="small"
                              sx={{ bgcolor: '#E8F5E9', color: '#174B32', fontWeight: 700, fontSize: '0.7rem' }}
                            />
                          )}
                        </Box>
                        {Number((product as any).kg_per_unit || 0) > 0 && (
                          <Typography variant="caption" sx={{ color: '#78847C', mb: 1, display: 'block' }}>
                            Équivalent : {(Number(product.quantity || 0) / Number((product as any).kg_per_unit)).toFixed(2)} caisses
                          </Typography>
                        )}

                        {Number((product as any).kg_per_unit || 0) > 0 && (
                          <FormControl size="small" fullWidth sx={{ mb: 1 }}>
                            <InputLabel>Unité demandée</InputLabel>
                            <Select
                              value={getCardUnit(product)}
                              label="Unité demandée"
                              onChange={(e) => setCardUnits((prev) => ({ ...prev, [product.id]: e.target.value }))}
                            >
                              <MenuItem value="kg">Kilogramme (kg)</MenuItem>
                              <MenuItem value="caisse">Caisse ({getKgPerUnit(product)} kg)</MenuItem>
                            </Select>
                          </FormControl>
                        )}

                        {/* Quantity Stepper */}
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            border: '1px solid #E3EAE5',
                            borderRadius: '10px',
                            px: 0.75,
                            py: 0.35,
                            mb: 1.25,
                            bgcolor: '#FFFFFF',
                            mt: 'auto',
                          }}
                        >
                          <IconButton
                            size="small"
                            disabled={currentQty <= 0.5}
                            onClick={() => updateCardQty(product, currentQty - 1)}
                            aria-label="Diminuer la quantité"
                            sx={{ color: '#174B32' }}
                          >
                            <Minus size={15} />
                          </IconButton>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <TextField
                              variant="standard"
                              type="text"
                              value={getCardQtyInput(product)}
                              onChange={(e) => handleQtyTextChange(product, e.target.value)}
                              onBlur={() => handleQtyBlur(product)}
                              InputProps={{ disableUnderline: true }}
                              inputProps={{
                                inputMode: 'decimal',
                                style: { textAlign: 'center', width: 52, fontWeight: 700, fontSize: '0.88rem' },
                              }}
                            />
                            <Typography variant="caption" sx={{ color: '#78847C', fontWeight: 600 }}>
                              {getCardUnit(product)}
                            </Typography>
                          </Box>
                          <IconButton
                            size="small"
                            onClick={() => updateCardQty(product, currentQty + 1)}
                            aria-label="Augmenter la quantité"
                            sx={{ color: '#174B32' }}
                          >
                            <Plus size={15} />
                          </IconButton>
                        </Box>

                        <Button
                          fullWidth
                          variant="contained"
                          startIcon={isSelected ? <Check size={16} /> : <ShoppingCart size={16} />}
                          onClick={() => handleAddProduct(product)}
                          sx={{
                            borderRadius: '10px',
                            fontWeight: 700,
                            textTransform: 'none',
                            bgcolor: isSelected ? '#174B32' : '#218C35',
                            color: '#FFFFFF',
                            boxShadow: 'none',
                            '&:hover': {
                              bgcolor: '#174B32',
                            },
                          }}
                        >
                          {isSelected ? 'Mettre à jour' : isOut || currentQty > product.quantity ? 'Ajouter (à acheter)' : 'Ajouter'}
                        </Button>
                      </CardContent>
                    </Card>
                  </Grid>
                )
              })}
            </Grid>
          ) : (
            /* List View Mode */
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {filteredProducts.map((product) => {
                const imgUrl = getProductImageUrl(product.image_url)
                const isOut = product.quantity <= 0 || product.stock_status === 'rupture'
                const currentQty = getCardQty(product)
                const isSelected = Boolean(selectedItems[product.id])
                return (
                  <Paper
                    key={product.id}
                    elevation={0}
                    sx={{
                      p: 1.5,
                      borderRadius: '12px',
                      bgcolor: '#FFFFFF',
                      border: isSelected ? '1.5px solid #218C35' : '1px solid #E3EAE5',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 2,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, flex: 1 }}>
                      <Avatar
                        src={imgUrl || undefined}
                        variant="rounded"
                        sx={{ width: 56, height: 56, bgcolor: '#FAFCFA', border: '1px solid #E3EAE5' }}
                      >
                        <Package size={20} color="#78847C" />
                      </Avatar>
                      <Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#192B21' }}>
                          {product.name_fr}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#78847C', display: 'block' }}>
                          {product.category_name || 'Catalogue'} • Stock : <strong>{Number(product.quantity || 0).toFixed(2)} kg</strong>{Number((product as any).kg_per_unit || 0) > 0 ? ` • ${(Number(product.quantity || 0) / Number((product as any).kg_per_unit)).toFixed(2)} caisses` : ''}
                        </Typography>
                        {typeof product.selling_price === 'number' && (
                          <Typography variant="caption" sx={{ color: '#218C35', fontWeight: 700 }}>
                            {product.selling_price.toFixed(2)} DH / kg
                          </Typography>
                        )}
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      {Number((product as any).kg_per_unit || 0) > 0 && (
                        <FormControl size="small" sx={{ minWidth: 120 }}>
                          <Select
                            value={getCardUnit(product)}
                            onChange={(e) => setCardUnits((prev) => ({ ...prev, [product.id]: e.target.value }))}
                          >
                            <MenuItem value="kg">kg</MenuItem>
                            <MenuItem value="caisse">caisse</MenuItem>
                          </Select>
                        </FormControl>
                      )}
                      <Box sx={{ display: 'flex', alignItems: 'center', border: '1px solid #E3EAE5', borderRadius: '8px', px: 0.5 }}>
                        <IconButton size="small" disabled={currentQty <= 0.5} onClick={() => updateCardQty(product, currentQty - 1)}>
                          <Minus size={14} />
                        </IconButton>
                        <TextField
                          variant="standard"
                          type="text"
                          value={getCardQtyInput(product)}
                          onChange={(e) => handleQtyTextChange(product, e.target.value)}
                          onBlur={() => handleQtyBlur(product)}
                          InputProps={{ disableUnderline: true }}
                          inputProps={{
                            inputMode: 'decimal',
                            style: { textAlign: 'center', width: 48, fontWeight: 700, fontSize: '0.85rem' },
                          }}
                        />
                        <Typography variant="caption" sx={{ color: '#78847C', pr: 0.75, fontWeight: 600 }}>
                          {getCardUnit(product)}
                        </Typography>
                        <IconButton size="small" onClick={() => updateCardQty(product, currentQty + 1)}>
                          <Plus size={14} />
                        </IconButton>
                      </Box>
                      <Button
                        variant="contained"
                        size="small"
                        startIcon={<ShoppingCart size={15} />}
                        onClick={() => handleAddProduct(product)}
                        sx={{ bgcolor: isSelected ? '#174B32' : '#218C35', '&:hover': { bgcolor: '#174B32' } }}
                      >
                        {isSelected ? 'Mettre à jour' : isOut || currentQty > product.quantity ? 'Ajouter (à acheter)' : 'Ajouter'}
                      </Button>
                    </Box>
                  </Paper>
                )
              })}
            </Box>
          )}

          {!catalogLoading && filteredProducts.length === 0 && (
            <Paper elevation={0} sx={{ p: 4, textAlign: 'center', borderRadius: '12px', border: '1px solid #E3EAE5', bgcolor: '#FFFFFF' }}>
              <Typography variant="body2" sx={{ color: '#78847C' }}>
                Aucun produit ne correspond à votre recherche.
              </Typography>
            </Paper>
          )}
        </DialogContent>

        {/* Fixed Bottom Selection Bar */}
        <DialogActions
          sx={{
            px: { xs: 2, sm: 3 },
            py: 1.75,
            bgcolor: '#FFFFFF',
            borderTop: '1px solid #E3EAE5',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1.5,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                bgcolor: '#E8F5E9',
                color: '#174B32',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingCart size={18} />
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#192B21', lineHeight: 1.2 }}>
                {summary.count} produit{summary.count > 1 ? 's' : ''} sélectionné{summary.count > 1 ? 's' : ''}
              </Typography>
              <Typography variant="caption" sx={{ color: '#78847C' }}>
                Quantité totale : <strong>{summary.totalQty} kg</strong> • Valeur estimée : <strong>{summary.totalValue.toFixed(2)} DH</strong>
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Button onClick={handleCloseMain} sx={{ color: '#78847C', fontWeight: 600 }}>
              Annuler
            </Button>
            <Button
              variant="contained"
              disabled={summary.count === 0 || addBatchMutation.isPending}
              startIcon={<Check size={17} />}
              onClick={() => setConfirmOpen(true)}
              sx={{
                bgcolor: '#218C35',
                borderRadius: '10px',
                px: 2.5,
                py: 1,
                fontWeight: 700,
                boxShadow: '0 6px 16px rgba(33, 140, 53, 0.22)',
                '&:hover': { bgcolor: '#174B32' },
              }}
            >
              Valider les besoins
            </Button>
          </Box>
        </DialogActions>
      </Dialog>

      {/* Confirmation Dialog before saving */}
      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: '14px' } }}>
        <DialogTitle sx={{ fontWeight: 800, color: '#174B32' }}>
          Confirmer les besoins du jour
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: '#192B21', mb: 1.5 }}>
            Voulez-vous enregistrer <strong>{summary.count}</strong> produit{summary.count > 1 ? 's' : ''} pour{' '}
            <strong>{client.name}</strong> ?
          </Typography>
          <Divider sx={{ my: 1 }} />
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, mt: 1 }}>
            {selectedList.map((item) => (
              <Box key={item.product.id} sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2">{item.product.name_fr}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, color: '#218C35' }}>
                  {item.quantity} {item.unit} ({item.quantityKg} kg)
                </Typography>
              </Box>
            ))}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setConfirmOpen(false)}>Retour</Button>
          <Button
            variant="contained"
            disabled={addBatchMutation.isPending}
            onClick={handleValidateSubmit}
            sx={{ bgcolor: '#218C35', '&:hover': { bgcolor: '#174B32' } }}
          >
            {addBatchMutation.isPending ? 'Enregistrement...' : 'Confirmer'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
