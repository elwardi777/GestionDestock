import React, { useEffect, useMemo, useState } from 'react'
import {
    Alert, Autocomplete, Box, Typography, Card, CardContent, Button, Table, TableHead, TableBody,
    TableRow, TableCell, TableContainer, Paper, Chip, Avatar,
    Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem,
    Select, FormControl, InputLabel, Grid, InputAdornment
} from '@mui/material'
import { Plus, Search, Store, ClipboardList } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'
import { clientsApi } from '../../../services/api'
import { useAuth } from '../../../contexts/AuthContext'
import { ClientNeedsDialog } from '../../../components/clients/ClientNeedsDialog'
import { COLORS } from '../../../theme/theme'
import { CommercialClient, ClientNeed } from '../../../types'
import { useLiveSync } from '../../../ws'

const ACTIVITY_TYPES = [
    { value: 'cafe', label: 'Café' },
    { value: 'restaurant', label: 'Restaurant' },
    { value: 'greengrocer', label: 'Primeur / Épicerie' },
    { value: 'hotel', label: 'Hôtel' },
    { value: 'autre', label: 'Autre' },
]

const DEFAULT_CLIENT_FORM = {
    name: '',
    activity_type: 'restaurant',
    phone: '',
    address: '',
    city: '',
    quartier: '',
}

