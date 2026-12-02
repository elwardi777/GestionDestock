import React, { useEffect, useMemo, useState } from 'react'
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  InputAdornment,
  Skeleton,
  TextField,
  Typography,
} from '@mui/material'
import { CheckCircle2, Info } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'
import { settingsApi } from '../../../services/api'
import { COLORS } from '../../../theme/theme'

interface SettingsFormState {
  company_name: string
  company_email: string
  company_phone: string
  company_address: string
  delivery_fee: string
  min_order_amount: string
  free_delivery_threshold: string
}

const INITIAL_FORM: SettingsFormState = {
  company_name: 'DFL Fresh',
  company_email: '',
  company_phone: '',
  company_address: '',
  delivery_fee: '15',
  min_order_amount: '50',
  free_delivery_threshold: '200',
}

const formatTimestamp = (iso?: string) => {
  if (!iso) return null
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return null
  }
}

const inputSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '10px',
    bgcolor: '#FFFFFF',
    '& fieldset': { borderColor: '#DCE5DF' },
    '&:hover fieldset': { borderColor: '#9BBFAD' },
    '&.Mui-focused fieldset': { borderColor: '#087A3D', borderWidth: '1.5px' },
  },
  '& .MuiOutlinedInput-input': {
    py: 1.2,
    fontSize: '0.92rem',
  },
}

const labelSx = {
  fontSize: '0.82rem',
  fontWeight: 600,
  color: '#172B21',
  mb: 0.75,
  display: 'block',
}

