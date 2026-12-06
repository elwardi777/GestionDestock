import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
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
  Skeleton,
  Typography,
  useTheme,
  useMediaQuery,
} from '@mui/material'
import { Calendar, Eye, MapPin, Package, ShoppingBag, Truck } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ordersApi } from '../../../services/api'
import StatusChip from '../../../components/common/StatusChip'
import { formatCurrency } from '../../../utils/currency'
import { useLiveSync } from '../../../ws'
import MobilePagination from '../../../components/pagination/MobilePagination'

const ITEMS_PER_PAGE = 6

const UI = {
  primary: '#087A3D',
  darkGreen: '#064E32',
  lightGreen: '#E8F5EC',
  bg: '#F4F7F5',
  white: '#FFFFFF',
  textPrimary: '#172B24',
  textSecondary: '#718078',
  border: '#E5EBE7',
}

const TRACKING_STEPS = ['en_attente', 'confirmee', 'en_preparation', 'en_livraison', 'livree']

const ClientOrdersSection: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null)
  const [mobilePage, setMobilePage] = useState(1)
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))

  const { data, isLoading } = useQuery({
    queryKey: ['my-orders'],
    queryFn: () => ordersApi.list().then((r) => r.data),
    staleTime: 30 * 1000,
  })

  useLiveSync(['orders'], () => {
    queryClient.invalidateQueries({ queryKey: ['my-orders'] })
  })

  const orders: any[] = data?.orders || []
  const totalMobilePages = Math.ceil(orders.length / ITEMS_PER_PAGE)
  const visibleOrders = isMobile
    ? orders.slice((mobilePage - 1) * ITEMS_PER_PAGE, mobilePage * ITEMS_PER_PAGE)
    : orders

  useEffect(() => {
    setMobilePage(1)
  }, [orders.length])

  return (
    <>
      <Card elevation={0} sx={{ bgcolor: UI.white, border: `1px solid ${UI.border}`, borderRadius: '18px' }}>
        <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ width: 42, height: 42, borderRadius: '12px', bgcolor: UI.lightGreen, color: UI.primary, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Package size={20} />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                  Mes Commandes
                </Typography>
                <Typography variant="body2" sx={{ color: UI.textSecondary }}>
                  Suivez vos commandes et consultez leur détail
                </Typography>
              </Box>
            </Box>

            {!isLoading && orders.length > 0 && (
              <Chip
                label={`${orders.length} commande${orders.length > 1 ? 's' : ''}`}
                size="small"
                sx={{ bgcolor: UI.lightGreen, color: UI.primary, fontWeight: 700 }}
              />
            )}
          </Box>

          {isLoading ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {Array.from({ length: 3 }).map((_, idx) => (
                <Box key={idx} sx={{ p: 2, borderRadius: '14px', border: `1px solid ${UI.border}` }}>
                  <Skeleton width="40%" height={22} />
                  <Skeleton width="65%" height={18} sx={{ mt: 0.5 }} />
                </Box>
              ))}
            </Box>
          ) : orders.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 5, px: 2 }}>
              <Box
                sx={{
                  width: 56,
                  height: 56,
                  borderRadius: '16px',
                  bgcolor: UI.lightGreen,
                  color: UI.primary,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mb: 1.5,
                }}
              >
                <ShoppingBag size={26} />
              </Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: UI.textPrimary, mb: 0.5 }}>
                Vous n&apos;avez pas encore de commandes
              </Typography>
              <Typography variant="body2" sx={{ color: UI.textSecondary, mb: 2.5 }}>
                Découvrez nos fruits et légumes frais du jour.
              </Typography>
              <Button
                variant="contained"
                onClick={() => navigate('/produits')}
                sx={{
                  bgcolor: UI.primary,
                  borderRadius: '10px',
                  textTransform: 'none',
                  fontWeight: 600,
                  px: 3,
                  '&:hover': { bgcolor: UI.darkGreen },
                }}
              >
                Découvrir nos produits
              </Button>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {visibleOrders.map((order) => {
                const itemCount = Array.isArray(order.items) ? order.items.length : 0
                const isTrackable = TRACKING_STEPS.includes(order.status)
                return (
                  <Box
                    key={order.id}
                    sx={{
                      p: { xs: 1.75, sm: 2.25 },
                      borderRadius: '14px',
                      border: `1px solid ${UI.border}`,
                      bgcolor: '#FAFBFB',
                      transition: 'border-color 0.18s ease, box-shadow 0.18s ease',
                      '&:hover': {
                        borderColor: '#C5DDD0',
                        boxShadow: '0 4px 14px rgba(6, 78, 50, 0.06)',
                      },
                    }}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        flexDirection: { xs: 'column', sm: 'row' },
                        alignItems: { xs: 'flex-start', sm: 'center' },
                        justifyContent: 'space-between',
                        gap: 1.5,
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                            {order.order_number}
                          </Typography>
                          <StatusChip status={order.status} />
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2, mt: 0.75, color: UI.textSecondary, fontSize: '0.82rem' }}>
                          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                            <Calendar size={14} />
                            <span>{new Date(order.created_at).toLocaleDateString('fr-FR')}</span>
                          </Box>
                          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                            <Package size={14} />
                            <span>{itemCount} produit{itemCount > 1 ? 's' : ''}</span>
                          </Box>
                          {isTrackable && (
                            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: UI.primary, fontWeight: 600 }}>
                              <Truck size={14} />
                              <span>Suivi actif</span>
                            </Box>
                          )}
                        </Box>
                      </Box>

                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: { xs: 'space-between', sm: 'flex-end' },
                          width: { xs: '100%', sm: 'auto' },
                          gap: 1.5,
                        }}
                      >
                        <Typography variant="subtitle1" sx={{ fontWeight: 800, color: UI.primary, whiteSpace: 'nowrap' }}>
                          {formatCurrency(Number(order.total || 0))}
                        </Typography>

                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<Eye size={15} />}
                          onClick={() => setSelectedOrder(order)}
                          sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 600,
                            borderColor: UI.border,
                            color: UI.textPrimary,
                            bgcolor: UI.white,
                            '&:hover': {
                              borderColor: UI.primary,
                              bgcolor: UI.lightGreen,
                              color: UI.primary,
                            },
                          }}
                        >
                          Détails
                        </Button>
                      </Box>
                    </Box>
                  </Box>
                )
              })}
            </Box>
          )}

          <MobilePagination
            currentPage={mobilePage}
            totalPages={totalMobilePages}
            onPageChange={setMobilePage}
            totalItems={orders.length}
            itemsPerPage={ITEMS_PER_PAGE}
          />
        </CardContent>
      </Card>

      {/* Order Details & Tracking Dialog */}
      <Dialog
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: '16px' } }}
      >
        {selectedOrder && (
          <>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pb: 1 }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                  Commande {selectedOrder.order_number}
                </Typography>
                <Typography variant="caption" sx={{ color: UI.textSecondary }}>
                  Passée le {new Date(selectedOrder.created_at).toLocaleDateString('fr-FR')}
                </Typography>
              </Box>
              <StatusChip status={selectedOrder.status} />
            </DialogTitle>

            <DialogContent dividers>
              {(selectedOrder.delivery_address || selectedOrder.city) && (
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 2, p: 1.5, borderRadius: '12px', bgcolor: UI.bg }}>
                  <MapPin size={16} color={UI.primary} style={{ marginTop: 2, flexShrink: 0 }} />
                  <Typography variant="body2" sx={{ color: UI.textPrimary }}>
                    {[selectedOrder.delivery_address, selectedOrder.quartier, selectedOrder.city].filter(Boolean).join(', ')}
                  </Typography>
                </Box>
              )}

              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: UI.textPrimary, mb: 1 }}>
                Produits ({selectedOrder.items?.length || 0})
              </Typography>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {(selectedOrder.items || []).map((item: any, idx: number) => (
                  <Box
                    key={idx}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      py: 0.75,
                      borderBottom: `1px solid ${UI.border}`,
                      '&:last-child': { borderBottom: 0 },
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: UI.textPrimary }} noWrap>
                        {item.product_name || item.name_fr || 'Produit'}
                      </Typography>
                      <Typography variant="caption" sx={{ color: UI.textSecondary }}>
                        Quantité : {item.quantity} {item.unit || 'kg'}
                      </Typography>
                    </Box>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: UI.textPrimary, whiteSpace: 'nowrap' }}>
                      {formatCurrency(Number(item.subtotal || item.total || Number(item.unit_price || 0) * Number(item.quantity || 0)))}
                    </Typography>
                  </Box>
                ))}
              </Box>

              <Divider sx={{ my: 1.5 }} />

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                  Total
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: UI.primary }}>
                  {formatCurrency(Number(selectedOrder.total || 0))}
                </Typography>
              </Box>
            </DialogContent>

            <DialogActions sx={{ p: 2 }}>
              <Button
                onClick={() => setSelectedOrder(null)}
                variant="contained"
                sx={{ bgcolor: UI.primary, borderRadius: '10px', textTransform: 'none', fontWeight: 600, '&:hover': { bgcolor: UI.darkGreen } }}
              >
                Fermer
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  )
}

export default ClientOrdersSection

