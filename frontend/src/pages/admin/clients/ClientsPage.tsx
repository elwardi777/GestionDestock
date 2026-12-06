import React, { useEffect, useMemo, useState } from 'react'
import {
    Alert, Autocomplete, Box, Typography, Card, CardContent, Button, Table, TableHead, TableBody,
    TableRow, TableCell, TableContainer, Paper, Chip, Avatar,
    Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem,
    Select, FormControl, InputLabel, Grid, InputAdornment, IconButton, Menu
} from '@mui/material'
import { Plus, Search, Store, ClipboardList, MoreHorizontal, Eye, ChevronDown, ChevronUp } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'
import MobilePagination from '../../../components/pagination/MobilePagination'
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

const UI_COLORS = {
    primary: '#087A3D', darkGreen: '#064E32', lightGreen: '#E8F5EC', bg: '#F7F9F8',
    white: '#FFFFFF', textPrimary: '#172B24', textSecondary: '#718078', border: '#E5EBE7',
}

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
    const [commercialFilter, setCommercialFilter] = useState('')
    const [createOpen, setCreateOpen] = useState(false)
    const [clientForm, setClientForm] = useState({ ...DEFAULT_CLIENT_FORM, quartier: '' })
    const [selectedClientId, setSelectedClientId] = useState<string | null>(null)
    const [actionMenu, setActionMenu] = useState<{ anchorEl: HTMLElement | null; client: CommercialClient | null }>({ anchorEl: null, client: null })
    const [expandedClientIds, setExpandedClientIds] = useState<Set<string>>(() => new Set())
    const [currentPage, setCurrentPage] = useState(1)
    const itemsPerPage = 6

    const { data: clientsData, isLoading, isError, refetch } = useQuery({
        queryKey: ['clients', search, activityFilter, commercialFilter],
        queryFn: () =>
            clientsApi
                .list({
                    search: search || undefined,
                    activity_type: activityFilter || undefined,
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

    // Reset page when filters change
    useEffect(() => {
        setCurrentPage(1)
    }, [search, activityFilter, commercialFilter])

    // Calculate paginated clients for mobile
    const paginatedClients = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage
        const endIndex = startIndex + itemsPerPage
        return clients.slice(startIndex, endIndex)
    }, [clients, currentPage, itemsPerPage])

    const totalPages = Math.ceil(clients.length / itemsPerPage)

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

    const handleOpenActionMenu = (event: React.MouseEvent<HTMLElement>, client: CommercialClient) => {
        event.stopPropagation()
        setActionMenu({ anchorEl: event.currentTarget, client })
    }
    const handleCloseActionMenu = () => setActionMenu({ anchorEl: null, client: null })
    const openClientNeeds = (client: CommercialClient) => {
        setSelectedClientId(client.id)
        handleCloseActionMenu()
    }
    const toggleClientExpanded = (clientId: string) => {
        setExpandedClientIds((previous) => {
            const next = new Set(previous)
            if (next.has(clientId)) next.delete(clientId)
            else next.add(clientId)
            return next
        })
    }

    return (
        <Box sx={{ bgcolor: UI_COLORS.bg, minHeight: '100%', width: '100%', minWidth: 0 }}>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 3, gap: 2 }}>
                <Box>
                    <Typography variant="h4" sx={{ fontWeight: 700, color: UI_COLORS.textPrimary, fontSize: { xs: '1.5rem', sm: '1.75rem' }, letterSpacing: '-0.02em' }}>
                        Clients & Besoins
                    </Typography>
                    <Typography variant="body2" sx={{ color: UI_COLORS.textSecondary, mt: 0.25 }}>
                        Gérez vos clients professionnels et leurs besoins quotidiens en produits frais
                    </Typography>
                </Box>
                <Button
                    variant="contained"
                    startIcon={<Plus size={16} />}
                    onClick={openCreateModal}
                    disabled={hasNoAssignedQuartier}
                    sx={{ width: { xs: '100%', sm: 'auto' }, height: { xs: 46, sm: 'auto' }, bgcolor: UI_COLORS.primary, color: UI_COLORS.white, borderRadius: { xs: '14px', sm: '10px' }, px: 2.25, py: { xs: 0, sm: 1 }, textTransform: 'none', fontWeight: 600, fontSize: '0.875rem', boxShadow: { xs: '0 2px 8px rgba(8, 122, 61, 0.2)', sm: 'none' }, '&:hover': { bgcolor: UI_COLORS.darkGreen } }}
                >
                    Ajouter un client
                </Button>
            </Box>

            {hasNoAssignedQuartier && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Aucun quartier ne vous est attribué. Contactez votre administrateur.
                </Alert>
            )}

            <Card elevation={0} sx={{ mb: 2.5, bgcolor: UI_COLORS.white, border: `1px solid ${UI_COLORS.border}`, borderRadius: '14px', boxShadow: '0 1px 3px rgba(16, 24, 40, 0.04)' }}>
                <CardContent sx={{ p: 2, '&:last-child': { pb: 2 }, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, gap: 1.5 }}>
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
                            fullWidth
                            sx={{ flex: 1, minWidth: 0, '& .MuiOutlinedInput-root': { height: 40, borderRadius: '10px', bgcolor: UI_COLORS.bg, '& fieldset': { borderColor: UI_COLORS.border }, '&:hover fieldset': { borderColor: '#CBD5CE' }, '&.Mui-focused fieldset': { borderColor: UI_COLORS.primary } } }}
                        />
                        <Box sx={{ display: 'flex', flexDirection: 'row', gap: 1, width: { xs: '100%', sm: 'auto' }, flex: { sm: 1 }, minWidth: 0 }}>
                        {!isOwnOnlyCommercial && commercials.length > 0 && (
                            <FormControl size="small" sx={{ flex: 1, minWidth: 0 }}>
                                <Select
                                    displayEmpty
                                    value={commercialFilter}
                                    onChange={(e) => setCommercialFilter(e.target.value)}
                                    renderValue={(value) => value ? commercials.find((c) => c.id === value)?.full_name || 'Commercial' : 'Commercial'}
                                    inputProps={{ 'aria-label': 'Filtrer par commercial' }}
                                    sx={{ width: '100%', height: 40, borderRadius: '10px', bgcolor: UI_COLORS.bg, '& .MuiSelect-select': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, '& fieldset': { borderColor: UI_COLORS.border }, '&:hover fieldset': { borderColor: '#CBD5CE' }, '&.Mui-focused fieldset': { borderColor: UI_COLORS.primary } }}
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
                            <FormControl size="small" sx={{ flex: 1, minWidth: 0 }}>
                            <InputLabel>Activité</InputLabel>
                            <Select
                                value={activityFilter}
                                onChange={(e) => setActivityFilter(e.target.value)}
                                label="Activité"
                                sx={{ width: '100%', height: 40, borderRadius: '10px', bgcolor: UI_COLORS.bg, '& .MuiSelect-select': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, '& fieldset': { borderColor: UI_COLORS.border }, '&:hover fieldset': { borderColor: '#CBD5CE' }, '&.Mui-focused fieldset': { borderColor: UI_COLORS.primary } }}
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

            {isError && <Alert severity="error" sx={{ mb: 2 }}>Impossible de charger les clients. Réessayez dans quelques instants.</Alert>}
            <TableContainer component={Paper} elevation={0} sx={{ bgcolor: UI_COLORS.white, border: `1px solid ${UI_COLORS.border}`, borderRadius: '14px', boxShadow: '0 1px 3px rgba(16, 24, 40, 0.04)', width: '100%', overflow: 'hidden', display: { xs: 'none', lg: 'block' } }}>
                <Table sx={{ width: '100%', minWidth: 0, tableLayout: 'fixed', '& .MuiTableCell-root': { px: 1.5, py: 1.75, borderBottom: `1px solid ${UI_COLORS.border}`, verticalAlign: 'middle', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, '& .MuiTableCell-head': { bgcolor: UI_COLORS.bg, color: UI_COLORS.textSecondary, fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.035em', py: 1.5 } }}>
                    <colgroup>
                        <col style={{ width: isOwnOnlyCommercial ? '16%' : '14%' }} />
                        <col style={{ width: isOwnOnlyCommercial ? '12%' : '11%' }} />
                        <col style={{ width: isOwnOnlyCommercial ? '16%' : '14%' }} />
                        {!isOwnOnlyCommercial && <col style={{ width: '12%' }} />}
                        <col style={{ width: isOwnOnlyCommercial ? '14%' : '11%' }} />
                        <col style={{ width: isOwnOnlyCommercial ? '17%' : '16%' }} />
                        <col style={{ width: '15%' }} />
                        <col style={{ width: isOwnOnlyCommercial ? '10%' : '7%' }} />
                    </colgroup>
                    <TableHead>
                        <TableRow>
                            <TableCell>Client</TableCell>
                            <TableCell>Activité</TableCell>
                            <TableCell>Quartier / Ville</TableCell>
                            {!isOwnOnlyCommercial && <TableCell>Commercial</TableCell>}
                            <TableCell>Téléphone</TableCell>
                            <TableCell>Adresse</TableCell>
                            <TableCell align="center">Besoins en attente</TableCell>
                            <TableCell align="right">Actions</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {clients.map((client) => {
                            const needs = client.needs || []
                            const pendingCount = needs.filter((n: ClientNeed) => n.status === 'EN_ATTENTE_ACHAT').length
                            const pendingKg = needs
                                .filter((n: ClientNeed) => n.status === 'EN_ATTENTE_ACHAT')
                                .reduce((sum: number, n: ClientNeed) => sum + (n.quantite_kg || 0), 0)

                            return (
                                <TableRow
                                    key={client.id}
                                    hover
                                    sx={{ cursor: 'pointer', '&:last-child td': { borderBottom: 0 }, '&:hover': { bgcolor: '#FAFBFB' } }}
                                    onClick={() => setSelectedClientId(client.id)}
                                >
                                    <TableCell>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                            <Avatar sx={{ bgcolor: UI_COLORS.lightGreen, color: UI_COLORS.primary, width: 38, height: 38, flexShrink: 0 }}>
                                                <Store size={18} />
                                            </Avatar>
                                            <Typography variant="body2" sx={{ fontWeight: 600, color: UI_COLORS.textPrimary, lineHeight: 1.3 }}>
                                                {client.name}
                                            </Typography>
                                        </Box>
                                    </TableCell>
                                    <TableCell>
                                        <Chip
                                            label={getActivityLabel(client.activity_type)}
                                            size="small"
                                            sx={{ bgcolor: UI_COLORS.lightGreen, color: UI_COLORS.primary, fontWeight: 600, fontSize: '0.75rem', height: 24, borderRadius: '8px' }}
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
                                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                                        <IconButton size="small" onClick={(e) => handleOpenActionMenu(e, client)} aria-label={`Actions pour ${client.name}`} sx={{ color: UI_COLORS.textSecondary, borderRadius: '8px', '&:hover': { bgcolor: UI_COLORS.bg, color: UI_COLORS.textPrimary } }}><MoreHorizontal size={18} /></IconButton>
                                    </TableCell>
                                </TableRow>
                            )
                        })}
                        {clients.length === 0 && !isLoading && (
                            <TableRow>
                                <TableCell colSpan={isOwnOnlyCommercial ? 7 : 8} align="center" sx={{ py: 5, color: COLORS.textSecondary }}>
                                    Aucun client enregistré. Cliquez sur « Ajouter un client » pour commencer.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>

            <Box sx={{ display: { xs: 'flex', lg: 'none' }, flexDirection: 'column', width: '100%', minWidth: 0 }}>
                {!isLoading && clients.length === 0 ? (
                    <Box sx={{ py: 4, textAlign: 'center', color: UI_COLORS.textSecondary }}>Aucun client enregistré. Cliquez sur « Ajouter un client » pour commencer.</Box>
                ) : paginatedClients.map((client, index) => {
                    const needs = client.needs || []
                    const pendingNeeds = needs.filter((n: ClientNeed) => n.status === 'EN_ATTENTE_ACHAT')
                    const pendingKg = pendingNeeds.reduce((sum: number, n: ClientNeed) => sum + (n.quantite_kg || 0), 0)
                    const isExpanded = expandedClientIds.has(client.id)
                    return (
                        <Box key={client.id}>
                            <Box sx={{ py: 1.75, px: 1, width: '100%', minWidth: 0 }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, minWidth: 0 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                                        <Avatar sx={{ bgcolor: UI_COLORS.lightGreen, color: UI_COLORS.primary, width: 36, height: 36, flexShrink: 0 }}><Store size={17} /></Avatar>
                                        <Typography variant="body2" sx={{ fontWeight: 600, color: UI_COLORS.textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{client.name}</Typography>
                                    </Box>
                                    <IconButton size="small" aria-label={`Actions pour ${client.name}`} onClick={(e) => handleOpenActionMenu(e, client)} sx={{ color: UI_COLORS.textSecondary, flexShrink: 0 }}><MoreHorizontal size={18} /></IconButton>
                                </Box>
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', mt: 1.25, mb: 1 }}>
                                    <Chip label={getActivityLabel(client.activity_type)} size="small" sx={{ bgcolor: UI_COLORS.lightGreen, color: UI_COLORS.primary, fontWeight: 600, fontSize: '0.75rem', height: 24, borderRadius: '8px' }} />
                                </Box>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, pt: 1, borderTop: `1px solid ${UI_COLORS.border}` }}>
                                    <Typography variant="caption" sx={{ color: UI_COLORS.textSecondary }}>Besoins en attente</Typography>
                                    <Typography variant="caption" sx={{ color: UI_COLORS.primary, fontWeight: 700, textAlign: 'right' }}>{pendingNeeds.length} produit{pendingNeeds.length !== 1 ? 's' : ''} · {pendingKg} kg</Typography>
                                </Box>
                                {isExpanded && (
                                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, mt: 1.25, pt: 1.25, borderTop: `1px solid ${UI_COLORS.border}` }}>
                                        <Box sx={{ minWidth: 0 }}><Typography variant="caption" sx={{ color: UI_COLORS.textSecondary, display: 'block' }}>Quartier / Ville</Typography><Typography variant="body2" sx={{ color: UI_COLORS.textPrimary, overflowWrap: 'anywhere' }}>{[client.quartier, client.city].filter(Boolean).join(', ') || '—'}</Typography></Box>
                                        {!isOwnOnlyCommercial && <Box sx={{ minWidth: 0 }}><Typography variant="caption" sx={{ color: UI_COLORS.textSecondary, display: 'block' }}>Commercial</Typography><Typography variant="body2" sx={{ color: UI_COLORS.textPrimary, overflowWrap: 'anywhere' }}>{client.commercial_name || '—'}</Typography></Box>}
                                        <Box sx={{ minWidth: 0 }}><Typography variant="caption" sx={{ color: UI_COLORS.textSecondary, display: 'block' }}>Téléphone</Typography><Typography variant="body2" sx={{ color: UI_COLORS.textPrimary, overflowWrap: 'anywhere' }}>{client.phone || '—'}</Typography></Box>
                                        <Box sx={{ minWidth: 0 }}><Typography variant="caption" sx={{ color: UI_COLORS.textSecondary, display: 'block' }}>Adresse</Typography><Typography variant="body2" sx={{ color: UI_COLORS.textPrimary, overflowWrap: 'anywhere' }}>{client.address || '—'}</Typography></Box>
                                        <Button size="small" startIcon={<Eye size={15} />} onClick={() => setSelectedClientId(client.id)} sx={{ gridColumn: '1 / -1', justifyContent: 'flex-start', color: UI_COLORS.textPrimary, textTransform: 'none' }}>Ouvrir la fiche client</Button>
                                    </Box>
                                )}
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 0.75, gap: 1 }}>
                                    <Button size="small" startIcon={<ClipboardList size={15} />} onClick={() => setSelectedClientId(client.id)} sx={{ color: UI_COLORS.primary, textTransform: 'none', fontWeight: 600, px: 0.5 }}>Gérer les besoins ({needs.length})</Button>
                                    <IconButton size="small" aria-label={isExpanded ? `Masquer les informations de ${client.name}` : `Afficher les informations de ${client.name}`} aria-expanded={isExpanded} onClick={() => toggleClientExpanded(client.id)} sx={{ color: UI_COLORS.textSecondary, flexShrink: 0 }}>
                                        {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                    </IconButton>
                                </Box>
                            </Box>
                            {index < paginatedClients.length - 1 && <Box sx={{ height: 1, bgcolor: UI_COLORS.border, width: '100%' }} />}
                        </Box>
                    )
                })}
            </Box>

            {/* Mobile Pagination */}
            <MobilePagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                totalItems={clients.length}
                itemsPerPage={itemsPerPage}
            />

            <Menu anchorEl={actionMenu.anchorEl} open={Boolean(actionMenu.anchorEl)} onClose={handleCloseActionMenu} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }} PaperProps={{ elevation: 0, sx: { mt: 0.5, minWidth: 190, borderRadius: '12px', border: `1px solid ${UI_COLORS.border}`, boxShadow: '0 8px 24px rgba(16, 24, 40, 0.08)' } }}>
                <MenuItem onClick={() => { if (actionMenu.client) toggleClientExpanded(actionMenu.client.id); handleCloseActionMenu() }}><Eye size={16} style={{ marginRight: 12 }} />Voir les informations</MenuItem>
                <MenuItem onClick={() => actionMenu.client && openClientNeeds(actionMenu.client)}><Eye size={16} style={{ marginRight: 12 }} />Ouvrir le client</MenuItem>
                <MenuItem onClick={() => actionMenu.client && openClientNeeds(actionMenu.client)}><ClipboardList size={16} style={{ marginRight: 12 }} />Gérer les besoins</MenuItem>
            </Menu>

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
