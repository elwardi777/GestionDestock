import React, { useEffect, useState } from 'react'
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  InputAdornment,
  Paper,
  Skeleton,
  Switch,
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
import { CheckCircle2, Leaf, Search, ShoppingBag, Users } from 'lucide-react'
import { COLORS } from '../../../../theme/theme'
import { ProcurementNeedItem } from '../../../../types'
import { formatQty, getAssetUrl } from '../achatsConstants'
import MobilePagination from '../../../../components/pagination/MobilePagination'

const ITEMS_PER_PAGE = 6

interface Props {
  items: ProcurementNeedItem[]
  isLoading: boolean
  search: string
  onSearchChange: (val: string) => void
  onlyMissing: boolean
  onOnlyMissingChange: (val: boolean) => void
  onBuy: (item: ProcurementNeedItem) => void
  onInspectClients: (item: ProcurementNeedItem) => void
  canCreatePurchase: boolean
}

export const BesoinsTab: React.FC<Props> = ({
  items,
  isLoading,
  search,
  onSearchChange,
  onlyMissing,
  onOnlyMissingChange,
  onBuy,
  onInspectClients,
  canCreatePurchase,
}) => {
  const [mobilePage, setMobilePage] = useState(1)
  const totalMobilePages = Math.ceil(items.length / ITEMS_PER_PAGE)
  const paginatedMobileItems = items.slice(
    (mobilePage - 1) * ITEMS_PER_PAGE,
    mobilePage * ITEMS_PER_PAGE
  )

  useEffect(() => {
    setMobilePage(1)
  }, [items.length, search, onlyMissing])

  return (
    <Box>
      {/* Toolbar */}
      <Card sx={{ mb: 2.5 }}>
        <CardContent
          sx={{
            py: 1.75,
            '&:last-child': { pb: 1.75 },
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <TextField
            size="small"
            placeholder="Rechercher un produit ou un client..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            sx={{ flex: 1, minWidth: { xs: '100%', sm: 260 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={16} color={COLORS.textSecondary} />
                </InputAdornment>
              ),
            }}
          />
          <FormControlLabel
            control={
              <Switch
                checked={onlyMissing}
                onChange={(e) => onOnlyMissingChange(e.target.checked)}
                color="primary"
                size="small"
              />
            }
            label={
              <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                Afficher uniquement ceux à acheter
              </Typography>
            }
          />
        </CardContent>
      </Card>

      {/* Loading skeleton */}
      {isLoading ? (
        <Card>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} variant="rounded" height={56} />
            ))}
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <CheckCircle2 size={38} color={COLORS.primaryGreen} style={{ opacity: 0.75, marginBottom: 8 }} />
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
              Aucun besoin en attente d'achat
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Les besoins enregistrés par l'équipe commerciale apparaîtront ici automatiquement.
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
                  <TableCell align="right">Besoin total</TableCell>
                  <TableCell align="right">Stock actuel</TableCell>
                  <TableCell align="right">À acheter</TableCell>
                  <TableCell align="center">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map((item) => {
                  const imgSrc = getAssetUrl(item.image_url)
                  const needsPurchase = item.to_purchase > 0

                  return (
                    <TableRow key={item.key} hover>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <Avatar
                            src={imgSrc}
                            variant="rounded"
                            sx={{
                              width: 44,
                              height: 44,
                              bgcolor: COLORS.lightGreen,
                              color: COLORS.primaryGreen,
                            }}
                          >
                            <Leaf size={18} />
                          </Avatar>
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                              {item.product_name}
                            </Typography>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mt: 0.25 }}>
                              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                Unité : {item.unit}
                              </Typography>
                              {item.ordered_pending > 0 && (
                                <Chip
                                  size="small"
                                  label={`${formatQty(item.ordered_pending)} ${item.unit} en commande`}
                                  sx={{
                                    height: 20,
                                    fontSize: '0.68rem',
                                    bgcolor: '#E0F2FE',
                                    color: '#0369A1',
                                    fontWeight: 600,
                                  }}
                                />
                              )}
                            </Box>
                          </Box>
                        </Box>
                      </TableCell>

                      <TableCell align="right">
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {formatQty(item.total_requested)} {item.unit}
                        </Typography>
                        <Button
                          size="small"
                          startIcon={<Users size={13} />}
                          onClick={() => onInspectClients(item)}
                          sx={{
                            p: 0,
                            minWidth: 'auto',
                            fontSize: '0.73rem',
                            color: COLORS.primaryGreen,
                            fontWeight: 600,
                            mt: 0.25,
                            '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' },
                          }}
                        >
                          {item.clients_count} client{item.clients_count > 1 ? 's' : ''}
                        </Button>
                      </TableCell>

                      <TableCell align="right">
                        <Tooltip
                          title={`Physique : ${formatQty(item.physical_stock)} ${item.unit} • Réservé : ${formatQty(item.reserved_stock)} ${item.unit}`}
                          arrow
                        >
                          <Box sx={{ display: 'inline-block', textAlign: 'right' }}>
                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: 700,
                                color: item.available_stock <= 0 ? COLORS.error : 'text.primary',
                              }}
                            >
                              {formatQty(item.available_stock)} {item.unit}
                            </Typography>
                            {item.reserved_stock > 0 && (
                              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                                Phys. {formatQty(item.physical_stock)} − Rés. {formatQty(item.reserved_stock)}
                              </Typography>
                            )}
                          </Box>
                        </Tooltip>
                      </TableCell>

                      <TableCell align="right">
                        {needsPurchase ? (
                          <Chip
                            label={`${formatQty(item.to_purchase)} ${item.unit}`}
                            size="small"
                            sx={{
                              bgcolor: '#FEE2E2',
                              color: '#B91C1C',
                              fontWeight: 800,
                              fontSize: '0.82rem',
                            }}
                          />
                        ) : (
                          <Chip
                            label="0 (Couvert)"
                            size="small"
                            sx={{
                              bgcolor: COLORS.lightGreen,
                              color: COLORS.primaryGreen,
                              fontWeight: 700,
                            }}
                          />
                        )}
                      </TableCell>

                      <TableCell align="center">
                        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}>
                          {canCreatePurchase && (
                            <Button
                              variant={needsPurchase ? 'contained' : 'outlined'}
                              size="small"
                              disabled={!item.product_id}
                              startIcon={<ShoppingBag size={15} />}
                              onClick={() => onBuy(item)}
                              sx={
                                needsPurchase
                                  ? {
                                      bgcolor: COLORS.primaryGreen,
                                      '&:hover': { bgcolor: COLORS.darkGreen },
                                    }
                                  : {
                                      borderColor: COLORS.primaryGreen,
                                      color: COLORS.primaryGreen,
                                    }
                              }
                            >
                              Acheter
                            </Button>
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
            {paginatedMobileItems.map((item) => {
              const imgSrc = getAssetUrl(item.image_url)
              const needsPurchase = item.to_purchase > 0

              return (
                <Card key={item.key}>
                  <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, mb: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                        <Avatar
                          src={imgSrc}
                          variant="rounded"
                          sx={{ width: 42, height: 42, bgcolor: COLORS.lightGreen, color: COLORS.primaryGreen }}
                        >
                          <Leaf size={18} />
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>
                            {item.product_name}
                          </Typography>
                          <Button
                            size="small"
                            startIcon={<Users size={12} />}
                            onClick={() => onInspectClients(item)}
                            sx={{ p: 0, minWidth: 'auto', fontSize: '0.72rem', color: COLORS.primaryGreen }}
                          >
                            {item.clients_count} client{item.clients_count > 1 ? 's' : ''}
                          </Button>
                        </Box>
                      </Box>
                      <Chip
                        label={needsPurchase ? `À acheter : ${formatQty(item.to_purchase)} ${item.unit}` : 'Couvert'}
                        size="small"
                        sx={{
                          bgcolor: needsPurchase ? '#FEE2E2' : COLORS.lightGreen,
                          color: needsPurchase ? '#B91C1C' : COLORS.primaryGreen,
                          fontWeight: 700,
                        }}
                      />
                    </Box>

                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5, px: 0.5 }}>
                      <Box>
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                          Besoin total
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {formatQty(item.total_requested)} {item.unit}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                          Stock disponible
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {formatQty(item.available_stock)} {item.unit}
                        </Typography>
                      </Box>
                    </Box>

                    {canCreatePurchase && (
                      <Button
                        fullWidth
                        variant={needsPurchase ? 'contained' : 'outlined'}
                        disabled={!item.product_id}
                        startIcon={<ShoppingBag size={15} />}
                        onClick={() => onBuy(item)}
                        sx={
                          needsPurchase
                            ? { bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }
                            : { borderColor: COLORS.primaryGreen, color: COLORS.primaryGreen }
                        }
                      >
                        Acheter
                      </Button>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </Box>

          <MobilePagination
            currentPage={mobilePage}
            totalPages={totalMobilePages}
            onPageChange={setMobilePage}
            totalItems={items.length}
            itemsPerPage={ITEMS_PER_PAGE}
          />
        </>
      )}
    </Box>
  )
}