const SettingsPage: React.FC = () => {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const [form, setForm] = useState<SettingsFormState>(INITIAL_FORM)
  const [savedForm, setSavedForm] = useState<SettingsFormState>(INITIAL_FORM)
  const [errors, setErrors] = useState<Partial<Record<keyof SettingsFormState, string>>>({})

  const { data, isLoading } = useQuery({
    queryKey: ['app-settings'],
    queryFn: () => settingsApi.get().then((r) => r.data),
  })

  useEffect(() => {
    if (data && Object.keys(data).length > 0) {
      const next: SettingsFormState = {
        company_name: data.company_name || 'DFL Fresh',
        company_email: data.company_email || data.email || '',
        company_phone: data.company_phone || data.phone || '',
        company_address: data.company_address || data.address || '',
        delivery_fee: String(data.delivery_fee ?? 15),
        min_order_amount: String(data.min_order_amount ?? 50),
        free_delivery_threshold: String(data.free_delivery_threshold ?? 200),
      }
      setForm(next)
      setSavedForm(next)
      setErrors({})
    }
  }, [data])

  const hasChanges = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(savedForm),
    [form, savedForm]
  )

  const updateMutation = useMutation({
    mutationFn: async (payload: object) => {
      const res = await settingsApi.update(payload)
      return res.data
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['app-settings'], updated)
      queryClient.invalidateQueries({ queryKey: ['app-settings'] })
      enqueueSnackbar('Paramètres enregistrés avec succès', { variant: 'success' })
    },
    onError: (err: any) => {
      enqueueSnackbar(err?.response?.data?.detail || "Erreur lors de l'enregistrement", {
        variant: 'error',
      })
    },
  })

  const validate = () => {
    const nextErrors: Partial<Record<keyof SettingsFormState, string>> = {}
    if (!form.company_name.trim()) nextErrors.company_name = "Le nom de l'entreprise est requis"
    if (!form.company_email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.company_email.trim())) {
      nextErrors.company_email = 'Email professionnel invalide'
    }
    if (!form.company_phone.trim()) nextErrors.company_phone = 'Le téléphone est requis'
    if (!form.company_address.trim()) nextErrors.company_address = "L'adresse est requise"

    const fee = parseFloat(form.delivery_fee)
    const minOrder = parseFloat(form.min_order_amount)
    const freeThresh = parseFloat(form.free_delivery_threshold)

    if (Number.isNaN(fee) || fee < 0) nextErrors.delivery_fee = 'Montant invalide'
    if (Number.isNaN(minOrder) || minOrder < 0) nextErrors.min_order_amount = 'Montant invalide'
    if (Number.isNaN(freeThresh) || freeThresh < 0) {
      nextErrors.free_delivery_threshold = 'Montant invalide'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate() || updateMutation.isPending) return
    updateMutation.mutate({
      company_name: form.company_name.trim(),
      company_email: form.company_email.trim(),
      company_phone: form.company_phone.trim(),
      company_address: form.company_address.trim(),
      email: form.company_email.trim(),
      phone: form.company_phone.trim(),
      address: form.company_address.trim(),
      delivery_fee: parseFloat(form.delivery_fee) || 0,
      min_order_amount: parseFloat(form.min_order_amount) || 0,
      free_delivery_threshold: parseFloat(form.free_delivery_threshold) || 0,
    })
  }

  const handleCancel = () => {
    setForm(savedForm)
    setErrors({})
  }

  const previewMinOrder = Number(form.min_order_amount || 0)
  const previewFee = Number(form.delivery_fee || 0)
  const previewFree = Number(form.free_delivery_threshold || 0)
  const lastUpdatedLabel = formatTimestamp(data?.updated_at)

  return (
    <Box sx={{ maxWidth: 1040, mx: 'auto' }} className="dfl-fade-in">
      {/* Page Header */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'flex-end' },
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography
            variant="caption"
            sx={{ color: COLORS.textSecondary, fontWeight: 600, display: 'block', mb: 0.5 }}
          >
            Administration &nbsp;&gt;&nbsp; Paramètres
          </Typography>
          <Typography variant="h4" sx={{ fontWeight: 800, color: COLORS.textPrimary, lineHeight: 1.2 }}>
            Paramètres du système
          </Typography>
          <Typography variant="body2" sx={{ color: COLORS.textSecondary, mt: 0.5 }}>
            Gérez les informations de votre entreprise et les règles de livraison.
          </Typography>
        </Box>

        <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
          <Chip
            icon={
              !hasChanges ? (
                <CheckCircle2 size={14} color="#087A3D" />
              ) : undefined
            }
            label={hasChanges ? 'Modifications non enregistrées' : 'Enregistré'}
            size="small"
            sx={{
              bgcolor: hasChanges ? '#FEF3C7' : '#E8F5EC',
              color: hasChanges ? '#B45309' : '#087A3D',
              fontWeight: 700,
              fontSize: '0.76rem',
              px: 0.5,
            }}
          />
          {lastUpdatedLabel && (
            <Typography variant="caption" sx={{ color: COLORS.textSecondary, display: 'block', mt: 0.5 }}>
              Dernière modification : {lastUpdatedLabel}
            </Typography>
          )}
        </Box>
      </Box>

      {isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Skeleton variant="rounded" height={240} sx={{ borderRadius: '16px' }} />
          <Skeleton variant="rounded" height={260} sx={{ borderRadius: '16px' }} />
        </Box>
      ) : (
        <form onSubmit={handleSave} noValidate>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Card 1 – Informations de l'entreprise */}
            <Card
              elevation={0}
              sx={{
                bgcolor: '#FFFFFF',
                border: `1px solid ${COLORS.border}`,
                borderRadius: '16px',
                boxShadow: '0 2px 12px rgba(6, 78, 53, 0.04)',
              }}
            >
              <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5 }}>
                  <Box sx={{ width: 4, height: 22, bgcolor: '#087A3D', borderRadius: 99 }} />
                  <Typography variant="h6" sx={{ fontWeight: 700, color: COLORS.textPrimary }}>
                    Informations de l'entreprise
                  </Typography>
                </Box>

                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 2.5,
                  }}
                >
                  <Box>
                    <Typography component="label" sx={labelSx}>
                      Nom de l'entreprise <span style={{ color: '#DC2626' }}>*</span>
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      sx={inputSx}
                      value={form.company_name}
                      onChange={(e) => setForm((p) => ({ ...p, company_name: e.target.value }))}
                      error={Boolean(errors.company_name)}
                      helperText={errors.company_name}
                    />
                  </Box>

                  <Box>
                    <Typography component="label" sx={labelSx}>
                      Email professionnel <span style={{ color: '#DC2626' }}>*</span>
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      type="email"
                      sx={inputSx}
                      value={form.company_email}
                      onChange={(e) => setForm((p) => ({ ...p, company_email: e.target.value }))}
                      error={Boolean(errors.company_email)}
                      helperText={errors.company_email}
                    />
                  </Box>

                  <Box>
                    <Typography component="label" sx={labelSx}>
                      Téléphone <span style={{ color: '#DC2626' }}>*</span>
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      sx={inputSx}
                      value={form.company_phone}
                      onChange={(e) => setForm((p) => ({ ...p, company_phone: e.target.value }))}
                      error={Boolean(errors.company_phone)}
                      helperText={errors.company_phone}
                    />
                  </Box>

                  <Box>
                    <Typography component="label" sx={labelSx}>
                      Adresse <span style={{ color: '#DC2626' }}>*</span>
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      sx={inputSx}
                      value={form.company_address}
                      onChange={(e) => setForm((p) => ({ ...p, company_address: e.target.value }))}
                      error={Boolean(errors.company_address)}
                      helperText={errors.company_address}
                    />
                  </Box>
                </Box>
              </CardContent>
            </Card>

            {/* Card 2 – Configuration de livraison */}
            <Card
              elevation={0}
              sx={{
                bgcolor: '#FFFFFF',
                border: `1px solid ${COLORS.border}`,
                borderRadius: '16px',
                boxShadow: '0 2px 12px rgba(6, 78, 53, 0.04)',
              }}
            >
              <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
                <Box sx={{ mb: 2.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{ width: 4, height: 22, bgcolor: '#087A3D', borderRadius: 99 }} />
                    <Typography variant="h6" sx={{ fontWeight: 700, color: COLORS.textPrimary }}>
                      Configuration de livraison
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ color: COLORS.textSecondary, mt: 0.5, ml: 2.5 }}>
                    Définissez les règles de livraison et de commande.
                  </Typography>
                </Box>

                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(3, 1fr)' },
                    gap: 2.5,
                    mb: 3,
                  }}
                >
                  <Box>
                    <Typography component="label" sx={labelSx}>
                      Frais de livraison
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      inputProps={{ min: 0, step: '0.01' }}
                      sx={inputSx}
                      value={form.delivery_fee}
                      onChange={(e) => setForm((p) => ({ ...p, delivery_fee: e.target.value }))}
                      error={Boolean(errors.delivery_fee)}
                      helperText={errors.delivery_fee}
                      InputProps={{
                        endAdornment: (
                          <InputAdornment position="end">
                            <Typography variant="caption" sx={{ fontWeight: 700, color: COLORS.textSecondary }}>
                              DH
                            </Typography>
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Box>

                  <Box>
                    <Typography component="label" sx={labelSx}>
                      Commande minimum
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      inputProps={{ min: 0, step: '0.01' }}
                      sx={inputSx}
                      value={form.min_order_amount}
                      onChange={(e) => setForm((p) => ({ ...p, min_order_amount: e.target.value }))}
                      error={Boolean(errors.min_order_amount)}
                      helperText={errors.min_order_amount}
                      InputProps={{
                        endAdornment: (
                          <InputAdornment position="end">
                            <Typography variant="caption" sx={{ fontWeight: 700, color: COLORS.textSecondary }}>
                              DH
                            </Typography>
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Box>

                  <Box>
                    <Typography component="label" sx={labelSx}>
                      Seuil de livraison gratuite
                    </Typography>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      inputProps={{ min: 0, step: '0.01' }}
                      sx={inputSx}
                      value={form.free_delivery_threshold}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, free_delivery_threshold: e.target.value }))
                      }
                      error={Boolean(errors.free_delivery_threshold)}
                      helperText={errors.free_delivery_threshold}
                      InputProps={{
                        endAdornment: (
                          <InputAdornment position="end">
                            <Typography variant="caption" sx={{ fontWeight: 700, color: COLORS.textSecondary }}>
                              DH
                            </Typography>
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Box>
                </Box>

                {/* Delivery Rules Preview */}
                <Box
                  sx={{
                    p: 2,
                    borderRadius: '12px',
                    bgcolor: '#F2FAF5',
                    border: '1px solid #C6E6D1',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 1.5,
                  }}
                >
                  <Info size={18} color="#087A3D" style={{ flexShrink: 0, marginTop: 2 }} />
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#064E35' }}>
                      Aperçu des règles de livraison
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#1F4B37', mt: 0.25, lineHeight: 1.5 }}>
                      Les commandes à partir de <strong>{previewMinOrder} DH</strong> sont acceptées. Des frais
                      de livraison de <strong>{previewFee} DH</strong> s&apos;appliquent, et la livraison devient
                      gratuite à partir de <strong>{previewFree} DH</strong>.
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'flex-end',
                flexDirection: { xs: 'column-reverse', sm: 'row' },
                gap: 1.5,
              }}
            >
              <Button
                type="button"
                variant="outlined"
                onClick={handleCancel}
                disabled={!hasChanges || updateMutation.isPending}
                sx={{
                  bgcolor: '#FFFFFF',
                  borderColor: COLORS.border,
                  color: COLORS.textPrimary,
                  borderRadius: '10px',
                  px: 2.5,
                  py: 1,
                  textTransform: 'none',
                  fontWeight: 600,
                  '&:hover': { borderColor: '#B8C9BF', bgcolor: '#F9FBFA' },
                }}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={!hasChanges || updateMutation.isPending}
                sx={{
                  bgcolor: COLORS.darkGreen,
                  color: '#FFFFFF',
                  borderRadius: '10px',
                  px: 3,
                  py: 1,
                  textTransform: 'none',
                  fontWeight: 600,
                  boxShadow: 'none',
                  '&:hover': { bgcolor: '#043826', boxShadow: 'none' },
                }}
              >
                {updateMutation.isPending ? 'Enregistrement...' : 'Enregistrer les modifications'}
              </Button>
            </Box>
          </Box>
        </form>
      )}
    </Box>
  )
}

export default SettingsPage
