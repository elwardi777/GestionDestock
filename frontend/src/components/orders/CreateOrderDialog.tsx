import React, { useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
} from '@mui/material'
import { Plus, Trash2 } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ordersApi, productsApi } from '../../services/api'
import { useAppSnackbar as useSnackbar } from '../notifications/ToastProvider'
import { Product } from '../../types'

const CITIES = ['Casablanca', 'Rabat', 'Marrakech', 'Tanger', 'Fès', 'Agadir']
const TIME_SLOTS = ['08:00-12:00', '12:00-16:00', '16:00-20:00']

interface Props {
  open: boolean
  onClose: () => void
}

export const CreateOrderDialog: React.FC<Props> = ({ open, onClose }) => {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const [deliveryPhone, setDeliveryPhone] = useState('')
  const [deliveryCity, setDeliveryCity] = useState('Casablanca')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [deliveryTimeSlot, setDeliveryTimeSlot] = useState('08:00-12:00')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<Array<{ product_id: string; quantity: number }>>([])
  const [selectedProdId, setSelectedProdId] = useState('')
  const [qty, setQty] = useState('1')

  const { data: productsData } = useQuery({
    queryKey: ['orders-create-products'],
    queryFn: () => productsApi.list({ limit: 200, status: 'en_stock', is_visible: true }).then((r) => r.data),
    enabled: open,
  })

  const products: Product[] = productsData?.products || []

  const createMutation = useMutation({
    mutationFn: (data: object) => ordersApi.create(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      enqueueSnackbar(`Commande ${res.data?.order_number || ''} créée avec succès`, { variant: 'success' })
      setItems([])
      setDeliveryAddress('')
      setDeliveryPhone('')
      setNotes('')
      onClose()
    },
    onError: (err: any) =>
      enqueueSnackbar(err.response?.data?.detail || 'Erreur lors de la création', { variant: 'error' }),
  })

  const handleAddItem = () => {
    const q = parseFloat(qty)
    if (!selectedProdId || isNaN(q) || q <= 0) return
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.product_id === selectedProdId)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = { ...next[idx], quantity: next[idx].quantity + q }
        return next
      }
      return [...prev, { product_id: selectedProdId, quantity: q }]
    })
    setSelectedProdId('')
    setQty('1')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (items.length === 0) {
      enqueueSnackbar('Ajoutez au moins un produit à la commande', { variant: 'warning' })
      return
    }
    createMutation.mutate({
      items,
      delivery_address: deliveryAddress.trim(),
      delivery_city: deliveryCity,
      delivery_phone: deliveryPhone.trim(),
      delivery_time_slot: deliveryTimeSlot,
      notes: notes.trim(),
      payment_method: 'cash_on_delivery',
    })
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
      <form onSubmit={handleSubmit}>
        <DialogTitle sx={{ fontWeight: 800, color: '#174B32' }}>Nouvelle commande</DialogTitle>
        <DialogContent sx={{ pt: 1.5 }}>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                required
                label="Téléphone de livraison"
                value={deliveryPhone}
                onChange={(e) => setDeliveryPhone(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth required>
                <InputLabel>Ville</InputLabel>
                <Select value={deliveryCity} onChange={(e) => setDeliveryCity(e.target.value)} label="Ville">
                  {CITIES.map((c) => (
                    <MenuItem key={c} value={c}>{c}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={8}>
              <TextField
                fullWidth
                required
                label="Adresse de livraison"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth required>
                <InputLabel>Créneau</InputLabel>
                <Select value={deliveryTimeSlot} onChange={(e) => setDeliveryTimeSlot(e.target.value)} label="Créneau">
                  {TIME_SLOTS.map((t) => (
                    <MenuItem key={t} value={t}>{t}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Notes (optionnel)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Grid>
          </Grid>

          <Box sx={{ mt: 2.5, p: 1.5, bgcolor: '#F4F7F5', borderRadius: '10px', border: '1px solid #E3EAE5' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#174B32', mb: 1 }}>
              Ajouter des produits
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
              <FormControl size="small" sx={{ flex: 2, minWidth: 180, bgcolor: '#FFFFFF' }}>
                <InputLabel>Produit</InputLabel>
                <Select value={selectedProdId} onChange={(e) => setSelectedProdId(e.target.value)} label="Produit">
                  {products.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.name_fr} ({p.quantity} {p.unit} — {p.selling_price} DH)
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                size="small"
                type="number"
                label="Qté"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                inputProps={{ min: 0.1, step: 'any', style: { width: 65 } }}
                sx={{ bgcolor: '#FFFFFF' }}
              />
              <Button
                type="button"
                variant="outlined"
                startIcon={<Plus size={15} />}
                onClick={handleAddItem}
                sx={{ borderColor: '#218C35', color: '#218C35' }}
              >
                Ajouter
              </Button>
            </Box>

            {items.length > 0 && (
              <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                {items.map((item) => {
                  const prod = products.find((p) => p.id === item.product_id)
                  return (
                    <Paper
                      key={item.product_id}
                      elevation={0}
                      sx={{ px: 1.5, py: 0.75, display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #E3EAE5' }}
                    >
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {prod?.name_fr || item.product_id} × {item.quantity} {prod?.unit || ''}
                      </Typography>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => setItems((prev) => prev.filter((i) => i.product_id !== item.product_id))}
                      >
                        <Trash2 size={14} />
                      </IconButton>
                    </Paper>
                  )
                })}
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={onClose}>Annuler</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={createMutation.isPending || items.length === 0}
            sx={{ bgcolor: '#218C35', '&:hover': { bgcolor: '#174B32' } }}
          >
            {createMutation.isPending ? 'Création...' : 'Créer la commande'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

