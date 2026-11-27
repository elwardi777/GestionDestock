import React, { useState } from 'react'
import {
  Box, Typography, Card, CardContent, Button, Table, TableHead, TableBody,
  TableRow, TableCell, TableContainer, Paper, IconButton, Chip, Avatar,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem,
  Select, FormControl, InputLabel, Switch, FormControlLabel, Grid,
  Divider, Tooltip, Autocomplete
} from '@mui/material'
import { Plus, Trash2, Power, Shield, Pencil } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'
import { usersApi, permissionsApi } from '../../../services/api'
import { COLORS } from '../../../theme/theme'
import { User } from '../../../types'
import { useLiveSync } from '../../../ws'

const ROLE_COLORS: Record<string, string> = {
  administrator: '#17472D',
  gestionnaire: '#0288d1',
  commercial: '#7b1fa2',
  livreur: '#ed6c02',
  client: '#9e9e9e',
}

const SUGGESTED_QUARTIERS = [
  'Maarif', 'Derb Sultan', 'Gauthier', 'Racine', 'Anfa', 'Bourgogne',
  'Ain Sebaa', 'Hay Hassani', 'Sidi Maarouf', 'Oulfa', 'Bernoussi'
]

const parseQuartiers = (q?: string | string[]): string[] => {
  if (Array.isArray(q)) {
    return Array.from(new Set(q.map(s => String(s).trim()).filter(Boolean)))
  }
  return Array.from(new Set((q || '').split(',').map(s => s.trim()).filter(Boolean)))
}

const DEFAULT_FORM = {
  full_name: '',
  email: '',
  phone: '',
  password: '',
  role: 'gestionnaire',
  cities: [] as string[],
  city_quartiers: {} as Record<string, string[]>,
  quartiers: [] as string[],
  visibility_mode: 'own_only' as 'own_only' | 'all_filtered',
  is_active: true,
  permissions: {} as Record<string, Record<string, boolean>>,
}

