import React, { useState, useMemo } from 'react'
import {
  Box, Typography, Card, CardContent, Button, Table, TableHead, TableBody,
  TableRow, TableCell, TableContainer, Paper, IconButton, Chip, Avatar,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem,
  Select, FormControl, InputLabel, Switch, FormControlLabel, Grid,
  Divider, Autocomplete, InputAdornment, Menu, ListItemIcon, ListItemText
} from '@mui/material'
import { Plus, Trash2, Power, Shield, Pencil, Search, MoreHorizontal, MapPin, ChevronRight } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'
import { usersApi, permissionsApi } from '../../../services/api'
import { COLORS } from '../../../theme/theme'
import { User } from '../../../types'
import { useLiveSync } from '../../../ws'

const UI_COLORS = {
  primary: '#087A3D',
  darkGreen: '#064E32',
  lightGreen: '#E8F5EC',
  bg: '#F7F9F8',
  white: '#FFFFFF',
  textPrimary: '#172B24',
  textSecondary: '#718078',
  border: '#E5EBE7',
}

const ROLE_BADGE_STYLES: Record<string, { label: string; bg: string; color: string }> = {
  administrator: { label: 'Administrateur', bg: '#E8F5EC', color: '#087A3D' },
  gestionnaire: { label: 'Gestionnaire', bg: '#E8F2FF', color: '#1D5FD6' },
  commercial: { label: 'Commercial', bg: '#F3EAFF', color: '#7B2CBF' },
  acheteur: { label: 'Acheteur', bg: '#E6F7F4', color: '#0F766E' },
  livreur: { label: 'Livreur', bg: '#FFF2E2', color: '#D96B00' },
  client: { label: 'Client', bg: '#F1F3F2', color: '#5F6B65' },
}

