import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  ListItemIcon,
  ListItemText,
  Menu,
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
  Tooltip,
  Typography,
} from '@mui/material'
import {
  ArrowUpDown,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Eye,
  Filter,
  MapPin,
  MoreHorizontal,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Truck,
  UserRound,
  XCircle,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'
import MobilePagination from '../../../components/pagination/MobilePagination'
import { useAuth } from '../../../contexts/AuthContext'
import { deliveriesApi, ordersApi } from '../../../services/api'
import { Order } from '../../../types'
import { useLiveSync } from '../../../ws'
import {
  OrderDetailModal,
  OrderStatusBadge,
  printOrderSlip,
} from '../../../components/orders/OrderDetailModal'
import { CreateOrderDialog } from '../../../components/orders/CreateOrderDialog'

const ORDER_STATUSES = [
  { value: 'en_attente', label: 'En attente' },
  { value: 'en_preparation', label: 'En préparation' },
  { value: 'en_livraison', label: 'En livraison' },
  { value: 'livree', label: 'Livrée' },
  { value: 'annulee', label: 'Annulée' },
]

const STATUS_TABS = [
  { value: '', label: 'Toutes', Icon: ClipboardList },
  { value: 'en_attente', label: 'En attente', Icon: Clock },
  { value: 'en_preparation', label: 'En préparation', Icon: Package },
  { value: 'en_livraison', label: 'En livraison', Icon: Truck },
  { value: 'livree', label: 'Livrées', Icon: CheckCircle2 },
  { value: 'annulee', label: 'Annulées', Icon: XCircle },
]

type SortOption = 'date_desc' | 'date_asc' | 'total_desc' | 'total_asc'

const OrdersPage: React.FC = () => {
  const { enqueueSnackbar } = useSnackbar()
  const { hasPermission } = useAuth()
  const queryClient = useQueryClient()

  const canUpdateOrder = hasPermission('orders', 'update')
  const canCreateOrder = hasPermission('orders', 'create')

  const [statusFilter, setStatusFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [cityFilter, setCityFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [livreurFilter, setLivreurFilter] = useState('')
  const [sortBy, setSortBy] = useState<SortOption>('date_desc')
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 6

  const [detailOrder, setDetailOrder] = useState<Order | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [assignDialog, setAssignDialog] = useState<{ open: boolean; orderId?: string }>({ open: false })
  const [selectedLivreur, setSelectedLivreur] = useState('')
  const [statusDialog, setStatusDialog] = useState<{ open: boolean; order?: Order }>({ open: false })
  const [menuState, setMenuState] = useState<{ anchorEl: HTMLElement | null; order: Order | null }>({
    anchorEl: null,
    order: null,
  })

  const [searchParams, setSearchParams] = useSearchParams()
  const detailOrderIdFromUrl = searchParams.get('detailOrderId')

  const { data: ordersData, isLoading, refetch: refetchOrders } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => ordersApi.list({ limit: 200 }).then((r) => r.data),
  })

  const { data: livreurs, refetch: refetchLivreurs } = useQuery({
    queryKey: ['livreurs'],
    queryFn: () => deliveriesApi.livreurs().then((r) => r.data),
  })

  useLiveSync(['orders', 'livraisons'], () => {
    queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
    queryClient.invalidateQueries({ queryKey: ['livreurs'] })
    refetchOrders()
    refetchLivreurs()
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      ordersApi.updateStatus(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      setStatusDialog({ open: false })
      enqueueSnackbar('Statut de la commande mis à jour', { variant: 'success' })
    },
    onError: (err: any) =>
      enqueueSnackbar(err.response?.data?.detail || 'Erreur lors de la mise à jour', { variant: 'error' }),
  })

  const assignMutation = useMutation({
    mutationFn: ({ orderId, livreurId }: { orderId: string; livreurId: string }) =>
      ordersApi.assignLivreur(orderId, livreurId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      setAssignDialog({ open: false })
      enqueueSnackbar('Livreur assigné avec succès', { variant: 'success' })
    },
    onError: (err: any) =>
      enqueueSnackbar(err.response?.data?.detail || 'Erreur lors de l’assignation', { variant: 'error' }),
  })

  const allOrders: Order[] = ordersData?.orders || []

  // Open order detail modal when navigating from notification
  useEffect(() => {
    if (detailOrderIdFromUrl && allOrders.length > 0) {
      const order = allOrders.find((o) => o.id === detailOrderIdFromUrl)
      if (order) {
        setDetailOrder(order)
        setSearchParams((prev) => {
          const newParams = new URLSearchParams(prev)
          newParams.delete('detailOrderId')
          return newParams
        })
      }
    }
  }, [detailOrderIdFromUrl, allOrders, setSearchParams])

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { '': allOrders.length }
    for (const o of allOrders) {
      counts[o.status] = (counts[o.status] || 0) + 1
    }
    return counts
  }, [allOrders])

  const availableCities = useMemo(() => {
    return Array.from(new Set(allOrders.map((o) => o.delivery_city).filter(Boolean))).sort()
  }, [allOrders])

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = allOrders.filter((order) => {
      if (statusFilter && order.status !== statusFilter) return false
      if (q) {
        const matchesNum = (order.order_number || '').toLowerCase().includes(q)
        const matchesCustomer = (order.customer_name || '').toLowerCase().includes(q)
        const matchesPhone = (order.customer_phone || '').toLowerCase().includes(q)
        if (!matchesNum && !matchesCustomer && !matchesPhone) return false
      }
      if (cityFilter && order.delivery_city !== cityFilter) return false
      if (livreurFilter === '__unassigned__' && order.livreur_id) return false
      if (livreurFilter && livreurFilter !== '__unassigned__' && order.livreur_id !== livreurFilter) return false
      if (dateFilter) {
        const orderDay = new Date(order.created_at).toISOString().slice(0, 10)
        if (orderDay !== dateFilter) return false
      }
      return true
    })

    return list.slice().sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      if (sortBy === 'total_desc') return (b.total || 0) - (a.total || 0)
      if (sortBy === 'total_asc') return (a.total || 0) - (b.total || 0)
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
  }, [allOrders, statusFilter, searchQuery, cityFilter, livreurFilter, dateFilter, sortBy])

  // Reset page when filters change
  React.useEffect(() => {
    setCurrentPage(1)
  }, [statusFilter, searchQuery, cityFilter, livreurFilter, dateFilter, sortBy])

  // Calculate paginated orders for mobile
  const paginatedOrders = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    return filteredOrders.slice(startIndex, endIndex)
  }, [filteredOrders, currentPage, itemsPerPage])

  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage)

  const hasActiveFilters = Boolean(statusFilter || searchQuery || cityFilter || dateFilter || livreurFilter || sortBy !== 'date_desc')

  const resetFilters = () => {
    setStatusFilter('')
    setSearchQuery('')
    setCityFilter('')
    setDateFilter('')
    setLivreurFilter('')
    setSortBy('date_desc')
  }

  const handleCopyOrderNumber = (orderNumber: string) => {
    navigator.clipboard?.writeText(orderNumber)
    enqueueSnackbar(`Référence ${orderNumber} copiée`, { variant: 'info' })
  }

  const totalRevenueFiltered = useMemo(
    () => filteredOrders.reduce((acc, o) => acc + (Number(o.total) || 0), 0),
    [filteredOrders]
  )

  return (
    <Box className="dfl-fade-in">
      {/* Page Header */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#192B21', letterSpacing: '-0.02em' }}>
            Gestion des Commandes
          </Typography>
          <Typography variant="body2" sx={{ color: '#78847C', mt: 0.4 }}>
            Consultez, gérez et suivez toutes les commandes de vos clients.
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1.5 }}>
          {canCreateOrder && (
            <Button
              variant="contained"
              onClick={() => setCreateOpen(true)}
              sx={{
                width: '100%',
                height: 46,
                bgcolor: '#218C35',
                color: '#FFFFFF',
                borderRadius: '14px',
                px: 2,
                py: 0,
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '0.875rem',
                boxShadow: '0 2px 8px rgba(33, 140, 53, 0.2)',
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
                transition: 'all 0.2s ease',
                '&:hover': { 
                  bgcolor: '#174B32',
                  boxShadow: '0 4px 12px rgba(33, 140, 53, 0.26)',
                },
                '&:active': {
                  transform: 'scale(0.985)',
                },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Plus size={17} color="#FFFFFF" />
              </Box>
              <Box component="span" sx={{ flex: 1, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Nouvelle commande
              </Box>
            </Button>
          )}
        </Box>
      </Box>

      {/* Search & Filter Toolbar */}
      <Card
        elevation={0}
        sx={{
          mb: 2.5,
          borderRadius: '14px',
          bgcolor: '#FFFFFF',
          border: '1px solid #E3EAE5',
        }}
      >
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              size="small"
              placeholder="Rechercher une commande ou un client..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              sx={{ flex: { sm: 2 }, width: { xs: '100%', sm: 'auto' }, minWidth: { sm: 240 } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={16} color="#78847C" />
                  </InputAdornment>
                ),
              }}
            />

            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Statut</InputLabel>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                label="Statut"
                startAdornment={<Filter size={14} color="#78847C" style={{ marginRight: 6 }} />}
              >
                <MenuItem value="">Tous les statuts</MenuItem>
                {ORDER_STATUSES.map((s) => (
                  <MenuItem key={s.value} value={s.value}>
                    {s.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              size="small"
              type="date"
              label="Date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{ minWidth: 155 }}
            />

            <Button
              size="small"
              variant={advancedOpen ? 'contained' : 'outlined'}
              startIcon={<SlidersHorizontal size={14} />}
              onClick={() => setAdvancedOpen((p) => !p)}
              sx={{
                height: 40,
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 600,
                borderColor: '#E3EAE5',
                bgcolor: advancedOpen ? '#E8F5E9' : '#FFFFFF',
                color: '#174B32',
                boxShadow: 'none',
                '&:hover': { bgcolor: '#E8F5E9', borderColor: '#218C35', boxShadow: 'none' },
              }}
            >
              Filtres avancés
            </Button>

            {hasActiveFilters && (
              <Tooltip title="Réinitialiser tous les filtres">
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<RefreshCw size={14} />}
                  onClick={resetFilters}
                  sx={{ borderColor: '#E3EAE5', color: '#174B32', borderRadius: '8px', height: 40, textTransform: 'none' }}
                >
                  Réinitialiser
                </Button>
              </Tooltip>
            )}
          </Box>

          <Collapse in={advancedOpen}>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center', pt: 1.75, mt: 1.75, borderTop: '1px solid #EEF3EF' }}>
              <FormControl size="small" sx={{ minWidth: 165 }}>
                <InputLabel>Ville</InputLabel>
                <Select
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  label="Ville"
                  startAdornment={<MapPin size={14} color="#78847C" style={{ marginRight: 6 }} />}
                >
                  <MenuItem value="">Toutes les villes</MenuItem>
                  {availableCities.map((c) => (
                    <MenuItem key={c} value={c}>
                      {c}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 185 }}>
                <InputLabel>Livreur</InputLabel>
                <Select
                  value={livreurFilter}
                  onChange={(e) => setLivreurFilter(e.target.value)}
                  label="Livreur"
                  startAdornment={<Truck size={14} color="#78847C" style={{ marginRight: 6 }} />}
                >
                  <MenuItem value="">Tous les livreurs</MenuItem>
                  <MenuItem value="__unassigned__">Non assigné</MenuItem>
                  {(livreurs || []).map((l: any) => (
                    <MenuItem key={l.id} value={l.id}>
                      {l.full_name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 185 }}>
                <InputLabel>Trier</InputLabel>
                <Select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  label="Trier"
                  startAdornment={<ArrowUpDown size={14} color="#78847C" style={{ marginRight: 6 }} />}
                >
                  <MenuItem value="date_desc">Plus récentes</MenuItem>
                  <MenuItem value="date_asc">Plus anciennes</MenuItem>
                  <MenuItem value="total_desc">Total décroissant</MenuItem>
                  <MenuItem value="total_asc">Total croissant</MenuItem>
                </Select>
              </FormControl>
            </Box>
          </Collapse>
        </CardContent>
      </Card>

      {/* Desktop Orders Table */}
      <TableContainer
        component={Paper}
        elevation={0}
        sx={{
          borderRadius: '14px',
          border: '1px solid #E3EAE5',
          bgcolor: '#FFFFFF',
          width: '100%',
          overflowX: 'visible',
          display: { xs: 'none', md: 'block' },
        }}
      >
        <Table
          size="small"
          sx={{
            width: '100%',
            tableLayout: 'fixed',
            '& .MuiTableCell-root': { px: { md: 0.9, lg: 1.25 }, py: 1.3, verticalAlign: 'middle' },
            '& .MuiTableCell-head': {
              whiteSpace: 'normal',
              lineHeight: 1.25,
              bgcolor: '#F8FAF8',
              color: '#78847C',
              fontSize: '0.7rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            },
          }}
        >
          <colgroup>
            <col style={{ width: '20%' }} />
            <col style={{ width: '28%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '10%' }} />
          </colgroup>
          <TableHead>
            <TableRow>
              <TableCell>N° de commande</TableCell>
              <TableCell>Client</TableCell>
              <TableCell align="right">Total</TableCell>
              <TableCell align="center">Statut</TableCell>
              <TableCell>Date</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading &&
              Array.from({ length: 5 }).map((_, idx) => (
                <TableRow key={idx}>
                  {Array.from({ length: 6 }).map((__, cIdx) => (
                    <TableCell key={cIdx}>
                      <Skeleton variant="text" height={24} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}

            {!isLoading &&
              filteredOrders.map((order) => (
                <TableRow
                  key={order.id}
                  hover
                  onClick={() => setDetailOrder(order)}
                  sx={{
                    cursor: 'pointer',
                    transition: 'background-color 0.16s ease',
                    '&:hover': { bgcolor: '#F8FBF8' },
                  }}
                >
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                      <ShoppingCart size={14} color="#174B32" style={{ flexShrink: 0 }} />
                      <Typography
                        variant="body2"
                        onClick={() => setDetailOrder(order)}
                        sx={{
                          fontWeight: 700,
                          fontFamily: 'monospace',
                          fontSize: '0.76rem',
                          color: '#192B21',
                          overflowWrap: 'anywhere',
                          cursor: 'pointer',
                        }}
                      >
                        {order.order_number}
                      </Typography>
                      <Tooltip title="Copier la référence">
                        <IconButton
                          size="small"
                          onClick={() => handleCopyOrderNumber(order.order_number)}
                          sx={{ p: 0.35, color: '#78847C', '&:hover': { color: '#174B32' } }}
                        >
                          <Copy size={13} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </TableCell>

                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                      <Avatar sx={{ bgcolor: '#E8F5E9', color: '#174B32', width: 32, height: 32, fontSize: '0.78rem', fontWeight: 700, flexShrink: 0 }}>
                        {order.customer_name?.charAt(0).toUpperCase()}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: '#192B21', fontSize: '0.8rem', overflowWrap: 'anywhere' }}>
                          {order.customer_name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#78847C', display: 'block', fontSize: '0.7rem' }}>
                          {order.customer_phone}
                        </Typography>
                      </Box>
                    </Box>
                  </TableCell>

                  <TableCell align="right">
                    <Typography variant="body2" sx={{ fontWeight: 800, color: '#087A3D', fontSize: '0.86rem', whiteSpace: 'nowrap' }}>
                      {Number(order.total).toFixed(2)} DH
                    </Typography>
                  </TableCell>

                  <TableCell align="center">
                    <OrderStatusBadge status={order.status} />
                  </TableCell>

                  <TableCell>
                    <Typography variant="caption" sx={{ color: '#78847C', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                      {new Date(order.created_at).toLocaleDateString('fr-FR')}
                    </Typography>
                  </TableCell>

                  <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                    <Tooltip title="Actions">
                      <IconButton
                        size="small"
                        onClick={(e) => setMenuState({ anchorEl: e.currentTarget, order })}
                        sx={{ color: '#174B32', p: 0.6 }}
                      >
                        <MoreHorizontal size={18} />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}

            {!isLoading && filteredOrders.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                  <Package size={36} color="#9FB3A6" style={{ marginBottom: 8 }} />
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#192B21' }}>
                    Aucune commande trouvée
                  </Typography>
                  <Typography variant="body2" sx={{ color: '#78847C', mb: 2 }}>
                    Essayez de modifier vos filtres ou votre recherche.
                  </Typography>
                  {hasActiveFilters && (
                    <Button variant="outlined" size="small" onClick={resetFilters} sx={{ borderColor: '#218C35', color: '#218C35' }}>
                      Réinitialiser les filtres
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Mobile & Tablet Card View */}
      <Box sx={{ display: { xs: 'flex', md: 'none' }, flexDirection: 'column', gap: 1.5 }}>
        {filteredOrders.length === 0 ? (
          <Card elevation={0} sx={{ borderRadius: '14px', border: '1px solid #E3EAE5', bgcolor: '#FFFFFF' }}>
            <CardContent sx={{ py: 4, textAlign: 'center', color: '#78847C' }}>
              <Package size={36} color="#9FB3A6" style={{ marginBottom: 8 }} />
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#192B21' }}>
                Aucune commande trouvée
              </Typography>
              <Typography variant="body2" sx={{ color: '#78847C', mb: 2 }}>
                Essayez de modifier vos filtres ou votre recherche.
              </Typography>
              {hasActiveFilters && (
                <Button variant="outlined" size="small" onClick={resetFilters} sx={{ borderColor: '#218C35', color: '#218C35' }}>
                  Réinitialiser les filtres
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          paginatedOrders.map((order) => (
          <Card
            key={order.id}
            elevation={0}
            sx={{ borderRadius: '14px', border: '1px solid #E3EAE5', bgcolor: '#FFFFFF' }}
          >
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <ShoppingCart size={14} color="#174B32" />
                  <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                    {order.order_number}
                  </Typography>
                </Box>
                <OrderStatusBadge status={order.status} />
              </Box>

              <Typography variant="body2" sx={{ fontWeight: 700, color: '#192B21' }}>
                {order.customer_name} • <span style={{ fontWeight: 400, color: '#78847C' }}>{order.customer_phone}</span>
              </Typography>
              <Typography variant="caption" sx={{ color: '#78847C', display: 'block', mt: 0.25 }}>
                {order.delivery_city} • {order.delivery_time_slot} • {order.livreur_name || 'Non assigné'}
              </Typography>

              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1.5, pt: 1, borderTop: '1px solid #E3EAE5' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#218C35' }}>
                  {Number(order.total).toFixed(0)} DH
                </Typography>
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  <IconButton size="small" onClick={() => setDetailOrder(order)} sx={{ color: '#218C35' }}>
                    <Eye size={16} />
                  </IconButton>
                  <IconButton size="small" onClick={(e) => setMenuState({ anchorEl: e.currentTarget, order })} sx={{ color: '#174B32' }}>
                    <MoreHorizontal size={16} />
                  </IconButton>
                </Box>
              </Box>
            </CardContent>
          </Card>
        ))
        )}
      </Box>

      {/* Mobile Pagination */}
      <MobilePagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        totalItems={filteredOrders.length}
        itemsPerPage={itemsPerPage}
      />

      {/* Three-Dot Actions Menu */}
      <Menu
        anchorEl={menuState.anchorEl}
        open={Boolean(menuState.anchorEl && menuState.order)}
        onClose={() => setMenuState({ anchorEl: null, order: null })}
        PaperProps={{
          sx: {
            borderRadius: '12px',
            minWidth: 220,
            boxShadow: '0 12px 28px rgba(23, 75, 50, 0.14)',
            border: '1px solid #E3EAE5',
          },
        }}
      >
        {menuState.order && [
          <MenuItem
            key="view"
            onClick={() => {
              setDetailOrder(menuState.order)
              setMenuState({ anchorEl: null, order: null })
            }}
          >
            <ListItemIcon><Eye size={16} color="#218C35" /></ListItemIcon>
            <ListItemText>Voir les détails</ListItemText>
          </MenuItem>,
          canUpdateOrder && (
            <MenuItem
              key="status"
              onClick={() => {
                setStatusDialog({ open: true, order: menuState.order! })
                setMenuState({ anchorEl: null, order: null })
              }}
            >
              <ListItemIcon><SlidersHorizontal size={16} color="#174B32" /></ListItemIcon>
              <ListItemText>Changer le statut</ListItemText>
            </MenuItem>
          ),
          canUpdateOrder && (
            <MenuItem
              key="assign"
              onClick={() => {
                setSelectedLivreur(menuState.order!.livreur_id || '')
                setAssignDialog({ open: true, orderId: menuState.order!.id })
                setMenuState({ anchorEl: null, order: null })
              }}
            >
              <ListItemIcon><Truck size={16} color="#0288D1" /></ListItemIcon>
              <ListItemText>Assigner un livreur</ListItemText>
            </MenuItem>
          ),
          <MenuItem
            key="print"
            onClick={() => {
              printOrderSlip(menuState.order!)
              setMenuState({ anchorEl: null, order: null })
            }}
          >
            <ListItemIcon><Printer size={16} color="#192B21" /></ListItemIcon>
            <ListItemText>Imprimer le bon de commande</ListItemText>
          </MenuItem>,
          canUpdateOrder && !['annulee', 'livree'].includes(menuState.order.status) && (
            <MenuItem
              key="cancel"
              onClick={() => {
                statusMutation.mutate({ id: menuState.order!.id, status: 'annulee' })
                setMenuState({ anchorEl: null, order: null })
              }}
              sx={{ color: '#B91C1C' }}
            >
              <ListItemIcon><XCircle size={16} color="#B91C1C" /></ListItemIcon>
              <ListItemText>Annuler la commande</ListItemText>
            </MenuItem>
          ),
        ]}
      </Menu>

      {/* Order Detail Modal */}
      <OrderDetailModal
        order={detailOrder}
        onClose={() => {
          setDetailOrder(null)
          setSearchParams((prev) => {
            const newParams = new URLSearchParams(prev)
            newParams.delete('detailOrderId')
            return newParams
          })
        }}
        canUpdate={canUpdateOrder}
        onStatusChange={(id, status) => statusMutation.mutate({ id, status })}
        statuses={ORDER_STATUSES}
      />

      {/* Create Order Modal */}
      <CreateOrderDialog open={createOpen} onClose={() => setCreateOpen(false)} />

      {/* Quick Status Dialog */}
      <Dialog
        open={statusDialog.open}
        onClose={() => setStatusDialog({ open: false })}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: '14px' } }}
      >
        <DialogTitle sx={{ fontWeight: 700, color: '#174B32' }}>
          Changer le statut — {statusDialog.order?.order_number}
        </DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
            {ORDER_STATUSES.map((s) => (
              <Chip
                key={s.value}
                label={s.label}
                clickable
                onClick={() => statusDialog.order && statusMutation.mutate({ id: statusDialog.order.id, status: s.value })}
                sx={{
                  fontWeight: 600,
                  bgcolor: statusDialog.order?.status === s.value ? '#218C35' : '#F4F7F5',
                  color: statusDialog.order?.status === s.value ? '#FFFFFF' : '#192B21',
                }}
              />
            ))}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setStatusDialog({ open: false })}>Fermer</Button>
        </DialogActions>
      </Dialog>

      {/* Assign Livreur Dialog */}
      <Dialog
        open={assignDialog.open}
        onClose={() => setAssignDialog({ open: false })}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: '14px' } }}
      >
        <DialogTitle sx={{ fontWeight: 700, color: '#174B32' }}>Assigner un livreur</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <FormControl fullWidth sx={{ mt: 0.5 }}>
            <InputLabel>Livreur</InputLabel>
            <Select value={selectedLivreur} onChange={(e) => setSelectedLivreur(e.target.value)} label="Livreur">
              {(livreurs || []).map((l: any) => (
                <MenuItem key={l.id} value={l.id}>
                  {l.full_name} ({l.active_deliveries} livraisons actives)
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setAssignDialog({ open: false })}>Annuler</Button>
          <Button
            variant="contained"
            disabled={!selectedLivreur || assignMutation.isPending}
            onClick={() => assignMutation.mutate({ orderId: assignDialog.orderId!, livreurId: selectedLivreur })}
            sx={{ bgcolor: '#218C35', '&:hover': { bgcolor: '#174B32' } }}
          >
            Assigner
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default OrdersPage