const UsersPage: React.FC = () => {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()
  const [dialog, setDialog] = useState<{ open: boolean; mode: 'create' | 'edit' | 'permissions'; user?: any }>({ open: false, mode: 'create' })
  const [form, setForm] = useState({ ...DEFAULT_FORM })
  const [roleFilter, setRoleFilter] = useState('')
  const [geoDialogOpen, setGeoDialogOpen] = useState(false)
  const [newCity, setNewCity] = useState('')
  const [selectedGeoCity, setSelectedGeoCity] = useState('Casablanca')
  const [newQuartier, setNewQuartier] = useState('')

  const { data: modulesData } = useQuery({
    queryKey: ['permission-modules'],
    queryFn: () => permissionsApi.modules().then(r => r.data),
  })

  const { data: geoData } = useQuery({
    queryKey: ['users-geography'],
    queryFn: () => usersApi.geography().then(r => r.data),
  })

  const geographyCatalog: Record<string, string[]> = geoData?.geography || {
    Casablanca: SUGGESTED_QUARTIERS,
  }
  const availableCities = Object.keys(geographyCatalog)

  const { data: usersData, refetch: refetchUsers } = useQuery({
    queryKey: ['users', roleFilter],
    queryFn: () => usersApi.list({ role: roleFilter || undefined }).then(r => r.data),
    refetchInterval: 30000,
  })

  useLiveSync(['users', 'presence', 'geography'], () => {
    queryClient.invalidateQueries({ queryKey: ['users-geography'] })
    queryClient.invalidateQueries({ queryKey: ['users'] })
    refetchUsers()
  })

  const createMutation = useMutation({
    mutationFn: (data: object) => usersApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setDialog({ open: false, mode: 'create' })
      enqueueSnackbar('Utilisateur créé', { variant: 'success' })
    },
    onError: (err: any) => enqueueSnackbar(err.response?.data?.detail || 'Erreur', { variant: 'error' }),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: object }) => usersApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setDialog({ open: false, mode: 'create' })
      enqueueSnackbar('Compte mis à jour', { variant: 'success' })
    },
    onError: (err: any) => enqueueSnackbar(err.response?.data?.detail || 'Erreur', { variant: 'error' }),
  })

  const updatePermsMutation = useMutation({
    mutationFn: ({ id, permissions }: { id: string; permissions: object }) => usersApi.updatePermissions(id, permissions),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setDialog({ open: false, mode: 'permissions' })
      enqueueSnackbar('Permissions mises à jour', { variant: 'success' })
    },
    onError: (err: any) => enqueueSnackbar(err.response?.data?.detail || 'Erreur', { variant: 'error' }),
  })

  const toggleMutation = useMutation({
    mutationFn: (id: string) => usersApi.toggleStatus(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      enqueueSnackbar('Statut mis à jour', { variant: 'success' })
    },
    onError: (err: any) => enqueueSnackbar(err.response?.data?.detail || 'Erreur', { variant: 'error' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => usersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      enqueueSnackbar('Utilisateur supprimé', { variant: 'success' })
    },
    onError: (err: any) => enqueueSnackbar(err.response?.data?.detail || 'Erreur', { variant: 'error' }),
  })

  const refreshGeography = async () => {
    await queryClient.invalidateQueries({ queryKey: ['users-geography'] })
  }

  const handleAddCity = async () => {
    const city = newCity.trim()
    if (!city) return
    try {
      const response = await usersApi.addCity(city)
      await refreshGeography()
      setSelectedGeoCity(city)
      setNewCity('')
      enqueueSnackbar(response.data?.message || 'Ville ajoutée', { variant: 'success' })
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.detail || 'Impossible d’ajouter la ville', { variant: 'error' })
    }
  }

  const handleAddQuartier = async () => {
    const quartier = newQuartier.trim()
    if (!selectedGeoCity || !quartier) return
    try {
      const response = await usersApi.addQuartier(selectedGeoCity, quartier)
      await refreshGeography()
      setNewQuartier('')
      enqueueSnackbar(response.data?.message || 'Quartier ajouté', { variant: 'success' })
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.detail || 'Impossible d’ajouter le quartier', { variant: 'error' })
    }
  }

  const handleRenameCity = async (city: string) => {
    const value = window.prompt('Nouveau nom de la ville :', city)?.trim()
    if (!value || value === city) return
    try {
      await usersApi.renameCity(city, value)
      await refreshGeography()
      if (selectedGeoCity === city) setSelectedGeoCity(value)
      enqueueSnackbar('Ville modifiée', { variant: 'success' })
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.detail || 'Impossible de modifier la ville', { variant: 'error' })
    }
  }

  const handleDeleteCity = async (city: string) => {
    if (!window.confirm(`Supprimer la ville « ${city} » du catalogue ?`)) return
    try {
      await usersApi.deleteCity(city)
      await refreshGeography()
      if (selectedGeoCity === city) setSelectedGeoCity('')
      enqueueSnackbar('Ville supprimée', { variant: 'success' })
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.detail || 'Impossible de supprimer la ville', { variant: 'error' })
    }
  }

  const handleRenameQuartier = async (city: string, quartier: string) => {
    const value = window.prompt('Nouveau nom du quartier :', quartier)?.trim()
    if (!value || value === quartier) return
    try {
      await usersApi.renameQuartier(city, quartier, value)
      await refreshGeography()
      enqueueSnackbar('Quartier modifié', { variant: 'success' })
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.detail || 'Impossible de modifier le quartier', { variant: 'error' })
    }
  }

  const handleDeleteQuartier = async (city: string, quartier: string) => {
    if (!window.confirm(`Supprimer « ${quartier} » de ${city} ?`)) return
    try {
      await usersApi.deleteQuartier(city, quartier)
      await refreshGeography()
      enqueueSnackbar('Quartier supprimé', { variant: 'success' })
    } catch (err: any) {
      enqueueSnackbar(err.response?.data?.detail || 'Impossible de supprimer le quartier', { variant: 'error' })
    }
  }

  const handlePermChange = (module: string, action: string, value: boolean) => {
    setForm(prev => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [module]: { ...(prev.permissions[module] || {}), [action]: value }
      }
    }))
  }

  const handleSelectAll = (module: string, actions: string[], value: boolean) => {
    const modulePerms = actions.reduce((acc, a) => ({ ...acc, [a]: value }), {})
    setForm(prev => ({ ...prev, permissions: { ...prev.permissions, [module]: modulePerms } }))
  }

  const openCreate = () => {
    setForm({ ...DEFAULT_FORM })
    setDialog({ open: true, mode: 'create' })
  }

  const openEdit = (user: any) => {
    const existingCq: Record<string, string[]> = user.city_quartiers && typeof user.city_quartiers === 'object'
      ? user.city_quartiers
      : {}
    const existingCities: string[] = Array.isArray(user.cities) && user.cities.length > 0
      ? user.cities
      : Object.keys(existingCq)
    const existingQuartiers = parseQuartiers(user.quartiers?.length ? user.quartiers : user.quartier)

    setForm({
      ...DEFAULT_FORM,
      full_name: user.full_name || '',
      email: user.email || '',
      phone: user.phone || '',
      role: user.role || 'gestionnaire',
      cities: existingCities,
      city_quartiers: existingCq,
      quartiers: existingQuartiers,
      visibility_mode: user.visibility_mode === 'all_filtered' ? 'all_filtered' : 'own_only',
      is_active: user.is_active ?? true,
    })
    setDialog({ open: true, mode: 'edit', user })
  }

  const openPermissions = (user: User) => {
    setForm({ ...DEFAULT_FORM, permissions: user.permissions || {} })
    setDialog({ open: true, mode: 'permissions', user })
  }

  const supportsGeoAssignment = (role: string) =>
    role === 'commercial' || role === 'administrator' || role === 'admin'

  const handleSubmit = () => {
    const canHaveGeo = supportsGeoAssignment(form.role)
    const cleanCities = canHaveGeo ? form.cities : []
    const cleanCityQuartiers: Record<string, string[]> = {}
    if (canHaveGeo) {
      cleanCities.forEach((city) => {
        cleanCityQuartiers[city] = Array.from(new Set((form.city_quartiers[city] || []).map(q => q.trim()).filter(Boolean)))
      })
    }
    const flatFromCities = Object.values(cleanCityQuartiers).flat()
    const cleanQuartiers = canHaveGeo
      ? Array.from(new Set(cleanCities.length > 0 ? flatFromCities : form.quartiers))
      : []
    const joinedQuartiers = cleanQuartiers.join(', ')

    if (dialog.mode === 'create') {
      createMutation.mutate({
        ...form,
        cities: cleanCities,
        city_quartiers: cleanCityQuartiers,
        quartiers: cleanQuartiers,
        quartier: canHaveGeo ? (joinedQuartiers || null) : null,
        visibility_mode: form.role === 'commercial' ? form.visibility_mode : undefined,
      })
    } else if (dialog.mode === 'edit' && dialog.user) {
      updateMutation.mutate({
        id: dialog.user.id,
        data: {
          full_name: form.full_name,
          phone: form.phone,
          role: form.role,
          is_active: form.is_active,
          cities: cleanCities,
          city_quartiers: cleanCityQuartiers,
          quartiers: cleanQuartiers,
          quartier: joinedQuartiers,
          visibility_mode: form.role === 'commercial' ? form.visibility_mode : undefined,
        },
      })
    } else if (dialog.mode === 'permissions' && dialog.user) {
      updatePermsMutation.mutate({ id: dialog.user.id, permissions: form.permissions })
    }
  }

  const isCommercial = form.role === 'commercial'
  const showGeoSection = supportsGeoAssignment(form.role)
  const showPermissions = dialog.mode === 'create' && (form.role === 'gestionnaire' || form.role === 'livreur' || form.role === 'commercial')
  const modules = modulesData || {}
  const quartierOptions = Array.from(
    new Set([
      ...SUGGESTED_QUARTIERS,
      ...(usersData?.users || []).flatMap((u: any) =>
        parseQuartiers(u.quartiers?.length ? u.quartiers : u.quartier)
      ),
    ])
  )

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, color: COLORS.textPrimary }}>Gestion des Utilisateurs</Typography>
          <Typography variant="body2" sx={{ color: COLORS.textSecondary }}>Gérez les comptes et les permissions RBAC</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <Button variant="outlined" onClick={() => setGeoDialogOpen(true)}
            sx={{ borderColor: COLORS.primaryGreen, color: COLORS.primaryGreen, whiteSpace: 'nowrap' }}>
            Gérer villes & quartiers
          </Button>
          <Button variant="contained" startIcon={<Plus size={16} />} onClick={openCreate}
            sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}>
            Créer un compte
          </Button>
        </Box>
      </Box>

      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Filtrer par rôle</InputLabel>
            <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} label="Filtrer par rôle">
              <MenuItem value="">Tous</MenuItem>
              <MenuItem value="administrator">Administrateur</MenuItem>
              <MenuItem value="gestionnaire">Gestionnaire</MenuItem>
              <MenuItem value="commercial">Commercial</MenuItem>
              <MenuItem value="livreur">Livreur</MenuItem>
              <MenuItem value="client">Client</MenuItem>
            </Select>
          </FormControl>
        </CardContent>
      </Card>

      <TableContainer
        component={Paper}
        sx={{
          borderRadius: 2,
          width: '100%',
          maxWidth: '100%',
          overflowX: 'hidden',
          display: { xs: 'none', lg: 'block' },
        }}
      >
        <Table
          size="small"
          sx={{
            width: '100%',
            minWidth: 0,
            tableLayout: 'fixed',
            '& .MuiTableCell-root': {
              px: 0.75,
              py: 1.1,
              verticalAlign: 'middle',
              boxSizing: 'border-box',
              overflow: 'hidden',
            },
            '& .MuiTableCell-head': {
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
              lineHeight: 1.15,
              fontSize: '0.66rem',
              fontWeight: 700,
              py: 1.25,
            },
          }}
        >
          <colgroup>
            <col style={{ width: '18%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '14%' }} />
          </colgroup>
          <TableHead>
            <TableRow>
              <TableCell>Utilisateur</TableCell>
              <TableCell>Rôle</TableCell>
              <TableCell>Quartier(s) / Accès</TableCell>
              <TableCell>Téléphone</TableCell>
              <TableCell align="center">Statut du compte</TableCell>
              <TableCell align="center">Statut de connexion</TableCell>
              <TableCell>Créé le</TableCell>
              <TableCell
                align="center"
                sx={{
                  width: '14%',
                  whiteSpace: 'normal',
                  textAlign: 'center',
                  backgroundColor: '#f5f7f5',
                }}
              >
                Actions
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(usersData?.users || []).map((user: any) => {
              const userQuartiers = parseQuartiers(user.quartiers?.length ? user.quartiers : user.quartier)
              return (
                <TableRow key={user.id} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                      <Avatar sx={{ bgcolor: ROLE_COLORS[user.role] || COLORS.primaryGreen, width: 32, height: 32, fontSize: '0.8rem', flexShrink: 0 }}>
                        {user.full_name?.charAt(0).toUpperCase()}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', lineHeight: 1.25, overflowWrap: 'anywhere' }}>
                          {user.full_name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontSize: '0.71rem', display: 'block', lineHeight: 1.25, overflowWrap: 'anywhere' }}>
                          {user.email}
                        </Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={user.role}
                      size="small"
                      sx={{
                        bgcolor: `${ROLE_COLORS[user.role] || COLORS.primaryGreen}20`,
                        color: ROLE_COLORS[user.role] || COLORS.primaryGreen,
                        fontWeight: 600,
                        fontSize: '0.7rem',
                        height: 22,
                        maxWidth: '100%',
                        '& .MuiChip-label': { px: 0.9 },
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    {(user.role === 'commercial' || (user.cities?.length > 0 || userQuartiers.length > 0)) ? (
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.4 }}>
                        {Array.isArray(user.cities) && user.cities.length > 0 && (
                          <Box sx={{ display: 'flex', gap: 0.4, flexWrap: 'wrap' }}>
                            {user.cities.map((c: string) => (
                              <Chip key={c} label={c} size="small" color="primary" variant="outlined" sx={{ fontWeight: 700, fontSize: '0.66rem', height: 19, '& .MuiChip-label': { px: 0.7 } }} />
                            ))}
                          </Box>
                        )}
                        <Box sx={{ display: 'flex', gap: 0.4, flexWrap: 'wrap' }}>
                          {userQuartiers.length > 0 ? (
                            userQuartiers.map(q => (
                              <Chip key={q} label={q} size="small" variant="outlined" sx={{ fontWeight: 600, fontSize: '0.68rem', height: 20, '& .MuiChip-label': { px: 0.75 } }} />
                            ))
                          ) : (
                            <Typography variant="caption" sx={{ fontWeight: 600 }}>Non défini</Typography>
                          )}
                        </Box>
                        {user.role === 'commercial' && (
                          <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontSize: '0.68rem', lineHeight: 1.2 }}>
                            {user.visibility_mode === 'all_filtered' ? 'Tout voir + filtres' : 'Son périmètre uniquement'}
                          </Typography>
                        )}
                      </Box>
                    ) : (
                      <Typography variant="body2" sx={{ color: COLORS.textSecondary }}>—</Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontSize: '0.78rem', overflowWrap: 'anywhere' }}>
                      {user.phone}
                    </Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Chip
                      label={user.is_active ? 'Actif' : 'Suspendu'}
                      size="small"
                      color={user.is_active ? 'success' : 'error'}
                      sx={{ fontSize: '0.7rem', height: 22, '& .MuiChip-label': { px: 0.9 } }}
                    />
                  </TableCell>
                  <TableCell align="center">
                    {user.is_online ? (
                      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.3, borderRadius: 99, bgcolor: '#E8F5E9' }}>
                        <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#238B32', flexShrink: 0 }} />
                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#17472D', fontSize: '0.7rem', whiteSpace: 'nowrap' }}>
                          En ligne
                        </Typography>
                      </Box>
                    ) : (
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.2 }}>
                        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.3, borderRadius: 99, bgcolor: '#F1F3F2' }}>
                          <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#9E9E9E', flexShrink: 0 }} />
                          <Typography variant="caption" sx={{ fontWeight: 600, color: '#616161', fontSize: '0.7rem', whiteSpace: 'nowrap' }}>
                            Hors ligne
                          </Typography>
                        </Box>
                        {(user.last_seen || user.last_login) && (
                          <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontSize: '0.65rem', lineHeight: 1.15 }}>
                            {new Date(user.last_seen || user.last_login).toLocaleString('fr-FR', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </Typography>
                        )}
                      </Box>
                    )}
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                      {new Date(user.created_at).toLocaleDateString('fr-FR')}
                    </Typography>
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{
                      width: '14%',
                      whiteSpace: 'normal',
                      textAlign: 'center',
                      backgroundColor: '#fff',
                    }}
                  >
                    <Box sx={{ display: 'flex', gap: 0.15, justifyContent: 'center', flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => openEdit(user)} sx={{ color: '#0288d1', p: 0.35, flexShrink: 0 }}>
                          <Pencil size={14} />
                        </IconButton>
                      </Tooltip>
                      {(user.role === 'gestionnaire' || user.role === 'livreur' || user.role === 'commercial') && (
                        <Tooltip title="Permissions">
                          <IconButton size="small" onClick={() => openPermissions(user)} sx={{ color: COLORS.primaryGreen, p: 0.35, flexShrink: 0 }}>
                            <Shield size={14} />
                          </IconButton>
                        </Tooltip>
                      )}
                      <Tooltip title={user.is_active ? 'Suspendre' : 'Activer'}>
                        <IconButton size="small" onClick={() => toggleMutation.mutate(user.id)} sx={{ color: user.is_active ? '#ed6c02' : COLORS.primaryGreen, p: 0.35, flexShrink: 0 }}>
                          <Power size={14} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton size="small" onClick={() => { if (window.confirm('Supprimer cet utilisateur?')) deleteMutation.mutate(user.id) }} color="error" sx={{ p: 0.35, flexShrink: 0 }}>
                          <Trash2 size={14} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Mobile & Tablet Card View */}
      <Box sx={{ display: { xs: 'flex', lg: 'none' }, flexDirection: 'column', gap: 1.5 }}>
        {(usersData?.users || []).map((user: any) => {
          const userQuartiers = parseQuartiers(user.quartiers?.length ? user.quartiers : user.quartier)
          return (
            <Card key={user.id} sx={{ borderRadius: 2 }}>
              <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5, mb: 1.25 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                    <Avatar sx={{ bgcolor: ROLE_COLORS[user.role] || COLORS.primaryGreen, width: 36, height: 36, fontSize: '0.875rem', flexShrink: 0 }}>
                      {user.full_name?.charAt(0).toUpperCase()}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{user.full_name}</Typography>
                      <Typography variant="caption" sx={{ color: COLORS.textSecondary, display: 'block', overflowWrap: 'anywhere' }}>{user.email}</Typography>
                    </Box>
                  </Box>
                  <Chip
                    label={user.role}
                    size="small"
                    sx={{ bgcolor: `${ROLE_COLORS[user.role] || COLORS.primaryGreen}20`, color: ROLE_COLORS[user.role] || COLORS.primaryGreen, fontWeight: 600 }}
                  />
                </Box>

                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', mb: 1.25 }}>
                  <Chip label={user.is_active ? 'Actif' : 'Suspendu'} size="small" color={user.is_active ? 'success' : 'error'} />
                  {user.is_online ? (
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.3, borderRadius: 99, bgcolor: '#E8F5E9' }}>
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#238B32' }} />
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#17472D' }}>En ligne</Typography>
                    </Box>
                  ) : (
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.3, borderRadius: 99, bgcolor: '#F1F3F2' }}>
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#9E9E9E' }} />
                      <Typography variant="caption" sx={{ fontWeight: 600, color: '#616161' }}>
                        Hors ligne
                        {(user.last_seen || user.last_login) ? ` (${new Date(user.last_seen || user.last_login).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })})` : ''}
                      </Typography>
                    </Box>
                  )}
                </Box>

                {user.role === 'commercial' && (
                  <Box sx={{ mb: 1.25 }}>
                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mb: 0.25 }}>
                      {userQuartiers.length > 0 ? userQuartiers.map(q => (
                        <Chip key={q} label={q} size="small" variant="outlined" sx={{ fontWeight: 600, fontSize: '0.7rem' }} />
                      )) : <Typography variant="caption" sx={{ fontWeight: 600 }}>Aucun quartier</Typography>}
                    </Box>
                    <Typography variant="caption" sx={{ color: COLORS.textSecondary }}>
                      {user.visibility_mode === 'all_filtered' ? 'Tout voir + filtres' : 'Son périmètre uniquement'}
                    </Typography>
                  </Box>
                )}

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1, borderTop: `1px solid ${COLORS.border}` }}>
                  <Box>
                    <Typography variant="caption" sx={{ color: COLORS.textSecondary, display: 'block' }}>{user.phone}</Typography>
                    <Typography variant="caption" sx={{ color: COLORS.textSecondary }}>Créé le {new Date(user.created_at).toLocaleDateString('fr-FR')}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 0.5 }}>
                    <IconButton size="small" onClick={() => openEdit(user)} sx={{ color: '#0288d1' }}><Pencil size={15} /></IconButton>
                    {(user.role === 'gestionnaire' || user.role === 'livreur' || user.role === 'commercial') && (
                      <IconButton size="small" onClick={() => openPermissions(user)} sx={{ color: COLORS.primaryGreen }}><Shield size={15} /></IconButton>
                    )}
                    <IconButton size="small" onClick={() => toggleMutation.mutate(user.id)} sx={{ color: user.is_active ? '#ed6c02' : COLORS.primaryGreen }}><Power size={15} /></IconButton>
                    <IconButton size="small" onClick={() => { if (window.confirm('Supprimer cet utilisateur?')) deleteMutation.mutate(user.id) }} color="error"><Trash2 size={15} /></IconButton>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          )
        })}
      </Box>

      <Dialog open={geoDialogOpen} onClose={() => setGeoDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Gestion des villes et quartiers</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Typography variant="body2" sx={{ color: COLORS.textSecondary, mb: 2 }}>
            Le catalogue est partagé par les formulaires d’affectation. Seul l’administrateur peut le modifier.
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={8}>
              <TextField fullWidth label="Nouvelle ville" value={newCity}
                onChange={(e) => setNewCity(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleAddCity() } }} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Button fullWidth variant="contained" startIcon={<Plus size={16} />} onClick={() => void handleAddCity()}
                sx={{ height: 56, bgcolor: COLORS.primaryGreen }}>Ajouter la ville</Button>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Ville à gérer</InputLabel>
                <Select value={selectedGeoCity} label="Ville à gérer"
                  onChange={(e) => setSelectedGeoCity(e.target.value)}>
                  {availableCities.map(city => <MenuItem key={city} value={city}>{city}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            {selectedGeoCity && (
              <>
                <Grid item xs={12} sm={8}>
                  <TextField fullWidth label={`Nouveau quartier — ${selectedGeoCity}`} value={newQuartier}
                    onChange={(e) => setNewQuartier(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleAddQuartier() } }} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Button fullWidth variant="contained" startIcon={<Plus size={16} />} onClick={() => void handleAddQuartier()}
                    sx={{ height: 56, bgcolor: COLORS.primaryGreen }}>Ajouter quartier</Button>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>Quartiers enregistrés ({(geographyCatalog[selectedGeoCity] || []).length})</Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {(geographyCatalog[selectedGeoCity] || []).map(quartier => (
                      <Chip key={quartier} label={quartier} variant="outlined"
                        onDelete={() => void handleDeleteQuartier(selectedGeoCity, quartier)}
                        deleteIcon={<Trash2 size={14} />}
                        onClick={() => handleRenameQuartier(selectedGeoCity, quartier)} />
                    ))}
                  </Box>
                </Grid>
                <Grid item xs={12}>
                  <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                    <Button onClick={() => handleRenameCity(selectedGeoCity)}>Renommer la ville</Button>
                    <Button color="error" onClick={() => void handleDeleteCity(selectedGeoCity)}>Supprimer la ville</Button>
                  </Box>
                </Grid>
              </>
            )}
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setGeoDialogOpen(false)}>Fermer</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog.open && dialog.mode !== 'permissions'} onClose={() => setDialog({ open: false, mode: 'create' })} maxWidth="sm" fullWidth>
        <DialogTitle>{dialog.mode === 'edit' ? 'Modifier le compte' : 'Créer un compte'}</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12}><TextField fullWidth label="Nom complet" value={form.full_name} onChange={(e) => setForm(p => ({ ...p, full_name: e.target.value }))} required /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth label="Email" type="email" value={form.email} disabled={dialog.mode === 'edit'} onChange={(e) => setForm(p => ({ ...p, email: e.target.value }))} required /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth label="Téléphone" value={form.phone} onChange={(e) => setForm(p => ({ ...p, phone: e.target.value }))} /></Grid>
            {dialog.mode === 'create' && (
              <Grid item xs={12}><TextField fullWidth label="Mot de passe" type="password" value={form.password} onChange={(e) => setForm(p => ({ ...p, password: e.target.value }))} required /></Grid>
            )}
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Rôle</InputLabel>
                <Select value={form.role} onChange={(e) => setForm(p => ({ ...p, role: e.target.value }))} label="Rôle">
                  <MenuItem value="gestionnaire">Gestionnaire</MenuItem>
                  <MenuItem value="commercial">Commercial</MenuItem>
                  <MenuItem value="livreur">Livreur</MenuItem>
                  <MenuItem value="administrator">Administrateur</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControlLabel control={<Switch checked={form.is_active} onChange={(e) => setForm(p => ({ ...p, is_active: e.target.checked }))} color="primary" />} label="Compte actif" />
            </Grid>

            {showGeoSection && (
              <>
                <Grid item xs={12}>
                  <Autocomplete
                    multiple
                    options={availableCities}
                    value={form.cities}
                    onChange={(_, newValue) => {
                      const nextCities = Array.from(new Set(newValue.map(v => v.trim()).filter(Boolean)))
                      setForm(p => {
                        const nextCq: Record<string, string[]> = {}
                        nextCities.forEach(c => {
                          nextCq[c] = p.city_quartiers[c] || []
                        })
                        return {
                          ...p,
                          cities: nextCities,
                          city_quartiers: nextCq,
                        }
                      })
                    }}
                    renderTags={(value: readonly string[], getTagProps) =>
                      value.map((option: string, index: number) => (
                        <Chip color="primary" variant="outlined" label={option} size="small" {...getTagProps({ index })} key={option} />
                      ))
                    }
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Étape 1 — Ville(s) assignée(s)"
                        placeholder="Sélectionnez une ville du catalogue"
                        helperText="Pour ajouter une nouvelle ville, utilisez « Gérer villes & quartiers »"
                      />
                    )}
                  />
                </Grid>

                {form.cities.map((city) => {
                  const cityOptions = Array.from(new Set([
                    ...(geographyCatalog[city] || []),
                    ...(form.city_quartiers[city] || []),
                  ]))
                  return (
                    <Grid item xs={12} key={city}>
                      <Autocomplete
                        multiple
                        options={cityOptions}
                        value={form.city_quartiers[city] || []}
                        onChange={(_, newValue) => {
                          const cleaned = Array.from(new Set(newValue.map(v => v.trim()).filter(Boolean)))
                          setForm(p => ({
                            ...p,
                            city_quartiers: {
                              ...p.city_quartiers,
                              [city]: cleaned,
                            },
                          }))
                        }}
                        renderTags={(value: readonly string[], getTagProps) =>
                          value.map((option: string, index: number) => (
                            <Chip variant="outlined" label={option} size="small" {...getTagProps({ index })} key={option} />
                          ))
                        }
                        renderInput={(params) => (
                          <TextField
                            {...params}
                            label={`Étape 2 — Quartiers (${city})`}
                            placeholder={`Sélectionnez les quartiers de ${city}`}
                            helperText={`Sélectionnez uniquement les quartiers enregistrés pour ${city}`}
                          />
                        )}
                      />
                    </Grid>
                  )
                })}

                {form.cities.length === 0 && (
                  <Grid item xs={12}>
                    <Autocomplete
                      multiple
                      options={quartierOptions}
                      value={form.quartiers}
                      onChange={(_, newValue) =>
                        setForm(p => ({
                          ...p,
                          quartiers: Array.from(new Set(newValue.map(v => v.trim()).filter(Boolean))),
                        }))
                      }
                      renderTags={(value: readonly string[], getTagProps) =>
                        value.map((option: string, index: number) => (
                          <Chip variant="outlined" label={option} size="small" {...getTagProps({ index })} key={option} />
                        ))
                      }
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Quartier(s) assigné(s)"
                          placeholder="Sélectionnez un quartier enregistré"
                          helperText="Les nouveaux quartiers doivent d’abord être ajoutés au catalogue"
                        />
                      )}
                    />
                  </Grid>
                )}

                {isCommercial && (
                  <Grid item xs={12}>
                    <FormControl fullWidth>
                      <InputLabel>Visibilité des données</InputLabel>
                      <Select
                        value={form.visibility_mode}
                        onChange={(e) => setForm(p => ({ ...p, visibility_mode: e.target.value as 'own_only' | 'all_filtered' }))}
                        label="Visibilité des données"
                      >
                        <MenuItem value="own_only">Son périmètre uniquement</MenuItem>
                        <MenuItem value="all_filtered">Tout voir + filtrer</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                )}
              </>
            )}
          </Grid>

          {showPermissions && Object.keys(modules).length > 0 && (
            <>
              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>Permissions</Typography>
              {Object.entries(modules).map(([module, data]: [string, any]) => (
                <Box key={module} sx={{ mb: 1.5, p: 1.5, bgcolor: '#F5F7F5', borderRadius: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{data.label}</Typography>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      <Button size="small" onClick={() => handleSelectAll(module, data.actions, true)} sx={{ fontSize: '0.65rem', py: 0.25 }}>Tout</Button>
                      <Button size="small" onClick={() => handleSelectAll(module, data.actions, false)} sx={{ fontSize: '0.65rem', py: 0.25 }}>Aucun</Button>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {data.actions.map((action: string) => (
                      <FormControlLabel key={action} control={
                        <Switch size="small" checked={!!(form.permissions[module]?.[action])} onChange={(e) => handlePermChange(module, action, e.target.checked)} />
                      } label={<Typography variant="caption">{action}</Typography>} />
                    ))}
                  </Box>
                </Box>
              ))}
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDialog({ open: false, mode: 'create' })}>Annuler</Button>
          <Button variant="contained" onClick={handleSubmit} sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}>
            {dialog.mode === 'edit' ? 'Enregistrer' : 'Créer'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog.open && dialog.mode === 'permissions'} onClose={() => setDialog({ open: false, mode: 'permissions' })} maxWidth="sm" fullWidth>
        <DialogTitle>Permissions — {dialog.user?.full_name}</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {Object.entries(modules).map(([module, data]: [string, any]) => (
            <Box key={module} sx={{ mb: 1.5, p: 1.5, bgcolor: '#F5F7F5', borderRadius: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{data.label}</Typography>
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  <Button size="small" onClick={() => handleSelectAll(module, data.actions, true)} sx={{ fontSize: '0.65rem', py: 0.25 }}>Tout</Button>
                  <Button size="small" onClick={() => handleSelectAll(module, data.actions, false)} sx={{ fontSize: '0.65rem', py: 0.25 }}>Aucun</Button>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {data.actions.map((action: string) => (
                  <FormControlLabel key={action} control={
                    <Switch size="small" checked={!!(form.permissions[module]?.[action])} onChange={(e) => handlePermChange(module, action, e.target.checked)} />
                  } label={<Typography variant="caption">{action}</Typography>} />
                ))}
              </Box>
            </Box>
          ))}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDialog({ open: false, mode: 'permissions' })}>Annuler</Button>
          <Button variant="contained" onClick={handleSubmit} sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}>
            Enregistrer
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default UsersPage
