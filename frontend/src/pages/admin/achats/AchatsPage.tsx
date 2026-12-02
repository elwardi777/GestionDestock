import React, { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Skeleton,
  Tab,
  Tabs,
  Typography,
} from '@mui/material'
import { ClipboardList, Clock, Plus, ShoppingBag, Truck, XCircle } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import KpiCard from '../../../components/cards/KpiCard'
import { useAppSnackbar as useSnackbar } from '../../../components/notifications/ToastProvider'
import { useAuth } from '../../../contexts/AuthContext'
import { achatsApi, fournisseursApi, productsApi } from '../../../services/api'
import { COLORS } from '../../../theme/theme'
import {
  AchatsSummary,
  ProcurementNeedItem,
  Product,
  Purchase,
  Supplier,
} from '../../../types'
import { useLiveSync } from '../../../ws'
import { BesoinsTab } from './components/BesoinsTab'
import { NeedClientsDialog } from './components/NeedClientsDialog'
import { PurchaseDetailDialog } from './components/PurchaseDetailDialog'
import { PurchaseFormDrawer } from './components/PurchaseFormDrawer'
import { PurchaseHistoryTab } from './components/PurchaseHistoryTab'
import { ReceptionDialog } from './components/ReceptionDialog'
import { SuppliersTab } from './components/SuppliersTab'

type AchatsTabKey = 'besoins' | 'historique' | 'fournisseurs'

const TAB_ROUTES: Record<AchatsTabKey, string> = {
  besoins: '/admin/achats',
  historique: '/admin/achats/historique',
  fournisseurs: '/admin/achats/fournisseurs',
}

