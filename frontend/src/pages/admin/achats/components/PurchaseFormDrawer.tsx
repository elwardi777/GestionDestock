import React, { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Divider,
  Drawer,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
} from '@mui/material'
import { FileUp, Info, Plus, Trash2, UploadCloud, X } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../../components/notifications/ToastProvider'
import { achatsApi, fournisseursApi } from '../../../../services/api'
import { COLORS } from '../../../../theme/theme'
import { ProcurementNeedItem, Product, PurchaseCharge, Supplier } from '../../../../types'
import { formatCurrency } from '../../../../utils/currency'
import { CHARGE_TYPE_OPTIONS, formatQty } from '../achatsConstants'

interface Props {
  open: boolean
  initialNeed: ProcurementNeedItem | null
  products: Product[]
  suppliers: Supplier[]
  canCreateSupplier: boolean
  onClose: () => void
  onSuccess: () => void
}

interface ChargeRow {
  localId: string
  type: string
  amount: string
  description: string
  allocable: boolean
}

const todayIso = () => new Date().toISOString().slice(0, 10)

export const PurchaseFormDrawer: React.FC<Props> = ({
  open,
  initialNeed,
  products,
  suppliers,
  canCreateSupplier,
  onClose,
  onSuccess,
}) => {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [unitPrice, setUnitPrice] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(todayIso())
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceUrl, setInvoiceUrl] = useState<string | null>(null)
  const [invoiceFileName, setInvoiceFileName] = useState('')
  const [uploadingInvoice, setUploadingInvoice] = useState(false)
  const [notes, setNotes] = useState('')
  const [charges, setCharges] = useState<ChargeRow[]>([])
  const [linkedNeedIds, setLinkedNeedIds] = useState<string[]>([])
  const [formError, setFormError] = useState('')

  // Quick inline supplier creation state
  const [quickSupplierOpen, setQuickSupplierOpen] = useState(false)
  const [quickSupplierName, setQuickSupplierName] = useState('')
  const [quickSupplierPhone, setQuickSupplierPhone] = useState('')

  useEffect(() => {
    if (!open) return
    setFormError('')
    setInvoiceNumber('')
    setInvoiceUrl(null)
    setInvoiceFileName('')
    setNotes('')
    setCharges([])
    setPurchaseDate(todayIso())
    setQuickSupplierOpen(false)
    setQuickSupplierName('')
    setQuickSupplierPhone('')

    if (initialNeed && initialNeed.product_id) {
      const matched = products.find((p) => p.id === initialNeed.product_id)
      const suggestedQty =
        initialNeed.to_purchase > 0 ? initialNeed.to_purchase : initialNeed.total_requested
      setProductId(initialNeed.product_id)
      setQuantity(String(suggestedQty))
      const defaultPrice =
        matched?.purchase_price ?? initialNeed.last_purchase_price ?? 0
      setUnitPrice(defaultPrice > 0 ? String(defaultPrice) : '')
      setLinkedNeedIds(initialNeed.need_ids || [])
    } else {
      setProductId('')
      setQuantity('')
      setUnitPrice('')
      setLinkedNeedIds([])
    }
    setSupplierId('')
  }, [open, initialNeed, products])

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) || null,
    [products, productId]
  )

  const activeSuppliers = useMemo(
    () => suppliers.filter((s) => s.is_active !== false),
    [suppliers]
  )

  const selectedSupplier = useMemo(
    () => activeSuppliers.find((s) => s.id === supplierId) || null,
    [activeSuppliers, supplierId]
  )

  const calculations = useMemo(() => {
    const qtyNum = parseFloat(quantity.replace(',', '.')) || 0
    const priceNum = parseFloat(unitPrice.replace(',', '.')) || 0
    const subtotal = qtyNum * priceNum
    let totalCharges = 0
    let allocableCharges = 0
    for (const c of charges) {
      const amt = parseFloat(c.amount.replace(',', '.')) || 0
      if (amt > 0) {
        totalCharges += amt
        if (c.allocable) allocableCharges += amt
      }
    }
    const totalCost = subtotal + totalCharges
    const effectiveUnitCost = qtyNum > 0 ? (subtotal + allocableCharges) / qtyNum : priceNum
    return {
      qtyNum,
      priceNum,
      subtotal,
      totalCharges,
      allocableCharges,
      totalCost,
      effectiveUnitCost,
    }
  }, [quantity, unitPrice, charges])

  const createPurchaseMutation = useMutation({
    mutationFn: (payload: object) => achatsApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['achats-needs'] })
      queryClient.invalidateQueries({ queryKey: ['achats-summary'] })
      queryClient.invalidateQueries({ queryKey: ['achats-list'] })
      queryClient.invalidateQueries({ queryKey: ['fournisseurs'] })
      enqueueSnackbar('Achat enregistré (en attente de réception)', { variant: 'success' })
      onSuccess()
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.detail || "Erreur lors de l'enregistrement de l'achat"
      setFormError(msg)
      enqueueSnackbar(msg, { variant: 'error' })
    },
  })

  const createSupplierMutation = useMutation({
    mutationFn: (payload: object) => fournisseursApi.create(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['fournisseurs'] })
      if (res.data?.id) {
        setSupplierId(res.data.id)
      }
      setQuickSupplierOpen(false)
      setQuickSupplierName('')
      setQuickSupplierPhone('')
      enqueueSnackbar('Fournisseur créé et sélectionné', { variant: 'success' })
    },
    onError: (err: any) => {
      enqueueSnackbar(err?.response?.data?.detail || 'Impossible de créer le fournisseur', {
        variant: 'error',
      })
    },
  })

  const handleAddCharge = () => {
    setCharges((prev) => [
      ...prev,
      {
        localId: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'transport',
        amount: '',
        description: '',
        allocable: true,
      },
    ])
  }

  const handleUpdateCharge = (localId: string, patch: Partial<ChargeRow>) => {
    setCharges((prev) => prev.map((c) => (c.localId === localId ? { ...c, ...patch } : c)))
  }

  const handleRemoveCharge = (localId: string) => {
    setCharges((prev) => prev.filter((c) => c.localId !== localId))
  }

  const handleInvoiceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingInvoice(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await achatsApi.uploadInvoice(fd)
      setInvoiceUrl(res.data.invoice_url)
      setInvoiceFileName(res.data.filename || file.name)
      enqueueSnackbar('Facture jointe avec succès', { variant: 'success' })
    } catch (err: any) {
      enqueueSnackbar(err?.response?.data?.detail || 'Échec du téléversement', {
        variant: 'error',
      })
    } finally {
      setUploadingInvoice(false)
      e.target.value = ''
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')

    if (!productId) {
      setFormError('Veuillez sélectionner un produit.')
      return
    }
    const qty = parseFloat(quantity.replace(',', '.'))
    if (isNaN(qty) || qty <= 0) {
      setFormError('La quantité achetée doit être strictement positive.')
      return
    }
    const price = parseFloat(unitPrice.replace(',', '.'))
    if (isNaN(price) || price < 0) {
      setFormError("Le prix unitaire d'achat doit être un nombre positif.")
      return
    }
    if (!supplierId) {
      setFormError('Veuillez sélectionner un fournisseur.')
      return
    }
    if (!purchaseDate) {
      setFormError("Veuillez indiquer la date d'achat.")
      return
    }

    const parsedCharges: PurchaseCharge[] = []
    for (const row of charges) {
      const amt = parseFloat(row.amount.replace(',', '.'))
      if (isNaN(amt) || amt < 0) {
        setFormError('Chaque charge doit avoir un montant valide (≥ 0 DH).')
        return
      }
      if (amt > 0 || row.description.trim()) {
        parsedCharges.push({
          type: row.type,
          amount: Number(amt.toFixed(2)),
          description: row.description.trim(),
          allocable: row.allocable,
        })
      }
    }

    createPurchaseMutation.mutate({
      product_id: productId,
      quantity_ordered: Number(qty.toFixed(4)),
      unit_price: Number(price.toFixed(2)),
      supplier_id: supplierId,
      purchase_date: purchaseDate,
      invoice_number: invoiceNumber.trim(),
      invoice_url: invoiceUrl,
      notes: notes.trim(),
      charges: parsedCharges,
      linked_need_ids: linkedNeedIds,
    })
  }

  const unitLabel = selectedProduct?.unit || initialNeed?.unit || 'kg'

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 580 },
          maxWidth: '100vw',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 0,
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: 3,
          py: 2.25,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: `1px solid ${COLORS.border}`,
          bgcolor: 'background.paper',
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, color: COLORS.darkGreen }}>
            Enregistrer un achat
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {initialNeed
              ? `Approvisionnement pour ${initialNeed.product_name}`
              : 'Nouvel achat fournisseur'}
          </Typography>
        </Box>
        <IconButton onClick={onClose} size="small" aria-label="Fermer">
          <X size={20} />
        </IconButton>
      </Box>

      {/* Form Body */}
      <Box
        component="form"
        id="purchase-form"
        onSubmit={handleSubmit}
        sx={{
          flex: 1,
          overflowY: 'auto',
          px: 3,
          py: 2.5,
          display: 'flex',
          flexDirection: 'column',
          gap: 2.25,
        }}
      >
        {formError && (
          <Alert severity="error" sx={{ borderRadius: '10px' }}>
            {formError}
          </Alert>
        )}

        <Alert severity="info" icon={<Info size={18} />} sx={{ borderRadius: '10px' }}>
          L'enregistrement crée l'achat sans augmenter le stock. Le stock est mis à jour uniquement
          lors de la confirmation de réception.
        </Alert>

        {/* Product Selection */}
        <Autocomplete
          options={products.filter((p) => p.is_active !== false)}
          value={selectedProduct}
          onChange={(_, val) => {
            setProductId(val ? val.id : '')
            if (val && !unitPrice && val.purchase_price > 0) {
              setUnitPrice(String(val.purchase_price))
            }
          }}
          getOptionLabel={(opt) => `${opt.name_fr} (${opt.unit})`}
          renderOption={(props, opt) => (
            <li {...props} key={opt.id}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {opt.name_fr}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Stock : {formatQty(opt.quantity)} {opt.unit}
                </Typography>
              </Box>
            </li>
          )}
          renderInput={(params) => (
            <TextField
              {...params}
              required
              label="Produit"
              placeholder="Rechercher un produit..."
            />
          )}
        />

        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              required
              label="Quantité achetée"
              type="number"
              inputProps={{ min: 0.01, step: 'any' }}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              helperText={
                initialNeed && initialNeed.to_purchase > 0
                  ? `Quantité suggérée : ${formatQty(initialNeed.to_purchase)} ${unitLabel}`
                  : undefined
              }
              InputProps={{
                endAdornment: <InputAdornment position="end">{unitLabel}</InputAdornment>,
              }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              required
              label="Prix unitaire d'achat (DH)"
              type="number"
              inputProps={{ min: 0, step: 'any' }}
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              InputProps={{
                endAdornment: <InputAdornment position="end">DH / {unitLabel}</InputAdornment>,
              }}
            />
          </Grid>
        </Grid>

        {/* Supplier Selection + Quick Add */}
        <Box>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
            <Autocomplete
              fullWidth
              options={activeSuppliers}
              value={selectedSupplier}
              onChange={(_, val) => setSupplierId(val ? val.id : '')}
              getOptionLabel={(opt) => (opt.phone ? `${opt.name} (${opt.phone})` : opt.name)}
              noOptionsText="Aucun fournisseur disponible"
              renderInput={(params) => (
                <TextField
                  {...params}
                  required
                  label="Fournisseur"
                  placeholder="Sélectionner un fournisseur..."
                />
              )}
            />
            {canCreateSupplier && (
              <Button
                variant="outlined"
                onClick={() => setQuickSupplierOpen((v) => !v)}
                sx={{
                  height: 56,
                  minWidth: 'auto',
                  px: 1.75,
                  borderColor: COLORS.primaryGreen,
                  color: COLORS.primaryGreen,
                  whiteSpace: 'nowrap',
                }}
                startIcon={<Plus size={16} />}
              >
                Nouveau
              </Button>
            )}
          </Box>

          {quickSupplierOpen && (
            <Paper
              elevation={0}
              sx={{
                mt: 1.5,
                p: 1.75,
                bgcolor: COLORS.background,
                border: `1px solid ${COLORS.border}`,
                borderRadius: '10px',
              }}
            >
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 1 }}>
                Ajout rapide de fournisseur
              </Typography>
              <Grid container spacing={1.25} alignItems="center">
                <Grid item xs={12} sm={5}>
                  <TextField
                    size="small"
                    fullWidth
                    label="Nom *"
                    value={quickSupplierName}
                    onChange={(e) => setQuickSupplierName(e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField
                    size="small"
                    fullWidth
                    label="Téléphone"
                    value={quickSupplierPhone}
                    onChange={(e) => setQuickSupplierPhone(e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} sm={3}>
                  <Button
                    fullWidth
                    size="small"
                    variant="contained"
                    disabled={!quickSupplierName.trim() || createSupplierMutation.isPending}
                    onClick={() =>
                      createSupplierMutation.mutate({
                        name: quickSupplierName.trim(),
                        phone: quickSupplierPhone.trim(),
                      })
                    }
                    sx={{ bgcolor: COLORS.primaryGreen, height: 40 }}
                  >
                    Ajouter
                  </Button>
                </Grid>
              </Grid>
            </Paper>
          )}
        </Box>

        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              required
              type="date"
              label="Date d'achat"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Numéro de facture (optionnel)"
              placeholder="Ex: FAC-2026-041"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
            />
          </Grid>
        </Grid>

        {/* Optional Invoice File Upload */}
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <Button
              component="label"
              variant="outlined"
              size="small"
              disabled={uploadingInvoice}
              startIcon={<UploadCloud size={16} />}
              sx={{ borderColor: COLORS.border, color: 'text.primary' }}
            >
              {uploadingInvoice ? 'Téléversement...' : 'Joindre une facture (PDF / Image)'}
              <input
                type="file"
                hidden
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={handleInvoiceUpload}
              />
            </Button>
            {invoiceUrl && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <FileUp size={15} color={COLORS.primaryGreen} />
                <Typography variant="caption" sx={{ fontWeight: 600, color: COLORS.primaryGreen }}>
                  {invoiceFileName || 'Facture jointe'}
                </Typography>
                <IconButton
                  size="small"
                  onClick={() => {
                    setInvoiceUrl(null)
                    setInvoiceFileName('')
                  }}
                >
                  <X size={14} />
                </IconButton>
              </Box>
            )}
          </Box>
        </Box>

        <TextField
          fullWidth
          label="Notes (optionnel)"
          multiline
          minRows={2}
          placeholder="Observations sur la qualité, livraison prévue..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <Divider />

        {/* Optional Charges Section */}
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.25 }}>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Charges additionnelles (optionnel)
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Transport, carburant, chargement, emballage, main-d'œuvre...
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Plus size={15} />}
              onClick={handleAddCharge}
              sx={{ borderColor: COLORS.primaryGreen, color: COLORS.primaryGreen }}
            >
              Ajouter une charge
            </Button>
          </Box>

          {charges.length > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {charges.map((row) => (
                <Paper
                  key={row.localId}
                  elevation={0}
                  sx={{
                    p: 1.5,
                    bgcolor: COLORS.background,
                    border: `1px solid ${COLORS.border}`,
                    borderRadius: '10px',
                  }}
                >
                  <Grid container spacing={1.25} alignItems="center">
                    <Grid item xs={12} sm={5}>
                      <FormControl fullWidth size="small">
                        <InputLabel>Type</InputLabel>
                        <Select
                          value={row.type}
                          label="Type"
                          onChange={(e) => handleUpdateCharge(row.localId, { type: e.target.value })}
                        >
                          {CHARGE_TYPE_OPTIONS.map((opt) => (
                            <MenuItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={10} sm={5}>
                      <TextField
                        size="small"
                        fullWidth
                        required
                        type="number"
                        label="Montant (DH)"
                        inputProps={{ min: 0, step: 'any' }}
                        value={row.amount}
                        onChange={(e) => handleUpdateCharge(row.localId, { amount: e.target.value })}
                      />
                    </Grid>
                    <Grid item xs={2} sm={2} sx={{ textAlign: 'right' }}>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleRemoveCharge(row.localId)}
                        aria-label="Supprimer cette charge"
                      >
                        <Trash2 size={16} />
                      </IconButton>
                    </Grid>
                    <Grid item xs={12}>
                      <TextField
                        size="small"
                        fullWidth
                        label="Détails / Description"
                        placeholder="Ex: Camion marché de gros..."
                        value={row.description}
                        onChange={(e) =>
                          handleUpdateCharge(row.localId, { description: e.target.value })
                        }
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <FormControlLabel
                        sx={{ m: 0 }}
                        control={
                          <Checkbox
                            size="small"
                            checked={row.allocable}
                            onChange={(e) =>
                              handleUpdateCharge(row.localId, { allocable: e.target.checked })
                            }
                          />
                        }
                        label={
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            Inclure dans le coût unitaire du produit (charge directe d'acquisition)
                          </Typography>
                        }
                      />
                    </Grid>
                  </Grid>
                </Paper>
              ))}
            </Box>
          )}
        </Box>

        {/* Live Totals Summary */}
        <Paper
          elevation={0}
          sx={{
            p: 2,
            bgcolor: COLORS.lightGreen,
            border: '1px solid #BBF7D0',
            borderRadius: '12px',
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Sous-total produit
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {formatCurrency(calculations.subtotal)}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Total des charges
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {formatCurrency(calculations.totalCharges)}
            </Typography>
          </Box>
          <Divider sx={{ my: 1, borderColor: 'rgba(21, 128, 61, 0.2)' }} />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 0.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: COLORS.darkGreen }}>
              Coût total d'achat
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 800, color: COLORS.primaryGreen }}>
              {formatCurrency(calculations.totalCost)}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="caption" sx={{ color: COLORS.darkGreen }}>
              Coût unitaire réel (charges allouables incluses)
            </Typography>
            <Typography variant="caption" sx={{ fontWeight: 800, color: COLORS.darkGreen }}>
              {formatCurrency(calculations.effectiveUnitCost)} / {unitLabel}
            </Typography>
          </Box>
        </Paper>
      </Box>

      {/* Footer Actions */}
      <Box
        sx={{
          px: 3,
          py: 2,
          borderTop: `1px solid ${COLORS.border}`,
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 1.5,
          bgcolor: 'background.paper',
        }}
      >
        <Button onClick={onClose} disabled={createPurchaseMutation.isPending}>
          Annuler
        </Button>
        <Button
          type="submit"
          form="purchase-form"
          variant="contained"
          disabled={createPurchaseMutation.isPending}
          sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen }, px: 3 }}
        >
          {createPurchaseMutation.isPending ? 'Enregistrement...' : "Enregistrer l'achat"}
        </Button>
      </Box>
    </Drawer>
  )
}
