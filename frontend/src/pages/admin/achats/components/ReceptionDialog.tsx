import React, { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  TextField,
  Typography,
} from '@mui/material'
import { CheckCircle2, PackageCheck } from 'lucide-react'
import { COLORS } from '../../../../theme/theme'
import { Product, Purchase } from '../../../../types'
import { formatQty } from '../achatsConstants'

interface Props {
  purchase: Purchase | null
  products: Product[]
  onClose: () => void
  onConfirm: (payload: {
    purchaseId: string
    quantity_received: number
    notes: string
    idempotency_key: string
  }) => void
  isSubmitting: boolean
}

export const ReceptionDialog: React.FC<Props> = ({
  purchase,
  products,
  onClose,
  onConfirm,
  isSubmitting,
}) => {
  const [qtyInput, setQtyInput] = useState('')
  const [notes, setNotes] = useState('')
  const [idempotencyKey, setIdempotencyKey] = useState('')
  const [error, setError] = useState('')

  const remaining = purchase
    ? Math.max(0, Number((purchase.quantity_ordered - (purchase.quantity_received || 0)).toFixed(4)))
    : 0

  useEffect(() => {
    if (purchase) {
      setQtyInput(String(remaining))
      setNotes('')
      setError('')
      const key =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `rec_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
      setIdempotencyKey(key)
    }
  }, [purchase, remaining])

  if (!purchase) return null

  const product = products.find((p) => p.id === purchase.product_id)
  const currentPhysicalStock = product ? Number(product.quantity || 0) : null
  const parsedQty = parseFloat(qtyInput.replace(',', '.'))
  const validQty = !isNaN(parsedQty) && parsedQty > 0 && parsedQty <= remaining + 1e-6
  const isPartial = validQty && parsedQty < remaining - 1e-6

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isNaN(parsedQty) || parsedQty <= 0) {
      setError('Veuillez saisir une quantité reçue strictement positive.')
      return
    }
    if (parsedQty > remaining + 1e-6) {
      setError(`La quantité reçue ne peut pas dépasser le reste à recevoir (${formatQty(remaining)} ${purchase.unit}).`)
      return
    }
    setError('')
    onConfirm({
      purchaseId: purchase.id,
      quantity_received: Number(parsedQty.toFixed(4)),
      notes: notes.trim(),
      idempotency_key: idempotencyKey,
    })
  }

  return (
    <Dialog open={Boolean(purchase)} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.25, fontWeight: 700 }}>
          <PackageCheck size={20} color={COLORS.primaryGreen} />
          Confirmer la réception — {purchase.purchase_number}
        </DialogTitle>

        <Divider />

        <DialogContent sx={{ pt: 2.5 }}>
          <Paper
            elevation={0}
            sx={{
              p: 1.75,
              mb: 2.5,
              bgcolor: COLORS.background,
              border: `1px solid ${COLORS.border}`,
              borderRadius: '10px',
            }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {purchase.product_name}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.25 }}>
              Fournisseur : {purchase.supplier_name}
            </Typography>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Commandé
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {formatQty(purchase.quantity_ordered)} {purchase.unit}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Déjà reçu
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, color: COLORS.info }}>
                  {formatQty(purchase.quantity_received)} {purchase.unit}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Reste à recevoir
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 800, color: COLORS.warning }}>
                  {formatQty(remaining)} {purchase.unit}
                </Typography>
              </Box>
            </Box>
          </Paper>

          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: '10px' }}>
              {error}
            </Alert>
          )}

          <TextField
            fullWidth
            required
            label={`Quantité reçue (${purchase.unit})`}
            type="number"
            inputProps={{ min: 0.01, max: remaining, step: 'any' }}
            value={qtyInput}
            onChange={(e) => setQtyInput(e.target.value)}
            helperText={`Maximum : ${formatQty(remaining)} ${purchase.unit} (vous pouvez saisir une réception partielle)`}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            label="Note de réception (optionnel)"
            placeholder="Ex: Livraison conforme, cagettes vérifiées..."
            multiline
            minRows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            sx={{ mb: 2 }}
          />

          {validQty && (
            <Alert
              severity={isPartial ? 'info' : 'success'}
              icon={<CheckCircle2 size={18} />}
              sx={{ borderRadius: '10px' }}
            >
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {isPartial
                  ? `Réception partielle : il restera ${formatQty(remaining - parsedQty)} ${purchase.unit} à recevoir.`
                  : 'Réception complète : cet achat sera marqué comme Reçu.'}
              </Typography>
              {currentPhysicalStock !== null && (
                <Typography variant="caption" sx={{ display: 'block', mt: 0.25 }}>
                  Stock physique : {formatQty(currentPhysicalStock)} {purchase.unit} →{' '}
                  <strong>
                    {formatQty(currentPhysicalStock + parsedQty)} {purchase.unit}
                  </strong>
                </Typography>
              )}
            </Alert>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} disabled={isSubmitting}>
            Annuler
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={isSubmitting || !validQty}
            sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}
          >
            {isSubmitting ? 'Confirmation...' : 'Confirmer la réception'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
