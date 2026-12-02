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
  Grid,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import {
  CalendarDays,
  Clock,
  MapPin,
  Package,
  Phone,
  Printer,
  ShoppingCart,
  Truck,
  UserRound,
} from 'lucide-react'
import { Order } from '../../types'

export const ORDER_STATUS_META: Record<
  string,
  { label: string; color: string; bg: string; dot: string }
> = {
  en_attente: { label: 'En attente', color: '#B45309', bg: '#FEF3C7', dot: '#F59E0B' },
  confirmee: { label: 'Confirmée', color: '#1D4ED8', bg: '#DBEAFE', dot: '#3B82F6' },
  en_preparation: { label: 'En préparation', color: '#6D28D9', bg: '#EDE9FE', dot: '#8B5CF6' },
  prete_livraison: { label: 'Prête à livrer', color: '#0F766E', bg: '#CCFBF1', dot: '#14B8A6' },
  en_livraison: { label: 'En livraison', color: '#218C35', bg: '#E8F5E9', dot: '#218C35' },
  livree: { label: 'Livrée', color: '#174B32', bg: '#D1FAE5', dot: '#174B32' },
  annulee: { label: 'Annulée', color: '#B91C1C', bg: '#FEE2E2', dot: '#EF4444' },
  non_livree: { label: 'Non livrée', color: '#B91C1C', bg: '#FEE2E2', dot: '#EF4444' },
}

export const OrderStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const meta = ORDER_STATUS_META[status] || {
    label: status,
    color: '#4B5563',
    bg: '#F3F4F6',
    dot: '#9CA3AF',
  }
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 1.25,
        py: 0.4,
        borderRadius: 99,
        bgcolor: meta.bg,
        transition: 'background-color 0.2s ease',
      }}
    >
      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: meta.dot, flexShrink: 0 }} />
      <Typography variant="caption" sx={{ fontWeight: 700, color: meta.color, whiteSpace: 'nowrap', fontSize: '0.72rem' }}>
        {meta.label}
      </Typography>
    </Box>
  )
}

