import React, { useEffect, useState } from 'react'
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  LinearProgress,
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
import { Ban, Eye, Leaf, PackageCheck, Search, ShoppingBag } from 'lucide-react'
import StatusChip from '../../../../components/common/StatusChip'
import { COLORS } from '../../../../theme/theme'
import { Purchase, Supplier } from '../../../../types'
import { formatCurrency } from '../../../../utils/currency'
import { formatDateFr, formatQty, getAssetUrl } from '../achatsConstants'
import MobilePagination from '../../../../components/pagination/MobilePagination'

const ITEMS_PER_PAGE = 6

interface Props {
  purchases: Purchase[]
  suppliers: Supplier[]
  isLoading: boolean
  search: string
  onSearchChange: (val: string) => void
  statusFilter: string
  onStatusFilterChange: (val: string) => void
  supplierFilter: string
  onSupplierFilterChange: (val: string) => void
  onReceive: (purchase: Purchase) => void
  onInspect: (purchase: Purchase) => void
  onCancel: (purchase: Purchase) => void
  canUpdate: boolean
}

export const PurchaseHistoryTab: React.FC<Props> = ({
  purchases,
  suppliers,
  isLoading,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  supplierFilter,
  onSupplierFilterChange,
  onReceive,
  onInspect,
  onCancel,
  canUpdate,
}) => {
  const [mobilePage, setMobilePage] = useState(1)
  const totalMobilePages = Math.ceil(purchases.length / ITEMS_PER_PAGE)
  const paginatedMobilePurchases = purchases.slice(
    (mobilePage - 1) * ITEMS_PER_PAGE,
    mobilePage * ITEMS_PER_PAGE
  )

  useEffect(() => {
    setMobilePage(1)
  }, [purchases.length, search, statusFilter, supplierFilter])

  return (
    <Box>
      {/* Filters */}
      <Card sx={{ mb: 2.5 }}>
        <CardContent
          sx={{
            py: 1.75,
            '&:last-child': { pb: 1.75 },
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1.5,
            alignItems: 'center',
          }}
        >
          <TextField
            size="small"
            placeholder="Rechercher par référence, produit, fournisseur, facture..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            sx={{ flex: 1, minWidth: { xs: '100%', sm: 240 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={16} color={COLORS.textSecondary} />
                </InputAdornment>
              ),
            }}
          />

          <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 185 } }}>
            <InputLabel>Statut</InputLabel>
            <Select
              value={statusFilter}
              label="Statut"
              onChange={(e) => onStatusFilterChange(e.target.value)}
            >
              <MenuItem value="">Tous les statuts</MenuItem>
              <MenuItem value="en_cours">En cours</MenuItem>
              <MenuItem value="partiellement_recue">Partiellement reçue</MenuItem>
              <MenuItem value="recue">Reçue</MenuItem>
              <MenuItem value="annulee">Annulée</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 200 } }}>
            <InputLabel>Fournisseur</InputLabel>
            <Select
              value={supplierFilter}
              label="Fournisseur"
              onChange={(e) => onSupplierFilterChange(e.target.value)}
            >
              <MenuItem value="">Tous les fournisseurs</MenuItem>
              {suppliers.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} variant="rounded" height={58} />
            ))}
          </CardContent>
        </Card>
      ) : purchases.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <ShoppingBag size={36} color={COLORS.textSecondary} style={{ opacity: 0.5, marginBottom: 8 }} />
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
              Aucun achat enregistré
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Utilisez le bouton « Nouvel achat » ou achetez directement depuis « Besoins à acheter ».
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <TableContainer
            component={Paper}
            sx={{ display: { xs: 'none', md: 'block' }, borderRadius: '14px' }}
          >
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Produit</TableCell>
                  <TableCell>Quantité</TableCell>
                  <TableCell>Fournisseur</TableCell>
                  <TableCell>Date d'achat</TableCell>
                  <TableCell align="right">Coût total</TableCell>
                  <TableCell align="center">Statut</TableCell>
                  <TableCell align="center">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {purchases.map((p) => {
                  const imgSrc = getAssetUrl(p.image_url)
                  const pct =
                    p.quantity_ordered > 0
                      ? Math.min(100, Math.round((p.quantity_received / p.quantity_ordered) * 100))
                      : 0
                  const canReceiveNow =
                    canUpdate && (p.status === 'en_cours' || p.status === 'partiellement_recue')
                  const canCancelNow =
                    canUpdate && p.status === 'en_cours' && (p.quantity_received || 0) === 0

                  return (
                    <TableRow key={p.id} hover>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <Avatar
                            src={imgSrc}
                            variant="rounded"
                            sx={{
                              width: 42,
                              height: 42,
                              bgcolor: COLORS.lightGreen,
                              color: COLORS.primaryGreen,
                            }}
                          >
                            <Leaf size={18} />
                          </Avatar>
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                              {p.product_name}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                              {p.purchase_number}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>

                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {formatQty(p.quantity_ordered)} {p.unit}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.4 }}>
                          <LinearProgress
                            variant="determinate"
                            value={pct}
                            sx={{
                              width: 68,
                              height: 6,
                              borderRadius: 3,
                              bgcolor: COLORS.border,
                              '& .MuiLinearProgress-bar': { bgcolor: COLORS.primaryGreen },
                            }}
                          />
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            {formatQty(p.quantity_received)} / {formatQty(p.quantity_ordered)}
                          </Typography>
                        </Box>
                      </TableCell>

                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {p.supplier_name}
                        </Typography>
                        {p.invoice_number && (
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            Fact. {p.invoice_number}
                          </Typography>
                        )}
                      </TableCell>

                      <TableCell>
                        <Typography variant="body2">{formatDateFr(p.purchase_date)}</Typography>
                      </TableCell>

                      <TableCell align="right">
                        <Typography variant="body2" sx={{ fontWeight: 800, color: COLORS.primaryGreen }}>
                          {formatCurrency(p.total_cost)}
                        </Typography>
                        {p.total_charges > 0 && (
                          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                            dont {formatCurrency(p.total_charges)} charges
                          </Typography>
                        )}
                      </TableCell>

                      <TableCell align="center">
                        <StatusChip status={p.status} />
                      </TableCell>

                      <TableCell align="center">
                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 0.75 }}>
                          {canReceiveNow && (
                            <Button
                              size="small"
                              variant="contained"
                              startIcon={<PackageCheck size={14} />}
                              onClick={() => onReceive(p)}
                              sx={{
                                bgcolor: COLORS.primaryGreen,
                                '&:hover': { bgcolor: COLORS.darkGreen },
                                fontSize: '0.75rem',
                              }}
                            >
                              Réceptionner
                            </Button>
                          )}
                          <Tooltip title="Voir les détails">
                            <IconButton size="small" onClick={() => onInspect(p)}>
                              <Eye size={16} />
                            </IconButton>
                          </Tooltip>
                          {canCancelNow && (
                            <Tooltip title="Annuler cet achat">
                              <IconButton size="small" color="error" onClick={() => onCancel(p)}>
                                <Ban size={15} />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>

          {/* Mobile Cards */}
          <Box sx={{ display: { xs: 'flex', md: 'none' }, flexDirection: 'column', gap: 1.5 }}>
            {paginatedMobilePurchases.map((p) => {
              const canReceiveNow =
                canUpdate && (p.status === 'en_cours' || p.status === 'partiellement_recue')
              return (
                <Card key={p.id}>
                  <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                      <Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                          {p.product_name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {p.purchase_number} • {formatDateFr(p.purchase_date)}
                        </Typography>
                      </Box>
                      <StatusChip status={p.status} />
                    </Box>

                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                      <Box>
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                          Fournisseur
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {p.supplier_name}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                          Reçu / Commandé
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {formatQty(p.quantity_received)} / {formatQty(p.quantity_ordered)} {p.unit}
                        </Typography>
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1, borderTop: `1px solid ${COLORS.border}` }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 800, color: COLORS.primaryGreen }}>
                        {formatCurrency(p.total_cost)}
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button size="small" onClick={() => onInspect(p)}>
                          Détails
                        </Button>
                        {canReceiveNow && (
                          <Button
                            size="small"
                            variant="contained"
                            onClick={() => onReceive(p)}
                            sx={{ bgcolor: COLORS.primaryGreen }}
                          >
                            Réceptionner
                          </Button>
                        )}
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              )
            })}
          </Box>

          <MobilePagination
            currentPage={mobilePage}
            totalPages={totalMobilePages}
            onPageChange={setMobilePage}
            totalItems={purchases.length}
            itemsPerPage={ITEMS_PER_PAGE}
          />
        </>
      )}
    </Box>
  )
}