const ClientsPage: React.FC = () => {
    const { user } = useAuth()
    const { enqueueSnackbar } = useSnackbar()
    const queryClient = useQueryClient()

    const [search, setSearch] = useState('')
    const [activityFilter, setActivityFilter] = useState('')
    const [quartierFilter, setQuartierFilter] = useState('')
    const [commercialFilter, setCommercialFilter] = useState('')
    const [createOpen, setCreateOpen] = useState(false)
    const [clientForm, setClientForm] = useState({ ...DEFAULT_CLIENT_FORM, quartier: '' })
    const [selectedClientId, setSelectedClientId] = useState<string | null>(null)

    const { data: clientsData, isLoading, refetch } = useQuery({
        queryKey: ['clients', search, activityFilter, quartierFilter, commercialFilter],
        queryFn: () =>
            clientsApi
                .list({
                    search: search || undefined,
                    activity_type: activityFilter || undefined,
                    quartier: quartierFilter.trim() || undefined,
                    commercial_id: commercialFilter || undefined,
                })
                .then((r) => r.data),
    })

    const isCommercial = (user?.role || '').toLowerCase() === 'commercial'
    const isOwnOnlyCommercial = clientsData?.visibility_mode === 'own_only'
    const commercials: Array<{ id: string; full_name: string; quartiers?: string[]; quartier?: string }> =
        Array.isArray(clientsData?.commercials) ? clientsData.commercials : []

    const assignedCities: string[] = useMemo(() => {
        if (Array.isArray(clientsData?.assigned_cities)) {
            return clientsData.assigned_cities
        }
        if (Array.isArray(user?.cities)) {
            return user.cities
        }
        return []
    }, [clientsData?.assigned_cities, user?.cities])

    const assignedCityQuartiers: Record<string, string[]> = useMemo(() => {
        if (clientsData?.assigned_city_quartiers && typeof clientsData.assigned_city_quartiers === 'object') {
            return clientsData.assigned_city_quartiers
        }
        if (user?.city_quartiers && typeof user.city_quartiers === 'object') {
            return user.city_quartiers
        }
        return {}
    }, [clientsData?.assigned_city_quartiers, user?.city_quartiers])

    const assignedQuartiers: string[] = useMemo(() => {
        if (!isCommercial) return []
        if (Array.isArray(clientsData?.assigned_quartiers)) {
            return clientsData.assigned_quartiers
        }
        if (Array.isArray(user?.quartiers)) {
            return user.quartiers
        }
        return []
    }, [isCommercial, clientsData?.assigned_quartiers, user?.quartiers])

    const geographyCatalog: Record<string, string[]> = useMemo(() => {
        if (clientsData?.geography && typeof clientsData.geography === 'object') {
            return clientsData.geography
        }
        return {}
    }, [clientsData?.geography])

    const hasNoAssignedQuartier = isCommercial && !isLoading && assignedQuartiers.length === 0

    const commercialQuartiersForSelectedCity: string[] = useMemo(() => {
        if (!isCommercial) return []
        if (clientForm.city && Array.isArray(assignedCityQuartiers[clientForm.city]) && assignedCityQuartiers[clientForm.city].length > 0) {
            return assignedCityQuartiers[clientForm.city]
        }
        return assignedQuartiers
    }, [isCommercial, clientForm.city, assignedCityQuartiers, assignedQuartiers])

    const availableQuartiersForCreate: string[] = useMemo(() => {
        if (isCommercial) {
            return commercialQuartiersForSelectedCity
        }
        if (clientForm.city && Array.isArray(geographyCatalog[clientForm.city])) {
            return geographyCatalog[clientForm.city]
        }
        const fromGeo = Object.values(geographyCatalog).flat()
        const fromApi = Array.isArray(clientsData?.quartiers) ? clientsData.quartiers : []
        return Array.from(new Set([...fromApi, ...fromGeo]))
    }, [clientsData?.quartiers, geographyCatalog, clientForm.city, isCommercial, commercialQuartiersForSelectedCity])

    const defaultCity = assignedCities.length === 1 ? assignedCities[0] : ''
    const defaultQuartier = isCommercial
        ? (commercialQuartiersForSelectedCity.length === 1 ? commercialQuartiersForSelectedCity[0] : '')
        : ''

    useEffect(() => {
        if (isCommercial) {
            setClientForm((prev) => {
                let nextCity = prev.city
                if (assignedCities.length === 1) {
                    nextCity = assignedCities[0]
                } else if (nextCity && assignedCities.length > 0 && !assignedCities.includes(nextCity)) {
                    nextCity = ''
                }
                const allowedQ = nextCity && assignedCityQuartiers[nextCity]?.length
                    ? assignedCityQuartiers[nextCity]
                    : assignedQuartiers
                let nextQuartier = prev.quartier
                if (allowedQ.length === 1) {
                    nextQuartier = allowedQ[0]
                } else if (nextQuartier && !allowedQ.includes(nextQuartier)) {
                    nextQuartier = ''
                }
                if (nextCity === prev.city && nextQuartier === prev.quartier) return prev
                return { ...prev, city: nextCity, quartier: nextQuartier }
            })
        }
    }, [isCommercial, assignedCities, assignedCityQuartiers, assignedQuartiers])

    useLiveSync(['clients', 'users'], () => {
        queryClient.invalidateQueries({ queryKey: ['clients'] })
        refetch()
    })

    const clients: CommercialClient[] = clientsData?.clients || []

    const selectedClient = useMemo(
        () => clients.find((c) => c.id === selectedClientId) || null,
        [clients, selectedClientId],
    )

    const openCreateModal = () => {
        setClientForm({ ...DEFAULT_CLIENT_FORM, city: defaultCity, quartier: defaultQuartier })
        setCreateOpen(true)
    }

    const createClientMutation = useMutation({
        mutationFn: (data: object) => clientsApi.create(data),
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['clients'] })
            setCreateOpen(false)
            setClientForm({ ...DEFAULT_CLIENT_FORM, quartier: defaultQuartier })
            enqueueSnackbar('Client ajouté avec succès', { variant: 'success' })
            if (res.data?.id) {
                setSelectedClientId(res.data.id)
            }
        },
        onError: (err: any) =>
            enqueueSnackbar(err.response?.data?.detail || 'Erreur lors de la création', { variant: 'error' }),
    })

    const handleCreateClient = (e: React.FormEvent) => {
        e.preventDefault()
        if (!clientForm.name.trim()) return
        if (hasNoAssignedQuartier) {
            enqueueSnackbar('Aucun quartier ne vous est attribué. Contactez votre administrateur.', { variant: 'warning' })
            return
        }
        const selectedQuartier = (clientForm.quartier || defaultQuartier).trim()
        if (isCommercial && !selectedQuartier) {
            enqueueSnackbar('Veuillez sélectionner un quartier', { variant: 'warning' })
            return
        }
        createClientMutation.mutate({
            ...clientForm,
            quartier: selectedQuartier,
        })
    }

    const getActivityLabel = (val: string) =>
        ACTIVITY_TYPES.find((a) => a.value === val)?.label || val

    return (
        <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
                <Box>
                    <Typography variant="h4" sx={{ fontWeight: 700, color: COLORS.textPrimary }}>
                        Clients & Besoins
                    </Typography>
                    <Typography variant="body2" sx={{ color: COLORS.textSecondary }}>
                        Gérez vos clients professionnels et leurs besoins quotidiens en produits frais
                    </Typography>
                </Box>
                <Button
                    variant="contained"
                    startIcon={<Plus size={16} />}
                    onClick={openCreateModal}
                    disabled={hasNoAssignedQuartier}
                    sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}
                >
                    + Ajouter un client
                </Button>
            </Box>

            {hasNoAssignedQuartier && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Aucun quartier ne vous est attribué. Contactez votre administrateur.
                </Alert>
            )}

            <Card sx={{ mb: 2 }}>
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                        <TextField
                            size="small"
                            placeholder="Rechercher un client, téléphone, adresse..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <Search size={16} />
                                    </InputAdornment>
                                ),
                            }}
                            sx={{ width: { xs: '100%', sm: 'auto' }, minWidth: { sm: 240 }, flex: { sm: 1 } }}
                        />
                        {isCommercial ? (
                            <FormControl size="small" sx={{ width: { xs: '100%', sm: 180 } }}>
                                <InputLabel>Quartier</InputLabel>
                                <Select
                                    value={quartierFilter}
                                    onChange={(e) => setQuartierFilter(e.target.value)}
                                    label="Quartier"
                                >
                                    <MenuItem value="">Tous mes quartiers</MenuItem>
                                    {assignedQuartiers.map((q) => (
                                        <MenuItem key={q} value={q}>
                                            {q}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        ) : (
                            <TextField
                                size="small"
                                label="Filtrer par quartier"
                                placeholder="Ex: Maarif..."
                                value={quartierFilter}
                                onChange={(e) => setQuartierFilter(e.target.value)}
                                sx={{ width: { xs: '100%', sm: 180 } }}
                            />
                        )}
                        {!isOwnOnlyCommercial && commercials.length > 0 && (
                            <FormControl size="small" sx={{ width: { xs: '100%', sm: 220 } }}>
                                <InputLabel>Commercial</InputLabel>
                                <Select
                                    value={commercialFilter}
                                    onChange={(e) => setCommercialFilter(e.target.value)}
                                    label="Commercial"
                                >
                                    <MenuItem value="">Tous les commerciaux</MenuItem>
                                    {commercials.map((c) => (
                                        <MenuItem key={c.id} value={c.id}>
                                            {c.full_name}{c.quartier ? ` (${c.quartier})` : ' (Aucun quartier)'}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        )}
                        <FormControl size="small" sx={{ minWidth: 180 }}>
                            <InputLabel>Activité</InputLabel>
                            <Select
                                value={activityFilter}
                                onChange={(e) => setActivityFilter(e.target.value)}
                                label="Activité"
                            >
                                <MenuItem value="">Toutes</MenuItem>
                                {ACTIVITY_TYPES.map((a) => (
                                    <MenuItem key={a.value} value={a.value}>
                                        {a.label}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Box>
                </CardContent>
            </Card>

            <TableContainer component={Paper} sx={{ borderRadius: 2 }}>
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell>Client</TableCell>
                            <TableCell>Activité</TableCell>
                            <TableCell>Quartier</TableCell>
                            {!isOwnOnlyCommercial && <TableCell>Commercial</TableCell>}
                            <TableCell>Téléphone</TableCell>
                            <TableCell>Adresse</TableCell>
                            <TableCell align="center">Besoins en attente</TableCell>
                            <TableCell align="center">Actions</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {clients.map((client: any) => {
                            const needs = client.needs || []
                            const pendingCount = needs.filter((n: ClientNeed) => n.status === 'EN_ATTENTE_ACHAT').length
                            const pendingKg = needs
                                .filter((n: ClientNeed) => n.status === 'EN_ATTENTE_ACHAT')
                                .reduce((sum: number, n: ClientNeed) => sum + (n.quantite_kg || 0), 0)

                            return (
                                <TableRow
                                    key={client.id}
                                    hover
                                    sx={{ cursor: 'pointer' }}
                                    onClick={() => setSelectedClientId(client.id)}
                                >
                                    <TableCell>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                            <Avatar sx={{ bgcolor: COLORS.lightGreen, color: COLORS.darkGreen, width: 38, height: 38 }}>
                                                <Store size={18} />
                                            </Avatar>
                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                {client.name}
                                            </Typography>
                                        </Box>
                                    </TableCell>
                                    <TableCell>
                                        <Chip
                                            label={getActivityLabel(client.activity_type)}
                                            size="small"
                                            sx={{ bgcolor: '#e8f5e9', color: COLORS.darkGreen, fontWeight: 600 }}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                            {client.quartier || '—'}
                                        </Typography>
                                        {client.city && (
                                            <Typography variant="caption" sx={{ color: COLORS.textSecondary }}>
                                                {client.city}
                                            </Typography>
                                        )}
                                    </TableCell>
                                    {!isOwnOnlyCommercial && (
                                        <TableCell>
                                            <Typography variant="body2" sx={{ color: COLORS.textSecondary }}>
                                                {client.commercial_name || '—'}
                                            </Typography>
                                        </TableCell>
                                    )}
                                    <TableCell>
                                        <Typography variant="body2">{client.phone || '—'}</Typography>
                                    </TableCell>
                                    <TableCell>
                                        <Typography variant="body2" sx={{ color: COLORS.textSecondary }}>
                                            {client.address || '—'}
                                        </Typography>
                                    </TableCell>
                                    <TableCell align="center">
                                        {pendingCount > 0 ? (
                                            <Chip
                                                label={`${pendingCount} produit${pendingCount > 1 ? 's' : ''} (${pendingKg} kg)`}
                                                size="small"
                                                color="warning"
                                                sx={{ fontWeight: 600 }}
                                            />
                                        ) : (
                                            <Chip label={`${needs.length} besoin${needs.length !== 1 ? 's' : ''}`} size="small" />
                                        )}
                                    </TableCell>
                                    <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            startIcon={<ClipboardList size={15} />}
                                            onClick={() => setSelectedClientId(client.id)}
                                            sx={{ borderColor: COLORS.primaryGreen, color: COLORS.primaryGreen }}
                                        >
                                            Besoins ({needs.length})
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            )
                        })}
                        {clients.length === 0 && !isLoading && (
                            <TableRow>
                                <TableCell colSpan={isOwnOnlyCommercial ? 7 : 8} align="center" sx={{ py: 5, color: COLORS.textSecondary }}>
                                    Aucun client enregistré. Cliquez sur « + Ajouter un client » pour commencer.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>

            <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
                <form onSubmit={handleCreateClient}>
                    <DialogTitle>Ajouter un client</DialogTitle>
                    <DialogContent sx={{ pt: 2 }}>
                        <Grid container spacing={2} sx={{ mt: 0.5 }}>
                            <Grid item xs={12} sm={6}>
                                <TextField
                                    fullWidth
                                    required
                                    label="Nom du client"
                                    placeholder="Ex: Hassan"
                                    value={clientForm.name}
                                    onChange={(e) => setClientForm((p) => ({ ...p, name: e.target.value }))}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <FormControl fullWidth required>
                                    <InputLabel>Type d'activité</InputLabel>
                                    <Select
                                        value={clientForm.activity_type}
                                        onChange={(e) => setClientForm((p) => ({ ...p, activity_type: e.target.value }))}
                                        label="Type d'activité"
                                    >
                                        {ACTIVITY_TYPES.map((a) => (
                                            <MenuItem key={a.value} value={a.value}>
                                                {a.label}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                {isCommercial ? (
                                    assignedCities.length > 0 && (
                                        <FormControl fullWidth required={assignedCities.length > 1} sx={{ mb: 2 }}>
                                            <InputLabel>Ville</InputLabel>
                                            <Select
                                                value={assignedCities.length === 1 ? assignedCities[0] : clientForm.city}
                                                onChange={(e) => setClientForm((p) => ({ ...p, city: e.target.value, quartier: '' }))}
                                                label="Ville"
                                                disabled={assignedCities.length === 1}
                                            >
                                                {assignedCities.map((c: string) => (
                                                    <MenuItem key={c} value={c}>
                                                        {c}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    )
                                ) : (
                                    <Autocomplete
                                        freeSolo
                                        options={Object.keys(geographyCatalog)}
                                        value={clientForm.city}
                                        onChange={(_, newValue) => setClientForm((p) => ({ ...p, city: newValue || '', quartier: '' }))}
                                        onInputChange={(_, newInput) => setClientForm((p) => ({ ...p, city: newInput }))}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                label="Ville"
                                                placeholder="Ex: Casablanca, Rabat..."
                                                sx={{ mb: 2 }}
                                            />
                                        )}
                                    />
                                )}
                                {isCommercial ? (
                                    assignedQuartiers.length === 0 ? (
                                        <Alert severity="warning">
                                            Aucun quartier ne vous est attribué. Contactez votre administrateur.
                                        </Alert>
                                    ) : (
                                        <FormControl fullWidth required>
                                            <InputLabel>Quartier</InputLabel>
                                            <Select
                                                value={commercialQuartiersForSelectedCity.length === 1 ? commercialQuartiersForSelectedCity[0] : clientForm.quartier}
                                                onChange={(e) => setClientForm((p) => ({ ...p, quartier: e.target.value }))}
                                                label="Quartier"
                                                disabled={commercialQuartiersForSelectedCity.length === 1}
                                            >
                                                {commercialQuartiersForSelectedCity.map((q: string) => (
                                                    <MenuItem key={q} value={q}>
                                                        {q}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    )
                                ) : (
                                    <Autocomplete
                                        freeSolo
                                        options={availableQuartiersForCreate}
                                        value={clientForm.quartier}
                                        onChange={(_, newValue) => setClientForm((p) => ({ ...p, quartier: newValue || '' }))}
                                        onInputChange={(_, newInput) => setClientForm((p) => ({ ...p, quartier: newInput }))}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                required
                                                label="Quartier"
                                                placeholder="Ex: Maarif, Derb Sultan..."
                                            />
                                        )}
                                    />
                                )}
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <TextField
                                    fullWidth
                                    label="Téléphone"
                                    placeholder="Ex: 0612345678"
                                    value={clientForm.phone}
                                    onChange={(e) => setClientForm((p) => ({ ...p, phone: e.target.value }))}
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Adresse"
                                    placeholder="Ex: Bd fida, Casablanca"
                                    value={clientForm.address}
                                    onChange={(e) => setClientForm((p) => ({ ...p, address: e.target.value }))}
                                />
                            </Grid>
                        </Grid>
                    </DialogContent>
                    <DialogActions sx={{ p: 2 }}>
                        <Button onClick={() => setCreateOpen(false)}>Annuler</Button>
                        <Button
                            type="submit"
                            variant="contained"
                            disabled={
                                createClientMutation.isPending ||
                                hasNoAssignedQuartier ||
                                (isCommercial && !(commercialQuartiersForSelectedCity.length === 1 ? commercialQuartiersForSelectedCity[0] : clientForm.quartier))
                            }
                            sx={{ bgcolor: COLORS.primaryGreen, '&:hover': { bgcolor: COLORS.darkGreen } }}
                        >
                            {createClientMutation.isPending ? 'Création...' : 'Créer'}
                        </Button>
                    </DialogActions>
                </form>
            </Dialog>

            <ClientNeedsDialog
                client={selectedClient}
                onClose={() => setSelectedClientId(null)}
                activityLabel={selectedClient ? getActivityLabel(selectedClient.activity_type) : ''}
            />
        </Box>
    )
}

export default ClientsPage