const ROLE_COLORS: Record<string, string> = {
  administrator: '#087A3D',
  gestionnaire: '#1D5FD6',
  commercial: '#7B2CBF',
  acheteur: '#0F766E',
  livreur: '#D96B00',
  client: '#5F6B65',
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
  const [searchQuery, setSearchQuery] = useState('')
  const [actionMenu, setActionMenu] = useState<{ anchorEl: HTMLElement | null; user: any | null }>({
    anchorEl: null,
    user: null,
  })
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
  const showPermissions = dialog.mode === 'create' && (form.role === 'gestionnaire' || form.role === 'livreur' || form.role === 'commercial' || form.role === 'acheteur')
  const modules = modulesData || {}
  const quartierOptions = Array.from(
    new Set([
      ...SUGGESTED_QUARTIERS,
      ...(usersData?.users || []).flatMap((u: any) =>
        parseQuartiers(u.quartiers?.length ? u.quartiers : u.quartier)
      ),
    ])
  )

  const filteredUsers = useMemo(() => {
    const list = usersData?.users || []
    const q = searchQuery.trim().toLowerCase()
    if (!q) return list
    return list.filter((u: any) =>
      (u.full_name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q) ||
      (ROLE_BADGE_STYLES[u.role]?.label || u.role || '').toLowerCase().includes(q)
    )
  }, [usersData?.users, searchQuery])

  const formatLastLogin = (user: any) => {
    const raw = user.last_seen || user.last_login
    if (!raw) return '—'
    const d = new Date(raw)
    if (Number.isNaN(d.getTime())) return '—'
    return d.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const handleOpenActionMenu = (event: React.MouseEvent<HTMLElement>, user: any) => {
    setActionMenu({ anchorEl: event.currentTarget, user })
  }

  const handleCloseActionMenu = () => {
    setActionMenu({ anchorEl: null, user: null })
  }

  return (
    <Box sx={{ bgcolor: UI_COLORS.bg, minHeight: '100%' }}>
      {/* Page Header */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography
            variant="h4"
            sx={{
              fontWeight: 700,
              color: UI_COLORS.textPrimary,
              fontSize: { xs: '1.5rem', sm: '1.75rem' },
              letterSpacing: '-0.02em',
            }}
          >
            Utilisateurs
          </Typography>
          <Typography variant="body2" sx={{ color: UI_COLORS.textSecondary, mt: 0.25 }}>
            Gestion des comptes et des accès
          </Typography>
        </Box>
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            gap: 1.25,
            width: { xs: '100%', md: 'auto' },
            alignItems: 'center',
          }}
        >
          <Button
            variant="outlined"
            onClick={() => setGeoDialogOpen(true)}
            sx={{
              width: { xs: '100%', md: 'auto' },
              height: { xs: 46, md: 'auto' },
              bgcolor: { xs: UI_COLORS.lightGreen, md: UI_COLORS.white },
              border: `1px solid ${UI_COLORS.primary}`,
              color: UI_COLORS.primary,
              borderRadius: { xs: '14px', md: '10px' },
              px: { xs: 2, md: 2.25 },
              py: { xs: 0, md: 1 },
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.875rem',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              justifyContent: { xs: 'space-between', md: 'center' },
              gap: 1,
              boxShadow: { xs: '0 1px 4px rgba(8, 122, 61, 0.08)', md: 'none' },
              transition: 'all 0.2s ease',
              '&:hover': {
                bgcolor: UI_COLORS.lightGreen,
                borderColor: UI_COLORS.darkGreen,
                color: UI_COLORS.darkGreen,
                boxShadow: { xs: '0 3px 8px rgba(8, 122, 61, 0.14)', md: 'none' },
              },
              '&:active': {
                transform: 'scale(0.985)',
              },
            }}
          >
            <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center' }}>
              <MapPin size={17} color={UI_COLORS.primary} />
            </Box>
            <Box component="span" sx={{ flex: { xs: 1, md: 'unset' }, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Gérer villes & quartiers
            </Box>
            <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center' }}>
              <ChevronRight size={17} color={UI_COLORS.primary} />
            </Box>
          </Button>
          <Button
            variant="contained"
            onClick={openCreate}
            sx={{
              width: { xs: '100%', md: 'auto' },
              height: { xs: 46, md: 'auto' },
              bgcolor: UI_COLORS.primary,
              color: UI_COLORS.white,
              borderRadius: { xs: '14px', md: '10px' },
              px: { xs: 2, md: 2.25 },
              py: { xs: 0, md: 1 },
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.875rem',
              boxShadow: { xs: '0 2px 8px rgba(8, 122, 61, 0.2)', md: 'none' },
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              justifyContent: { xs: 'space-between', md: 'center' },
              gap: 1,
              transition: 'all 0.2s ease',
              '&:hover': {
                bgcolor: UI_COLORS.darkGreen,
                boxShadow: { xs: '0 4px 12px rgba(8, 122, 61, 0.26)', md: 'none' },
              },
              '&:active': {
                transform: 'scale(0.985)',
              },
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <Plus size={17} color={UI_COLORS.white} />
            </Box>
            <Box component="span" sx={{ flex: { xs: 1, md: 'unset' }, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Ajouter un utilisateur
            </Box>
            <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center' }}>
              <ChevronRight size={17} color={UI_COLORS.white} />
            </Box>
          </Button>
        </Box>
      </Box>

      {/* Search and Role Filter Toolbar */}
      <Card
        elevation={0}
        sx={{
          mb: 2.5,
          bgcolor: UI_COLORS.white,
          border: `1px solid ${UI_COLORS.border}`,
          borderRadius: '14px',
          boxShadow: '0 1px 3px rgba(16, 24, 40, 0.04)',
        }}
      >
        <CardContent
          sx={{
            p: 2,
            '&:last-child': { pb: 2 },
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'stretch', sm: 'center' },
            gap: 1.5,
          }}
        >
          <TextField
            size="small"
            fullWidth
            placeholder="Rechercher un utilisateur..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={16} color={UI_COLORS.textSecondary} />
                </InputAdornment>
              ),
            }}
            sx={{
              flex: 1,
              '& .MuiOutlinedInput-root': {
                borderRadius: '10px',
                bgcolor: UI_COLORS.bg,
                '& fieldset': { borderColor: UI_COLORS.border },
                '&:hover fieldset': { borderColor: '#CBD5CE' },
                '&.Mui-focused fieldset': { borderColor: UI_COLORS.primary },
              },
            }}
          />
          <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 210 } }}>
            <Select
              displayEmpty
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              sx={{
                borderRadius: '10px',
                bgcolor: UI_COLORS.bg,
                color: UI_COLORS.textPrimary,
                '& fieldset': { borderColor: UI_COLORS.border },
                '&:hover fieldset': { borderColor: '#CBD5CE' },
                '&.Mui-focused fieldset': { borderColor: UI_COLORS.primary },
              }}
            >
              <MenuItem value="">Tous les rôles</MenuItem>
              <MenuItem value="administrator">Administrateur</MenuItem>
              <MenuItem value="gestionnaire">Gestionnaire</MenuItem>
              <MenuItem value="commercial">Commercial</MenuItem>
              <MenuItem value="acheteur">Acheteur</MenuItem>
              <MenuItem value="livreur">Livreur</MenuItem>
              <MenuItem value="client">Client</MenuItem>
            </Select>
          </FormControl>
        </CardContent>
      </Card>

      {/* Desktop Table */}
      <TableContainer
        component={Paper}
        elevation={0}
        sx={{
          bgcolor: UI_COLORS.white,
          border: `1px solid ${UI_COLORS.border}`,
          borderRadius: '14px',
          boxShadow: '0 1px 3px rgba(16, 24, 40, 0.04)',
          width: '100%',
          overflowX: 'auto',
          display: { xs: 'none', md: 'block' },
        }}
      >
        <Table
          sx={{
            width: '100%',
            '& .MuiTableCell-root': {
              px: 2.5,
              py: 1.75,
              borderBottom: `1px solid ${UI_COLORS.border}`,
              verticalAlign: 'middle',
            },
            '& .MuiTableCell-head': {
              bgcolor: UI_COLORS.bg,
              color: UI_COLORS.textSecondary,
              fontSize: '0.75rem',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              py: 1.5,
            },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell>Utilisateur</TableCell>
              <TableCell>Rôle</TableCell>
              <TableCell>Téléphone</TableCell>
              <TableCell>Statut</TableCell>
              <TableCell>Dernière connexion</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredUsers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 5, color: UI_COLORS.textSecondary }}>
                  Aucun utilisateur trouvé
                </TableCell>
              </TableRow>
            ) : (
              filteredUsers.map((user: any) => {
                const roleBadge = ROLE_BADGE_STYLES[user.role] || {
                  label: user.role,
                  bg: '#F1F3F2',
                  color: UI_COLORS.textSecondary,
                }
                return (
                  <TableRow
                    key={user.id}
                    hover
                    sx={{
                      '&:last-child td': { borderBottom: 0 },
                      '&:hover': { bgcolor: '#FAFBFB' },
                    }}
                  >
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                        <Avatar
                          sx={{
                            bgcolor: UI_COLORS.lightGreen,
                            color: UI_COLORS.primary,
                            fontWeight: 700,
                            width: 38,
                            height: 38,
                            fontSize: '0.875rem',
                            flexShrink: 0,
                          }}
                        >
                          {user.full_name?.charAt(0).toUpperCase()}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: 600, color: UI_COLORS.textPrimary, lineHeight: 1.3 }}
                          >
                            {user.full_name}
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{ color: UI_COLORS.textSecondary, display: 'block', lineHeight: 1.3 }}
                          >
                            {user.email}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={roleBadge.label}
                        size="small"
                        sx={{
                          bgcolor: roleBadge.bg,
                          color: roleBadge.color,
                          fontWeight: 600,
                          fontSize: '0.75rem',
                          height: 24,
                          borderRadius: '8px',
                          '& .MuiChip-label': { px: 1.25 },
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: UI_COLORS.textPrimary, fontSize: '0.85rem' }}>
                        {user.phone || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={user.is_active ? 'Actif' : 'Inactif'}
                        size="small"
                        sx={{
                          bgcolor: user.is_active ? UI_COLORS.lightGreen : '#FDECEC',
                          color: user.is_active ? UI_COLORS.primary : '#C62828',
                          fontWeight: 600,
                          fontSize: '0.75rem',
                          height: 24,
                          borderRadius: '8px',
                          '& .MuiChip-label': { px: 1.25 },
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: UI_COLORS.textSecondary, fontSize: '0.825rem', whiteSpace: 'nowrap' }}>
                        {formatLastLogin(user)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <IconButton
                        size="small"
                        onClick={(e) => handleOpenActionMenu(e, user)}
                        aria-label="Actions"
                        sx={{
                          color: UI_COLORS.textSecondary,
                          borderRadius: '8px',
                          '&:hover': { bgcolor: UI_COLORS.bg, color: UI_COLORS.textPrimary },
                        }}
                      >
                        <MoreHorizontal size={18} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Mobile & Tablet Card View */}
      <Box sx={{ display: { xs: 'flex', md: 'none' }, flexDirection: 'column', gap: 1.5 }}>
        {filteredUsers.length === 0 ? (
          <Card
            elevation={0}
            sx={{
              bgcolor: UI_COLORS.white,
              border: `1px solid ${UI_COLORS.border}`,
              borderRadius: '14px',
            }}
          >
            <CardContent sx={{ py: 4, textAlign: 'center', color: UI_COLORS.textSecondary }}>
              Aucun utilisateur trouvé
            </CardContent>
          </Card>
        ) : (
          filteredUsers.map((user: any) => {
            const roleBadge = ROLE_BADGE_STYLES[user.role] || {
              label: user.role,
              bg: '#F1F3F2',
              color: UI_COLORS.textSecondary,
            }
            return (
              <Card
                key={user.id}
                elevation={0}
                sx={{
                  bgcolor: UI_COLORS.white,
                  border: `1px solid ${UI_COLORS.border}`,
                  borderRadius: '14px',
                  boxShadow: '0 1px 3px rgba(16, 24, 40, 0.04)',
                }}
              >
                <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                      <Avatar
                        sx={{
                          bgcolor: UI_COLORS.lightGreen,
                          color: UI_COLORS.primary,
                          fontWeight: 700,
                          width: 38,
                          height: 38,
                          fontSize: '0.875rem',
                          flexShrink: 0,
                        }}
                      >
                        {user.full_name?.charAt(0).toUpperCase()}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: UI_COLORS.textPrimary, overflowWrap: 'anywhere' }}>
                          {user.full_name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: UI_COLORS.textSecondary, display: 'block', overflowWrap: 'anywhere' }}>
                          {user.email}
                        </Typography>
                      </Box>
                    </Box>
                    <IconButton
                      size="small"
                      onClick={(e) => handleOpenActionMenu(e, user)}
                      aria-label="Actions"
                      sx={{ color: UI_COLORS.textSecondary }}
                    >
                      <MoreHorizontal size={18} />
                    </IconButton>
                  </Box>

                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', mb: 1.5 }}>
                    <Chip
                      label={roleBadge.label}
                      size="small"
                      sx={{
                        bgcolor: roleBadge.bg,
                        color: roleBadge.color,
                        fontWeight: 600,
                        fontSize: '0.75rem',
                        height: 24,
                        borderRadius: '8px',
                      }}
                    />
                    <Chip
                      label={user.is_active ? 'Actif' : 'Inactif'}
                      size="small"
                      sx={{
                        bgcolor: user.is_active ? UI_COLORS.lightGreen : '#FDECEC',
                        color: user.is_active ? UI_COLORS.primary : '#C62828',
                        fontWeight: 600,
                        fontSize: '0.75rem',
                        height: 24,
                        borderRadius: '8px',
                      }}
                    />
                  </Box>

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1.25, borderTop: `1px solid ${UI_COLORS.border}` }}>
                    <Typography variant="caption" sx={{ color: UI_COLORS.textSecondary }}>
                      {user.phone || '—'}
                    </Typography>
                    <Typography variant="caption" sx={{ color: UI_COLORS.textSecondary }}>
                      {formatLastLogin(user)}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            )
          })
        )}
      </Box>

      {/* Three-dot Actions Menu */}
      <Menu
        anchorEl={actionMenu.anchorEl}
        open={Boolean(actionMenu.anchorEl)}
        onClose={handleCloseActionMenu}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          elevation: 0,
          sx: {
            mt: 0.5,
            minWidth: 200,
            borderRadius: '12px',
            border: `1px solid ${UI_COLORS.border}`,
            boxShadow: '0 8px 24px rgba(16, 24, 40, 0.08)',
          },
        }}
      >
        <MenuItem
          onClick={() => {
            const target = actionMenu.user
            handleCloseActionMenu()
            if (target) openEdit(target)
          }}
        >
          <ListItemIcon>
            <Pencil size={16} color={UI_COLORS.textPrimary} />
          </ListItemIcon>
          <ListItemText primary="Modifier" primaryTypographyProps={{ fontSize: '0.875rem', color: UI_COLORS.textPrimary }} />
        </MenuItem>

        {actionMenu.user && (actionMenu.user.role === 'gestionnaire' || actionMenu.user.role === 'livreur' || actionMenu.user.role === 'commercial' || actionMenu.user.role === 'acheteur') && (
          <MenuItem
            onClick={() => {
              const target = actionMenu.user
              handleCloseActionMenu()
              if (target) openPermissions(target)
            }}
          >
            <ListItemIcon>
              <Shield size={16} color={UI_COLORS.primary} />
            </ListItemIcon>
            <ListItemText primary="Gérer les permissions" primaryTypographyProps={{ fontSize: '0.875rem', color: UI_COLORS.textPrimary }} />
          </MenuItem>
        )}

        <MenuItem
          onClick={() => {
            const target = actionMenu.user
            handleCloseActionMenu()
            if (target) toggleMutation.mutate(target.id)
          }}
        >
          <ListItemIcon>
            <Power size={16} color={actionMenu.user?.is_active ? '#D96B00' : UI_COLORS.primary} />
          </ListItemIcon>
          <ListItemText
            primary={actionMenu.user?.is_active ? 'Désactiver' : 'Activer'}
            primaryTypographyProps={{ fontSize: '0.875rem', color: UI_COLORS.textPrimary }}
          />
        </MenuItem>

        <Divider sx={{ my: 0.5, borderColor: UI_COLORS.border }} />

        <MenuItem
          onClick={() => {
            const target = actionMenu.user
            handleCloseActionMenu()
            if (target && window.confirm('Supprimer cet utilisateur?')) {
              deleteMutation.mutate(target.id)
            }
          }}
        >
          <ListItemIcon>
            <Trash2 size={16} color="#C62828" />
          </ListItemIcon>
          <ListItemText primary="Supprimer" primaryTypographyProps={{ fontSize: '0.875rem', color: '#C62828' }} />
        </MenuItem>
      </Menu>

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
                <Select
                  value={form.role}
                  onChange={(e) => {
                    const nextRole = e.target.value
                    setForm((p) => ({
                      ...p,
                      role: nextRole,
                      permissions:
                        nextRole === 'acheteur' && dialog.mode === 'create'
                          ? {
                              achats: { view: true, create: true, update: true, delete: false },
                              fournisseurs: { view: true, create: true, update: true, delete: false },
                              stock: { view: true, create: false, update: false, delete: false },
                              products: { view: true, create: false, update: false, delete: false },
                              dashboard: { view: true },
                            }
                          : p.permissions,
                    }))
                  }}
                  label="Rôle"
                >
                  <MenuItem value="gestionnaire">Gestionnaire</MenuItem>
                  <MenuItem value="commercial">Commercial</MenuItem>
                  <MenuItem value="acheteur">Acheteur</MenuItem>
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
