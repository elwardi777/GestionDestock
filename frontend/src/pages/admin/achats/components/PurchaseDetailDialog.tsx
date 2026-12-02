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
import { ExternalLink, Leaf, PackageCheck, X } from 'lucide-react'
import StatusChip from '../../../../components/common/StatusChip'
import { COLORS } from '../../../../theme/theme'
import { Purchase } from '../../../../types'
import { formatCurrency } from '../../../../utils/currency'
import {
  formatDateFr,
  formatDateTimeFr,
  formatQty,
  getAssetUrl,
  getChargeTypeLabel,
} from '../achatsConstants'

interface Props {
  purchase: Purchase | null
  onClose: () => void
  onReceive: (purchase: Purchase) => void
  canReceive: boolean
}

export const PurchaseDetailDialog: React.FC<Props> = ({
  purchase,
  onClose,
  onReceive,
  canReceive,
}) => {
  if (!purchase) return null

  const imgSrc = getAssetUrl(purchase.image_url)
  const invoiceHref = getAssetUrl(purchase.invoice_url)
  const canDoReceive =
    canReceive && (purchase.status === 'en_cours' || purchase.status === 'partiellement_recue')

  return (
    <Dialog open={Boolean(purchase)} onClose={onClose} maxWidth="md" fullWidth>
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
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                  {purchase.purchase_number}
                </Typography>
                <StatusChip status={purchase.status} />
              </Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {purchase.product_name} • {purchase.supplier_name} • Date :{' '}
                {formatDateFr(purchase.purchase_date)}
              </Typography>
            </Box>
          </Box>
          <IconButton size="small" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </IconButton>
        </Box>
      </DialogTitle>

      <Divider />

      <DialogContent sx={{ pt: 2.5, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {/* Quantities & Cost Cards */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' },
            gap: 1.5,
          }}
        >
          <Paper elevation={0} sx={{ p: 1.5, bgcolor: COLORS.background, border: `1px solid ${COLORS.border}`, borderRadius: '10px' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              Quantité achetée
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
              {formatQty(purchase.quantity_ordered)} {purchase.unit}
            </Typography>
          </Paper>
          <Paper elevation={0} sx={{ p: 1.5, bgcolor: COLORS.background, border: `1px solid ${COLORS.border}`, borderRadius: '10px' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              Reçu / Restant
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
              {formatQty(purchase.quantity_received)} / {formatQty(purchase.quantity_remaining)} {purchase.unit}
            </Typography>
          </Paper>
          <Paper elevation={0} sx={{ p: 1.5, bgcolor: COLORS.background, border: `1px solid ${COLORS.border}`, borderRadius: '10px' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              Coût total d'achat
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: COLORS.primaryGreen }}>
              {formatCurrency(purchase.total_cost)}
            </Typography>
          </Paper>
          <Paper elevation={0} sx={{ p: 1.5, bgcolor: COLORS.background, border: `1px solid ${COLORS.border}`, borderRadius: '10px' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              Coût unitaire réel
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
              {formatCurrency(purchase.effective_unit_cost)} / {purchase.unit}
            </Typography>
          </Paper>
        </Box>

        {/* Financial Breakdown & Metadata */}
        <Paper
          elevation={0}
          sx={{ p: 2, border: `1px solid ${COLORS.border}`, borderRadius: '12px' }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.25 }}>
            Détails financiers & facture
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Prix unitaire × Quantité ({formatQty(purchase.quantity_ordered)} ×{' '}
                {formatCurrency(purchase.unit_price)})
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {formatCurrency(purchase.subtotal)}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Total des charges ({purchase.charges?.length || 0})
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {formatCurrency(purchase.total_charges)}
              </Typography>
            </Box>
            {purchase.invoice_number && (
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Numéro de facture
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {purchase.invoice_number}
                </Typography>
              </Box>
            )}
            {invoiceHref && (
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Pièce jointe
                </Typography>
                <Button
                  size="small"
                  href={invoiceHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  endIcon={<ExternalLink size={14} />}
                  sx={{ color: COLORS.primaryGreen }}
                >
                  Ouvrir la facture
                </Button>
              </Box>
            )}
            {purchase.notes && (
              <Box sx={{ mt: 0.5 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                  Notes :
                </Typography>
                <Typography variant="body2">{purchase.notes}</Typography>
              </Box>
            )}
          </Box>
        </Paper>

        {/* Charges List */}
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
            Charges associées
          </Typography>
          {!purchase.charges || purchase.charges.length === 0 ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Aucune charge supplémentaire enregistrée pour cet achat.
            </Typography>
          ) : (
            <TableContainer component={Paper} elevation={0} sx={{ borderRadius: '10px' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Type</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell align="center">Allouée au coût</TableCell>
                    <TableCell align="right">Montant</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {purchase.charges.map((c, idx) => (
                    <TableRow key={c.id || idx}>
                      <TableCell>
                        <Chip size="small" label={getChargeTypeLabel(c.type)} />
                      </TableCell>
                      <TableCell>{c.description || '—'}</TableCell>
                      <TableCell align="center">
                        {c.allocable !== false ? 'Oui' : 'Non'}
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        {formatCurrency(c.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>

        {/* Receptions History */}
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
            Historique des réceptions
          </Typography>
          {!purchase.receptions || purchase.receptions.length === 0 ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Aucune réception confirmée pour le moment. Le stock n'a pas encore été augmenté.
            </Typography>
          ) : (
            <TableContainer component={Paper} elevation={0} sx={{ borderRadius: '10px' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Date</TableCell>
                    <TableCell align="right">Quantité reçue</TableCell>
                    <TableCell>Impact stock</TableCell>
                    <TableCell>Confirmé par</TableCell>
                    <TableCell>Notes</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {purchase.receptions.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{formatDateTimeFr(r.received_at)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: COLORS.primaryGreen }}>
                        +{formatQty(r.quantity_received)} {purchase.unit}
                      </TableCell>
                      <TableCell>
                        {r.stock_before !== undefined && r.stock_after !== undefined
                          ? `${formatQty(r.stock_before)} → ${formatQty(r.stock_after)} ${purchase.unit}`
                          : '—'}
                      </TableCell>
                      <TableCell>{r.received_by_name}</TableCell>
                      <TableCell>{r.notes || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>Fermer</Button>
        {canDoReceive && (
          <Button
            variant="contained"
            startIcon={<PackageCheck size={16} />}
            onClick={() => {
              onClose()
              onReceive(purchase)
            }}
            sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}
          >
            Confirmer une réception
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
