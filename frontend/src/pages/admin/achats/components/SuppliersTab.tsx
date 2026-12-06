import React, { useEffect, useState } from 'react'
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
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  Switch,
  FormControlLabel,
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
import { MapPin, Pencil, Phone, Plus, Search, Trash2, Truck } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../../components/notifications/ToastProvider'
import { fournisseursApi } from '../../../../services/api'
import { COLORS } from '../../../../theme/theme'
import { Supplier } from '../../../../types'
import { formatCurrency } from '../../../../utils/currency'
import MobilePagination from '../../../../components/pagination/MobilePagination'

const ITEMS_PER_PAGE = 6

interface Props {
  suppliers: Supplier[]
  isLoading: boolean
  search: string
  onSearchChange: (val: string) => void
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

const EMPTY_FORM = {
  name: '',
  phone: '',
  address: '',
  contact_info: '',
  notes: '',
  is_active: true,
}

export const SuppliersTab: React.FC<Props> = ({
  suppliers,
  isLoading,
  search,
  onSearchChange,
  canCreate,
  canUpdate,
  canDelete,
}) => {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [confirmDelete, setConfirmDelete] = useState<Supplier | null>(null)
  const [mobilePage, setMobilePage] = useState(1)
  const totalMobilePages = Math.ceil(suppliers.length / ITEMS_PER_PAGE)
  const paginatedMobileSuppliers = suppliers.slice(
    (mobilePage - 1) * ITEMS_PER_PAGE,
    mobilePage * ITEMS_PER_PAGE
  )

  useEffect(() => {
    setMobilePage(1)
  }, [suppliers.length, search])

  const openCreate = () => {
    setEditingSupplier(null)
    setForm(EMPTY_FORM)
    setDialogOpen(true)
  }

  const openEdit = (supplier: Supplier) => {
    setEditingSupplier(supplier)
    setForm({
      name: supplier.name || '',
      phone: supplier.phone || '',
      address: supplier.address || '',
      contact_info: supplier.contact_info || '',
      notes: supplier.notes || '',
      is_active: supplier.is_active !== false,
    })
    setDialogOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: (payload: typeof EMPTY_FORM) =>
      editingSupplier
        ? fournisseursApi.update(editingSupplier.id, payload)
        : fournisseursApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fournisseurs'] })
      setDialogOpen(false)
      enqueueSnackbar(
        editingSupplier ? 'Fournisseur mis à jour' : 'Fournisseur ajouté',
        { variant: 'success' }
      )
    },
    onError: (err: any) => {
      enqueueSnackbar(err?.response?.data?.detail || 'Erreur lors de la sauvegarde', {
        variant: 'error',
      })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => fournisseursApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fournisseurs'] })
      setConfirmDelete(null)
      enqueueSnackbar('Fournisseur supprimé', { variant: 'success' })
    },
    onError: (err: any) => {
      setConfirmDelete(null)
      enqueueSnackbar(err?.response?.data?.detail || 'Suppression impossible', {
        variant: 'error',
      })
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return
    saveMutation.mutate({
      ...form,
      name: form.name.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      contact_info: form.contact_info.trim(),
      notes: form.notes.trim(),
    })
  }

  return (
    <Box>
      <Card sx={{ mb: 2.5 }}>
        <CardContent
          sx={{
            py: 1.75,
            '&:last-child': { pb: 1.75 },
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 1.5,
          }}
        >
          <TextField
            size="small"
            placeholder="Rechercher un fournisseur, téléphone, adresse..."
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
          {canCreate && (
            <Button
              variant="contained"
              startIcon={<Plus size={16} />}
              onClick={openCreate}
              sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}
            >
              Nouveau fournisseur
            </Button>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} variant="rounded" height={54} />
            ))}
          </CardContent>
        </Card>
      ) : suppliers.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <Truck size={36} color={COLORS.textSecondary} style={{ opacity: 0.5, marginBottom: 8 }} />
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
              Aucun fournisseur enregistré
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
              Ajoutez vos fournisseurs pour les sélectionner lors de vos achats.
            </Typography>
            {canCreate && (
              <Button
                variant="contained"
                startIcon={<Plus size={16} />}
                onClick={openCreate}
                sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}
              >
                Ajouter un fournisseur
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <TableContainer
            component={Paper}
            sx={{ display: { xs: 'none', md: 'block' }, borderRadius: '14px' }}
          >
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Fournisseur</TableCell>
                  <TableCell>Téléphone</TableCell>
                  <TableCell>Adresse</TableCell>
                  <TableCell>Contact / Notes</TableCell>
                  <TableCell align="right">Achats</TableCell>
                  <TableCell align="center">Statut</TableCell>
                  {(canUpdate || canDelete) && <TableCell align="center">Actions</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {suppliers.map((s) => (
                  <TableRow key={s.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {s.name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{s.phone || '—'}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                        {s.address || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{s.contact_info || '—'}</Typography>
                      {s.notes && (
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                          {s.notes}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {s.purchase_count || 0} achat{(s.purchase_count || 0) > 1 ? 's' : ''}
                      </Typography>
                      {(s.total_spent || 0) > 0 && (
                        <Typography variant="caption" sx={{ color: COLORS.primaryGreen, fontWeight: 600 }}>
                          {formatCurrency(s.total_spent || 0)}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        size="small"
                        label={s.is_active !== false ? 'Actif' : 'Inactif'}
                        color={s.is_active !== false ? 'success' : 'default'}
                      />
                    </TableCell>
                    {(canUpdate || canDelete) && (
                      <TableCell align="center">
                        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.5 }}>
                          {canUpdate && (
                            <Tooltip title="Modifier">
                              <IconButton size="small" onClick={() => openEdit(s)}>
                                <Pencil size={15} />
                              </IconButton>
                            </Tooltip>
                          )}
                          {canDelete && (
                            <Tooltip title="Supprimer">
                              <IconButton size="small" color="error" onClick={() => setConfirmDelete(s)}>
                                <Trash2 size={15} />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {/* Mobile Cards */}
          <Box sx={{ display: { xs: 'flex', md: 'none' }, flexDirection: 'column', gap: 1.5 }}>
            {paginatedMobileSuppliers.map((s) => (
              <Card key={s.id}>
                <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      {s.name}
                    </Typography>
                    <Chip
                      size="small"
                      label={s.is_active !== false ? 'Actif' : 'Inactif'}
                      color={s.is_active !== false ? 'success' : 'default'}
                    />
                  </Box>
                  {s.phone && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5, color: 'text.secondary' }}>
                      <Phone size={14} />
                      <Typography variant="body2">{s.phone}</Typography>
                    </Box>
                  )}
                  {s.address && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5, color: 'text.secondary' }}>
                      <MapPin size={14} />
                      <Typography variant="body2">{s.address}</Typography>
                    </Box>
                  )}
                  {s.contact_info && (
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 0.5 }}>
                      Contact : {s.contact_info}
                    </Typography>
                  )}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1.25, pt: 1, borderTop: `1px solid ${COLORS.border}` }}>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: COLORS.primaryGreen }}>
                      {s.purchase_count || 0} achat{(s.purchase_count || 0) > 1 ? 's' : ''} •{' '}
                      {formatCurrency(s.total_spent || 0)}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      {canUpdate && (
                        <IconButton size="small" onClick={() => openEdit(s)}>
                          <Pencil size={15} />
                        </IconButton>
                      )}
                      {canDelete && (
                        <IconButton size="small" color="error" onClick={() => setConfirmDelete(s)}>
                          <Trash2 size={15} />
                        </IconButton>
                      )}
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Box>

          <MobilePagination
            currentPage={mobilePage}
            totalPages={totalMobilePages}
            onPageChange={setMobilePage}
            totalItems={suppliers.length}
            itemsPerPage={ITEMS_PER_PAGE}
          />
        </>
      )}

      {/* Add / Edit Supplier Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSubmit}>
          <DialogTitle sx={{ fontWeight: 700 }}>
            {editingSupplier ? `Modifier — ${editingSupplier.name}` : 'Nouveau fournisseur'}
          </DialogTitle>
          <DialogContent sx={{ pt: 2 }}>
            <Grid container spacing={2} sx={{ mt: 0.25 }}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  required
                  label="Nom du fournisseur"
                  placeholder="Ex: Ferme Al Baraka"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Téléphone"
                  placeholder="Ex: 0612345678"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Informations de contact"
                  placeholder="Nom du contact, email..."
                  value={form.contact_info}
                  onChange={(e) => setForm((p) => ({ ...p, contact_info: e.target.value }))}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Adresse"
                  placeholder="Ex: Marché de gros, Casablanca"
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Notes"
                  multiline
                  minRows={2}
                  placeholder="Spécialités, conditions de paiement..."
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </Grid>
              {editingSupplier && (
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={form.is_active}
                        onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                        color="primary"
                      />
                    }
                    label="Fournisseur actif"
                  />
                </Grid>
              )}
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setDialogOpen(false)}>Annuler</Button>
            <Button
              type="submit"
              variant="contained"
              disabled={!form.name.trim() || saveMutation.isPending}
              sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}
            >
              {saveMutation.isPending ? 'Enregistrement...' : 'Enregistrer'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Confirm Delete Dialog */}
      <Dialog open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Supprimer ce fournisseur ?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Voulez-vous vraiment supprimer <strong>{confirmDelete?.name}</strong> ?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setConfirmDelete(null)}>Annuler</Button>
          <Button
            color="error"
            variant="contained"
            disabled={deleteMutation.isPending}
            onClick={() => confirmDelete && deleteMutation.mutate(confirmDelete.id)}
          >
            Supprimer
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