export const printOrderSlip = (order: Order) => {
  const win = window.open('', '_blank', 'width=900,height=780')
  if (!win) return

  const origin = window.location.origin
  const logoSrc = `${origin}/logo.png`
  const statusMeta = ORDER_STATUS_META[order.status] || {
    label: order.status,
    color: '#1E293B',
    bg: '#F1F5F9',
    dot: '#64748B',
  }

  const subtotal = Number(order.subtotal ?? order.total ?? 0)
  const deliveryFee = Number(order.delivery_fee ?? 0)
  const discount = Number((order as any).discount ?? (order as any).discount_amount ?? 0)
  const total = Number(order.total ?? 0)
  const customerEmail = (order as any).customer_email || ''
  const orderDate = new Date(order.created_at)
  const formattedDateTime = orderDate.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  const formattedDeliveryDate = orderDate.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  const rows = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td class="col-name">${item.product_name}</td>
        <td class="col-num">${item.quantity} ${item.unit}</td>
        <td class="col-num">${Number(item.unit_price || 0).toFixed(2)} DH</td>
        <td class="col-num col-total">${Number(item.line_total || 0).toFixed(2)} DH</td>
      </tr>`
    )
    .join('')

  win.document.write(`
    <!DOCTYPE html>
    <html lang="fr">
      <head>
        <meta charset="utf-8" />
        <title>Bon de commande ${order.order_number}</title>
        <style>
          @page { size: A4; margin: 14mm; }
          * { box-sizing: border-box; }
          html, body {
            margin: 0;
            padding: 0;
            background: #FFFFFF;
            color: #1F2937;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .invoice {
            max-width: 780px;
            margin: 0 auto;
            padding: 24px 28px;
            background: #FFFFFF;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 20px;
            padding-bottom: 18px;
            border-bottom: 2px solid #064E35;
            margin-bottom: 22px;
          }
          .brand {
            display: flex;
            align-items: center;
            gap: 14px;
          }
          .brand img {
            height: 54px;
            width: auto;
            object-fit: contain;
          }
          .brand-name {
            margin: 0;
            font-size: 20px;
            font-weight: 800;
            color: #064E35;
            letter-spacing: -0.01em;
          }
          .brand-sub {
            margin: 2px 0 0;
            font-size: 12px;
            color: #168344;
            font-weight: 600;
          }
          .doc-meta {
            text-align: right;
          }
          .doc-title {
            margin: 0;
            font-size: 18px;
            font-weight: 800;
            color: #064E35;
            letter-spacing: 0.04em;
          }
          .doc-ref {
            margin: 4px 0 2px;
            font-size: 13px;
            font-weight: 700;
            color: #111827;
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          }
          .doc-date {
            margin: 0 0 8px;
            font-size: 12px;
            color: #6B7280;
          }
          .status-badge {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 4px 10px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 700;
            background: ${statusMeta.bg};
            color: ${statusMeta.color};
          }
          .status-dot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: ${statusMeta.dot};
          }
          .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
            margin-bottom: 22px;
            break-inside: avoid;
          }
          .info-box {
            border: 1px solid #E5EBE7;
            background: #FAFDFB;
            border-radius: 10px;
            padding: 14px 16px;
          }
          .info-title {
            margin: 0 0 8px;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 0.06em;
            color: #064E35;
            text-transform: uppercase;
            border-bottom: 1px solid #E5EBE7;
            padding-bottom: 5px;
          }
          .info-row {
            font-size: 13px;
            line-height: 1.55;
            color: #374151;
          }
          .info-row strong {
            color: #111827;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
            font-size: 13px;
          }
          thead {
            display: table-header-group;
          }
          thead tr {
            background: #F0F7F2;
            border-top: 1px solid #D5E6DA;
            border-bottom: 1px solid #D5E6DA;
          }
          th {
            padding: 10px 12px;
            text-align: left;
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            color: #064E35;
          }
          th.col-num, td.col-num {
            text-align: right;
            white-space: nowrap;
          }
          tbody tr {
            break-inside: avoid;
          }
          td {
            padding: 10px 12px;
            border-bottom: 1px solid #EDF2EE;
            color: #1F2937;
          }
          td.col-name {
            font-weight: 600;
          }
          td.col-total {
            font-weight: 700;
            color: #064E35;
          }
          .summary-wrap {
            display: flex;
            justify-content: flex-end;
            margin-bottom: 28px;
            break-inside: avoid;
          }
          .summary {
            width: 280px;
            border: 1px solid #E5EBE7;
            border-radius: 10px;
            overflow: hidden;
          }
          .summary-line {
            display: flex;
            justify-content: space-between;
            padding: 9px 14px;
            font-size: 13px;
            color: #4B5563;
            border-bottom: 1px solid #EDF2EE;
          }
          .summary-line strong {
            color: #111827;
          }
          .summary-total {
            display: flex;
            justify-content: space-between;
            padding: 12px 14px;
            background: #F0F7F2;
            font-size: 15px;
            font-weight: 800;
            color: #064E35;
          }
          .footer {
            border-top: 1px solid #E5EBE7;
            padding-top: 14px;
            text-align: center;
            break-inside: avoid;
          }
          .footer-thanks {
            margin: 0 0 4px;
            font-size: 14px;
            font-weight: 700;
            color: #064E35;
          }
          .footer-sub {
            margin: 0;
            font-size: 12px;
            color: #6B7280;
          }
          @media print {
            .invoice { padding: 0; max-width: 100%; }
          }
        </style>
      </head>
      <body>
        <div class="invoice">
          <div class="header">
            <div class="brand">
              <img src="${logoSrc}" alt="DFL Fresh" />
              <div>
                <h1 class="brand-name">DFL Fresh</h1>
                <p class="brand-sub">Fresh Fruits &amp; Vegetables</p>
              </div>
            </div>
            <div class="doc-meta">
              <h2 class="doc-title">BON DE COMMANDE</h2>
              <div class="doc-ref">N° ${order.order_number}</div>
              <div class="doc-date">${formattedDateTime}</div>
              <span class="status-badge">
                <span class="status-dot"></span>
                ${statusMeta.label}
              </span>
            </div>
          </div>

          <div class="info-grid">
            <div class="info-box">
              <div class="info-title">Client</div>
              <div class="info-row"><strong>${order.customer_name || '—'}</strong></div>
              <div class="info-row">Tél : ${order.customer_phone || '—'}</div>
              ${customerEmail ? `<div class="info-row">Email : ${customerEmail}</div>` : ''}
            </div>
            <div class="info-box">
              <div class="info-title">Livraison</div>
              <div class="info-row"><strong>${order.delivery_address || '—'}</strong></div>
              <div class="info-row">Ville : ${order.delivery_city || '—'}</div>
              <div class="info-row">Date : ${formattedDeliveryDate}</div>
              <div class="info-row">Créneau : ${order.delivery_time_slot || '—'}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Produit</th>
                <th class="col-num">Quantité</th>
                <th class="col-num">Prix unitaire</th>
                <th class="col-num">Total</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>

          <div class="summary-wrap">
            <div class="summary">
              <div class="summary-line">
                <span>Sous-total</span>
                <strong>${subtotal.toFixed(2)} DH</strong>
              </div>
              <div class="summary-line">
                <span>Frais de livraison</span>
                <strong>${deliveryFee === 0 ? 'Gratuite' : `${deliveryFee.toFixed(2)} DH`}</strong>
              </div>
              ${
                discount > 0
                  ? `<div class="summary-line">
                      <span>Réduction</span>
                      <strong>-${discount.toFixed(2)} DH</strong>
                    </div>`
                  : ''
              }
              <div class="summary-total">
                <span>Total à payer</span>
                <span>${total.toFixed(2)} DH</span>
              </div>
            </div>
          </div>

          <div class="footer">
            <p class="footer-thanks">Merci pour votre confiance !</p>
            <p class="footer-sub">DFL Fresh – La fraîcheur du marché, livrée chez vous.</p>
          </div>
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() { window.print(); }, 150);
          };
        </script>
      </body>
    </html>
  `)
  win.document.close()
}

interface Props {
  order: Order | null
  onClose: () => void
  canUpdate: boolean
  onStatusChange: (orderId: string, status: string) => void
  statuses: Array<{ value: string; label: string }>
}

export const OrderDetailModal: React.FC<Props> = ({
  order,
  onClose,
  canUpdate,
  onStatusChange,
  statuses,
}) => {
  if (!order) return null

  return (
    <Dialog
      open={Boolean(order)}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: '16px',
          boxShadow: '0 24px 48px rgba(23, 75, 50, 0.16)',
          border: '1px solid #E3EAE5',
        },
      }}
    >
      <DialogTitle sx={{ pb: 1.5, bgcolor: '#FAFCFA' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '10px',
                bgcolor: '#E8F5E9',
                color: '#174B32',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingCart size={20} />
            </Box>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800, color: '#192B21', fontFamily: 'monospace' }}>
                {order.order_number}
              </Typography>
              <Typography variant="caption" sx={{ color: '#78847C', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <CalendarDays size={12} /> {new Date(order.created_at).toLocaleString('fr-FR')}
              </Typography>
            </Box>
          </Box>
          <OrderStatusBadge status={order.status} />
        </Box>
      </DialogTitle>

      <Divider sx={{ borderColor: '#E3EAE5' }} />

      <DialogContent sx={{ pt: 2.5, bgcolor: '#F4F7F5' }}>
        <Grid container spacing={2} sx={{ mb: 2.5 }}>
          {/* Client Info */}
          <Grid item xs={12} sm={6}>
            <Paper elevation={0} sx={{ p: 2, borderRadius: '12px', border: '1px solid #E3EAE5', height: '100%' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.25, color: '#174B32' }}>
                <UserRound size={16} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Informations du client
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <Avatar sx={{ bgcolor: '#218C35', width: 36, height: 36, fontSize: '0.85rem', fontWeight: 700 }}>
                  {order.customer_name?.charAt(0).toUpperCase()}
                </Avatar>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: '#192B21' }}>
                    {order.customer_name}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#78847C', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Phone size={12} /> {order.customer_phone || '—'}
                  </Typography>
                </Box>
              </Box>
            </Paper>
          </Grid>

          {/* Delivery Info */}
          <Grid item xs={12} sm={6}>
            <Paper elevation={0} sx={{ p: 2, borderRadius: '12px', border: '1px solid #E3EAE5', height: '100%' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.25, color: '#174B32' }}>
                <Truck size={16} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Informations de livraison
                </Typography>
              </Box>
              <Typography variant="body2" sx={{ color: '#192B21', display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                <MapPin size={14} color="#78847C" /> {order.delivery_address}, <strong>{order.delivery_city}</strong>
              </Typography>
              <Typography variant="body2" sx={{ color: '#192B21', display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                <Clock size={14} color="#78847C" /> Créneau : {order.delivery_time_slot}
              </Typography>
              <Typography variant="caption" sx={{ color: '#78847C', display: 'block' }}>
                Livreur : <strong>{order.livreur_name || 'Non assigné'}</strong>
              </Typography>
              {order.notes && (
                <Typography variant="caption" sx={{ color: '#78847C', display: 'block', mt: 0.5 }}>
                  Note : {order.notes}
                </Typography>
              )}
            </Paper>
          </Grid>
        </Grid>

        {/* Products List */}
        <Paper elevation={0} sx={{ borderRadius: '12px', border: '1px solid #E3EAE5', overflow: 'hidden', mb: 2.5 }}>
          <Box sx={{ px: 2, py: 1.25, bgcolor: '#FFFFFF', borderBottom: '1px solid #E3EAE5', display: 'flex', alignItems: 'center', gap: 1 }}>
            <Package size={16} color="#174B32" />
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#174B32' }}>
              Liste des produits ({order.items?.length || 0})
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Produit</TableCell>
                  <TableCell align="right">Quantité</TableCell>
                  <TableCell align="right">Prix unitaire</TableCell>
                  <TableCell align="right">Total</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(order.items || []).map((item, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: '#192B21' }}>
                        {item.product_name}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2">
                        {item.quantity} {item.unit}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" sx={{ color: '#78847C' }}>
                        {Number(item.unit_price || 0).toFixed(2)} DH
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: 700, color: '#174B32' }}>
                        {Number(item.line_total || 0).toFixed(2)} DH
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Box sx={{ p: 2, bgcolor: '#FAFCFA', borderTop: '1px solid #E3EAE5', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.5 }}>
            <Typography variant="body2" sx={{ color: '#78847C' }}>
              Sous-total : <strong>{Number(order.subtotal ?? order.total).toFixed(2)} DH</strong>
            </Typography>
            <Typography variant="body2" sx={{ color: '#78847C' }}>
              Frais de livraison : <strong>{Number(order.delivery_fee ?? 0).toFixed(2)} DH</strong>
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 800, color: '#218C35', mt: 0.5 }}>
              Total : {Number(order.total).toFixed(2)} DH
            </Typography>
          </Box>
        </Paper>

        {/* Status History & Quick Change */}
        <Grid container spacing={2}>
          <Grid item xs={12} sm={canUpdate ? 6 : 12}>
            <Paper elevation={0} sx={{ p: 2, borderRadius: '12px', border: '1px solid #E3EAE5', height: '100%' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#174B32', mb: 1.25 }}>
                Historique des statuts
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {(order.status_history || []).map((entry, idx) => (
                  <Box
                    key={idx}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 1,
                      p: 1,
                      borderRadius: '8px',
                      bgcolor: '#F4F7F5',
                    }}
                  >
                    <Box>
                      <OrderStatusBadge status={entry.status} />
                      {entry.note && (
                        <Typography variant="caption" sx={{ display: 'block', color: '#78847C', mt: 0.4 }}>
                          {entry.note}
                        </Typography>
                      )}
                    </Box>
                    <Typography variant="caption" sx={{ color: '#78847C', whiteSpace: 'nowrap' }}>
                      {new Date(entry.timestamp).toLocaleString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Paper>
          </Grid>

          {canUpdate && (
            <Grid item xs={12} sm={6}>
              <Paper elevation={0} sx={{ p: 2, borderRadius: '12px', border: '1px solid #E3EAE5', height: '100%' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#174B32', mb: 1.25 }}>
                  Changer le statut
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {statuses.map((s) => (
                    <Chip
                      key={s.value}
                      label={s.label}
                      size="small"
                      clickable
                      onClick={() => {
                        onStatusChange(order.id, s.value)
                        onClose()
                      }}
                      sx={{
                        fontWeight: 600,
                        bgcolor: order.status === s.value ? '#218C35' : '#F4F7F5',
                        color: order.status === s.value ? '#FFFFFF' : '#192B21',
                        '&:hover': {
                          bgcolor: order.status === s.value ? '#174B32' : '#E8F5E9',
                        },
                      }}
                    />
                  ))}
                </Box>
              </Paper>
            </Grid>
          )}
        </Grid>
      </DialogContent>

      <DialogActions sx={{ p: 2, bgcolor: '#FFFFFF', borderTop: '1px solid #E3EAE5', justifyContent: 'space-between' }}>
        <Button
          variant="outlined"
          startIcon={<Printer size={16} />}
          onClick={() => printOrderSlip(order)}
          sx={{ borderColor: '#E3EAE5', color: '#174B32' }}
        >
          Imprimer le bon
        </Button>
        <Button onClick={onClose} variant="contained" sx={{ bgcolor: '#174B32', '&:hover': { bgcolor: '#218C35' } }}>
          Fermer
        </Button>
      </DialogActions>
    </Dialog>
  )
}

