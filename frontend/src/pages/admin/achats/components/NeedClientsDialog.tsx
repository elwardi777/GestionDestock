import React from 'react'
import {
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { Leaf, MapPin, ShoppingBag, Store, X } from 'lucide-react'
import { COLORS } from '../../../../theme/theme'
import { ProcurementNeedItem } from '../../../../types'
import { formatDateTimeFr, formatQty, getAssetUrl } from '../achatsConstants'

interface Props {
  item: ProcurementNeedItem | null
  onClose: () => void
  onBuy: (item: ProcurementNeedItem) => void
  canCreatePurchase: boolean
}

export const NeedClientsDialog: React.FC<Props> = ({
  item,
  onClose,
  onBuy,
  canCreatePurchase,
}) => {
  if (!item) return null

  const imgSrc = getAssetUrl(item.image_url)

  return (
    <Dialog open={Boolean(item)} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ pb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
            <Avatar
              src={imgSrc}
              variant="rounded"
              sx={{ width: 46, height: 46, bgcolor: COLORS.lightGreen, color: COLORS.primaryGreen }}
            >
              <Leaf size={20} />
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }} noWrap>
                Détail des besoins — {item.product_name}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {item.clients_count} client{item.clients_count > 1 ? 's' : ''} • Besoin total :{' '}
                <strong>
                  {formatQty(item.total_requested)} {item.unit}
                </strong>
              </Typography>
            </Box>
          </Box>
          <IconButton size="small" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </IconButton>
        </Box>
      </DialogTitle>

      <Divider />

      <DialogContent sx={{ pt: 2 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' },
            gap: 1.5,
            mb: 2.5,
          }}
        >
          <Paper elevation={0} sx={{ p: 1.5, bgcolor: COLORS.background, border: `1px solid ${COLORS.border}`, borderRadius: '10px' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              Besoin total
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
              {formatQty(item.total_requested)} {item.unit}
            </Typography>
          </Paper>
          <Paper elevation={0} sx={{ p: 1.5, bgcolor: COLORS.background, border: `1px solid ${COLORS.border}`, borderRadius: '10px' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              Stock physique
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
              {formatQty(item.physical_stock)} {item.unit}
            </Typography>
          </Paper>
          <Paper elevation={0} sx={{ p: 1.5, bgcolor: COLORS.background, border: `1px solid ${COLORS.border}`, borderRadius: '10px' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              Stock réservé
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: COLORS.warning }}>
              {formatQty(item.reserved_stock)} {item.unit}
            </Typography>
          </Paper>
          <Paper
            elevation={0}
            sx={{
              p: 1.5,
              bgcolor: item.to_purchase > 0 ? '#FEF2F2' : COLORS.lightGreen,
              border: `1px solid ${item.to_purchase > 0 ? '#FECACA' : '#BBF7D0'}`,
              borderRadius: '10px',
            }}
          >
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              À acheter
            </Typography>
            <Typography
              variant="subtitle1"
              sx={{
                fontWeight: 800,
                color: item.to_purchase > 0 ? COLORS.error : COLORS.primaryGreen,
              }}
            >
              {formatQty(item.to_purchase)} {item.unit}
            </Typography>
          </Paper>
        </Box>

        <TableContainer component={Paper} elevation={0} sx={{ borderRadius: '12px' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Client</TableCell>
                <TableCell>Zone / Quartier</TableCell>
                <TableCell>Commercial</TableCell>
                <TableCell align="right">Quantité</TableCell>
                <TableCell align="right">Ajouté le</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {item.clients.map((c, idx) => (
                <TableRow key={c.need_id || `${c.client_id}-${idx}`} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Store size={15} color={COLORS.primaryGreen} />
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {c.client_name}
                        </Typography>
                        {c.phone && (
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            {c.phone}
                          </Typography>
                        )}
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
                      <MapPin size={13} />
                      <Typography variant="body2">
                        {c.quartier || '—'}
                        {c.city ? ` (${c.city})` : ''}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {c.commercial_name || '—'}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Chip
                      size="small"
                      label={`${formatQty(c.quantity)} ${c.unit}`}
                      sx={{ bgcolor: COLORS.lightGreen, color: COLORS.darkGreen, fontWeight: 700 }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {formatDateTimeFr(c.created_at)}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>Fermer</Button>
        {canCreatePurchase && item.product_id && (
          <Button
            variant="contained"
            startIcon={<ShoppingBag size={16} />}
            onClick={() => {
              onClose()
              onBuy(item)
            }}
            sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}
          >
            Acheter ({formatQty(item.to_purchase > 0 ? item.to_purchase : item.total_requested)} {item.unit})
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