const AchatsPage: React.FC = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const activeTab: AchatsTabKey = useMemo(() => {
    if (location.pathname.includes('/fournisseurs')) return 'fournisseurs'
    if (location.pathname.includes('/historique')) return 'historique'
    return 'besoins'
  }, [location.pathname])

  const canCreatePurchase = hasPermission('achats', 'create')
  const canUpdatePurchase = hasPermission('achats', 'update')
  const canCreateSupplier = hasPermission('fournisseurs', 'create')
  const canUpdateSupplier = hasPermission('fournisseurs', 'update')
  const canDeleteSupplier = hasPermission('fournisseurs', 'delete')

  // Filters
  const [needsSearch, setNeedsSearch] = useState('')
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [historySearch, setHistorySearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [supplierFilter, setSupplierFilter] = useState('')
  const [supplierSearch, setSupplierSearch] = useState('')

  // Modals / Drawers
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerNeed, setDrawerNeed] = useState<ProcurementNeedItem | null>(null)
  const [inspectNeed, setInspectNeed] = useState<ProcurementNeedItem | null>(null)
  const [receivePurchase, setReceivePurchase] = useState<Purchase | null>(null)
  const [detailPurchase, setDetailPurchase] = useState<Purchase | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Purchase | null>(null)

  const {
    data: needsResponse,
    isLoading: needsLoading,
    isError: needsError,
    refetch: refetchNeeds,
  } = useQuery({
    queryKey: ['achats-needs', needsSearch, onlyMissing],
    queryFn: () =>
      achatsApi
        .needs({
          search: needsSearch || undefined,
          only_missing: onlyMissing || undefined,
        })
        .then((r) => r.data),
  })

  const {
    data: purchasesData,
    isLoading: purchasesLoading,
    isError: purchasesError,
    refetch: refetchPurchases,
  } = useQuery({
    queryKey: ['achats-list', historySearch, statusFilter, supplierFilter],
    queryFn: () =>
      achatsApi
        .list({
          search: historySearch || undefined,
          status: statusFilter || undefined,
          supplier_id: supplierFilter || undefined,
          limit: 100,
        })
        .then((r) => r.data),
  })

  const {
    data: suppliersData,
    isLoading: suppliersLoading,
    refetch: refetchSuppliers,
  } = useQuery({
    queryKey: ['fournisseurs', supplierSearch],
    queryFn: () =>
      fournisseursApi
        .list({ search: supplierSearch || undefined })
        .then((r) => r.data),
  })

  const { data: productsData, refetch: refetchProducts } = useQuery({
    queryKey: ['products', 'achats-catalog'],
    queryFn: () => productsApi.list({ limit: 500 }).then((r) => r.data),
  })

  useLiveSync(['achats', 'fournisseurs', 'clients', 'stock', 'products'], () => {
    refetchNeeds()
    refetchPurchases()
    refetchSuppliers()
    refetchProducts()
  })

  const needItems: ProcurementNeedItem[] = needsResponse?.items || []
  const summary: AchatsSummary = needsResponse?.summary || {
    besoins_a_acheter: 0,
    produits_en_rupture: 0,
    commandes_en_cours: 0,
  }
  const purchases: Purchase[] = purchasesData?.purchases || []
  const suppliers: Supplier[] = suppliersData?.suppliers || []
  const products: Product[] = productsData?.products || []

  const receiveMutation = useMutation({
    mutationFn: ({
      purchaseId,
      quantity_received,
      notes,
      idempotency_key,
    }: {
      purchaseId: string
      quantity_received: number
      notes: string
      idempotency_key: string
    }) =>
      achatsApi.receive(purchaseId, {
        quantity_received,
        notes,
        idempotency_key,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['achats-needs'] })
      queryClient.invalidateQueries({ queryKey: ['achats-summary'] })
      queryClient.invalidateQueries({ queryKey: ['achats-list'] })
      queryClient.invalidateQueries({ queryKey: ['products'] })
      queryClient.invalidateQueries({ queryKey: ['stock-overview'] })
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setReceivePurchase(null)
      enqueueSnackbar(res.data?.message || 'Réception confirmée et stock mis à jour', {
        variant: 'success',
      })
    },
    onError: (err: any) => {
      enqueueSnackbar(err?.response?.data?.detail || 'Erreur lors de la réception', {
        variant: 'error',
      })
    },
  })

  const cancelMutation = useMutation({
    mutationFn: (id: string) => achatsApi.cancel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['achats-needs'] })
      queryClient.invalidateQueries({ queryKey: ['achats-summary'] })
      queryClient.invalidateQueries({ queryKey: ['achats-list'] })
      setCancelTarget(null)
      enqueueSnackbar('Achat annulé', { variant: 'info' })
    },
    onError: (err: any) => {
      setCancelTarget(null)
      enqueueSnackbar(err?.response?.data?.detail || "Impossible d'annuler cet achat", {
        variant: 'error',
      })
    },
  })

  const handleOpenNewPurchase = () => {
    setDrawerNeed(null)
    setDrawerOpen(true)
  }

  const handleBuyFromNeed = (item: ProcurementNeedItem) => {
    setDrawerNeed(item)
    setDrawerOpen(true)
  }

  const handleTabChange = (_: React.SyntheticEvent, nextTab: AchatsTabKey) => {
    navigate(TAB_ROUTES[nextTab])
  }

  return (
    <Box className="dfl-fade-in">
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', sm: 'center' },
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'text.primary' }}>
            Achats
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.35 }}>
            Besoins clients, achats fournisseurs et réceptions en stock
          </Typography>
        </Box>

        {canCreatePurchase && (
          <Button
            variant="contained"
            size="large"
            startIcon={<Plus size={18} />}
            onClick={handleOpenNewPurchase}
            sx={{
              bgcolor: COLORS.primaryGreen,
              '&:hover': { bgcolor: COLORS.darkGreen },
              px: 2.75,
              py: 1.15,
              borderRadius: '10px',
              fontWeight: 700,
              boxShadow: '0 6px 16px rgba(21, 128, 61, 0.22)',
            }}
          >
            Nouvel achat
          </Button>
        )}
      </Box>

      {(needsError || purchasesError) && (
        <Alert severity="error" sx={{ mb: 2.5, borderRadius: '12px' }}>
          Erreur lors du chargement des données d'approvisionnement.
        </Alert>
      )}

      {/* 3 Essential Dashboard Indicators */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        {[
          {
            title: 'Besoins à acheter',
            value: summary.besoins_a_acheter,
            subtitle: 'Produits à approvisionner',
            icon: <ClipboardList size={22} />,
            color: COLORS.warning,
            onClick: () => navigate(TAB_ROUTES.besoins),
          },
          {
            title: 'Produits en rupture',
            value: summary.produits_en_rupture,
            subtitle: 'Stock disponible nul',
            icon: <XCircle size={22} />,
            color: COLORS.error,
            onClick: () => navigate(TAB_ROUTES.besoins),
          },
          {
            title: 'Commandes en cours',
            value: summary.commandes_en_cours,
            subtitle: 'En attente de réception',
            icon: <Clock size={22} />,
            color: COLORS.info,
            onClick: () => navigate(TAB_ROUTES.historique),
          },
        ].map((kpi, idx) => (
          <Grid item xs={12} sm={4} key={idx}>
            {needsLoading ? (
              <Card>
                <CardContent sx={{ p: 2.5 }}>
                  <Skeleton variant="text" width="55%" height={18} />
                  <Skeleton variant="text" width="35%" height={40} sx={{ my: 0.75 }} />
                  <Skeleton variant="text" width="60%" height={16} />
                </CardContent>
              </Card>
            ) : (
              <KpiCard {...kpi} />
            )}
          </Grid>
        ))}
      </Grid>

      {/* Clean Navigation Tabs */}
      <Card sx={{ mb: 2.5 }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            px: 1.5,
            minHeight: 52,
            '& .MuiTabs-indicator': {
              height: 3,
              borderRadius: '3px 3px 0 0',
              bgcolor: COLORS.primaryGreen,
            },
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.9rem',
              minHeight: 52,
              gap: 1,
              '&.Mui-selected': {
                color: COLORS.primaryGreen,
                fontWeight: 700,
              },
            },
          }}
        >
          <Tab
            value="besoins"
            icon={<ClipboardList size={17} />}
            iconPosition="start"
            label={`Besoins à acheter (${needItems.length})`}
          />
          <Tab
            value="historique"
            icon={<ShoppingBag size={17} />}
            iconPosition="start"
            label={`Achats (${purchasesData?.total ?? purchases.length})`}
          />
          <Tab
            value="fournisseurs"
            icon={<Truck size={17} />}
            iconPosition="start"
            label={`Fournisseurs (${suppliers.length})`}
          />
        </Tabs>
      </Card>

      {/* Active Tab Content */}
      {activeTab === 'besoins' && (
        <BesoinsTab
          items={needItems}
          isLoading={needsLoading}
          search={needsSearch}
          onSearchChange={setNeedsSearch}
          onlyMissing={onlyMissing}
          onOnlyMissingChange={setOnlyMissing}
          onBuy={handleBuyFromNeed}
          onInspectClients={(item) => setInspectNeed(item)}
          canCreatePurchase={canCreatePurchase}
        />
      )}

      {activeTab === 'historique' && (
        <PurchaseHistoryTab
          purchases={purchases}
          suppliers={suppliers}
          isLoading={purchasesLoading}
          search={historySearch}
          onSearchChange={setHistorySearch}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          supplierFilter={supplierFilter}
          onSupplierFilterChange={setSupplierFilter}
          onReceive={(p) => setReceivePurchase(p)}
          onInspect={(p) => setDetailPurchase(p)}
          onCancel={(p) => setCancelTarget(p)}
          canUpdate={canUpdatePurchase}
        />
      )}

      {activeTab === 'fournisseurs' && (
        <SuppliersTab
          suppliers={suppliers}
          isLoading={suppliersLoading}
          search={supplierSearch}
          onSearchChange={setSupplierSearch}
          canCreate={canCreateSupplier}
          canUpdate={canUpdateSupplier}
          canDelete={canDeleteSupplier}
        />
      )}

      {/* Purchase Creation Drawer */}
      <PurchaseFormDrawer
        open={drawerOpen}
        initialNeed={drawerNeed}
        products={products}
        suppliers={suppliers}
        canCreateSupplier={canCreateSupplier}
        onClose={() => {
          setDrawerOpen(false)
          setDrawerNeed(null)
        }}
        onSuccess={() => {
          setDrawerOpen(false)
          setDrawerNeed(null)
          navigate(TAB_ROUTES.historique)
        }}
      />

      {/* Client Breakdown Modal */}
      <NeedClientsDialog
        item={inspectNeed}
        onClose={() => setInspectNeed(null)}
        onBuy={handleBuyFromNeed}
        canCreatePurchase={canCreatePurchase}
      />

      {/* Reception Confirmation Modal */}
      <ReceptionDialog
        purchase={receivePurchase}
        products={products}
        onClose={() => setReceivePurchase(null)}
        onConfirm={(payload) => receiveMutation.mutate(payload)}
        isSubmitting={receiveMutation.isPending}
      />

      {/* Purchase Details Modal */}
      <PurchaseDetailDialog
        purchase={detailPurchase}
        onClose={() => setDetailPurchase(null)}
        onReceive={(p) => setReceivePurchase(p)}
        canReceive={canUpdatePurchase}
      />

      {/* Cancel Purchase Confirmation */}
      <Dialog open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Annuler cet achat ?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Voulez-vous annuler l'achat <strong>{cancelTarget?.purchase_number}</strong> (
            {cancelTarget?.product_name}) ? Aucune quantité n'a été réceptionnée en stock.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setCancelTarget(null)}>Retour</Button>
          <Button
            color="error"
            variant="contained"
            disabled={cancelMutation.isPending}
            onClick={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
          >
            Confirmer l'annulation
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default AchatsPage
