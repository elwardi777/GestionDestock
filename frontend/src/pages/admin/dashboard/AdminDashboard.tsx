import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  ButtonGroup,
  Card,
  CardContent,
  Grid,
  Skeleton,
  Typography,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import {
  TrendingUp,
  ShoppingCart,
  Users,
  Package,
  AlertTriangle,
  XCircle,
  Clock,
  Leaf,
  BarChart3,
  Award,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from 'recharts'
import KpiCard from '../../../components/cards/KpiCard'
import WelcomeBanner from '../../../components/dashboard/WelcomeBanner'
import { useAuth } from '../../../contexts/AuthContext'
import { API_URL, dashboardApi, financeApi, productsApi } from '../../../services/api'
import { COLORS } from '../../../theme/theme'
import { Product } from '../../../types'
import { useLiveSync } from '../../../ws'
import { formatCurrency } from '../../../utils/currency'

type ChartPeriod = 7 | 30 | 365

const PERIOD_OPTIONS: { label: string; days: ChartPeriod }[] = [
  { label: '7 jours', days: 7 },
  { label: '30 jours', days: 30 },
  { label: '12 mois', days: 365 },
]

interface RevenuePoint {
  date: string
  revenue: number
  orders: number
}

interface TopProductRow {
  _id: string
  total_qty: number
  total_revenue: number
}

const formatShortDate = (dateStr: string, days: ChartPeriod) => {
  const parsed = new Date(dateStr)
  if (Number.isNaN(parsed.getTime())) return dateStr
  if (days === 365) {
    return parsed.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })
  }
  return parsed.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })
}

const CustomRevenueTooltip: React.FC<{
  active?: boolean
  payload?: any[]
  label?: string
}> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0]?.payload as RevenuePoint | undefined
  if (!point) return null

  const formattedDate = (() => {
    const d = new Date(label || point.date)
    return Number.isNaN(d.getTime())
      ? label
      : d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long' })
  })()

  return (
    <Box
      sx={{
        bgcolor: 'background.paper',
        border: `1px solid ${COLORS.border}`,
        borderRadius: '12px',
        px: 1.75,
        py: 1.25,
        boxShadow: '0 10px 26px rgba(6, 78, 53, 0.14)',
      }}
    >
      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.4 }}>
        {formattedDate}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 800, color: COLORS.primaryGreen }}>
        {formatCurrency(point.revenue || 0)}
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {point.orders || 0} commande{(point.orders || 0) > 1 ? 's' : ''} livrée{(point.orders || 0) > 1 ? 's' : ''}
      </Typography>
    </Box>
  )
}

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [chartDays, setChartDays] = useState<ChartPeriod>(30)

  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => dashboardApi.stats().then((r) => r.data),
  })

  const {
    data: chartData,
    isLoading: chartLoading,
    isError: chartError,
    refetch: refetchChart,
  } = useQuery<RevenuePoint[]>({
    queryKey: ['revenue-chart', chartDays],
    queryFn: () => financeApi.revenueChart(chartDays).then((r) => r.data),
  })

  const {
    data: topProducts,
    isLoading: topProductsLoading,
    isError: topProductsError,
    refetch: refetchTopProducts,
  } = useQuery<TopProductRow[]>({
    queryKey: ['top-products'],
    queryFn: () => financeApi.topProducts(5).then((r) => r.data),
  })

  const { data: productsCatalog } = useQuery({
    queryKey: ['dashboard-products-lookup'],
    queryFn: () => productsApi.list({ limit: 100 }).then((r) => r.data),
  })

  useLiveSync(['orders', 'products', 'stock', 'users', 'livraisons'], () => {
    refetchStats()
    refetchChart()
    refetchTopProducts()
  })

  const productLookup = useMemo(() => {
    const map = new Map<string, Product>()
    const list: Product[] = productsCatalog?.products || []
    list.forEach((p) => {
      if (p.name_fr) map.set(p.name_fr.trim().toLowerCase(), p)
    })
    return map
  }, [productsCatalog])

  const periodRevenueTotal = useMemo(() => {
    if (!Array.isArray(chartData)) return 0
    return chartData.reduce((acc, item) => acc + (item.revenue || 0), 0)
  }, [chartData])

  const maxTopRevenue = useMemo(() => {
    if (!Array.isArray(topProducts) || topProducts.length === 0) return 1
    return Math.max(...topProducts.map((p) => p.total_revenue || 0), 1)
  }, [topProducts])

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    []
  )

  const kpis = [
    {
      title: "Chiffre d'affaires",
      value: formatCurrency(stats?.monthly_revenue || 0),
      subtitle: '30 derniers jours',
      icon: <TrendingUp size={22} />,
      color: '#15803D',
      onClick: () => navigate('/admin/finance'),
    },
    {
      title: 'Commandes',
      value: (stats?.total_orders || 0).toLocaleString('fr-FR'),
      subtitle: '30 derniers jours',
      icon: <ShoppingCart size={22} />,
      color: '#0284C7',
      onClick: () => navigate('/admin/orders'),
    },
    {
      title: 'Clients actifs',
      value: (stats?.active_clients || 0).toLocaleString('fr-FR'),
      subtitle: 'Comptes actifs',
      icon: <Users size={22} />,
      color: '#7C3AED',
      onClick: () => navigate('/admin/clients'),
    },
    {
      title: 'Produits actifs',
      value: (stats?.active_products || 0).toLocaleString('fr-FR'),
      subtitle: 'Catalogue en ligne',
      icon: <Package size={22} />,
      color: '#0D9488',
      onClick: () => navigate('/admin/products'),
    },
    {
      title: 'Stock faible',
      value: (stats?.low_stock || 0).toLocaleString('fr-FR'),
      subtitle: 'Sous le seuil minimal',
      icon: <AlertTriangle size={22} />,
      color: '#D97706',
      onClick: () => navigate('/admin/stock'),
    },
    {
      title: 'Ruptures de stock',
      value: (stats?.out_of_stock || 0).toLocaleString('fr-FR'),
      subtitle: 'Réapprovisionnement',
      icon: <XCircle size={22} />,
      color: '#DC2626',
      onClick: () => navigate('/admin/stock'),
    },
    {
      title: 'Commandes en attente',
      value: (stats?.pending_orders || 0).toLocaleString('fr-FR'),
      subtitle: 'À valider ou préparer',
      icon: <Clock size={22} />,
      color: '#EA580C',
      onClick: () => navigate('/admin/orders'),
    },
  ]

  return (
    <Box className="dfl-fade-in">
      {/* Fresh Hero Header */}
      <WelcomeBanner userName={user?.full_name} todayLabel={todayLabel} />

      {statsError && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: '12px' }}>
          Impossible de charger les indicateurs du tableau de bord.
        </Alert>
      )}

      {/* KPI Cards Grid */}
      <Box
        className="dashboard-stats-grid"
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(3, minmax(0, 1fr))',
            lg: 'repeat(4, minmax(0, 1fr))',
          },
          gap: { xs: '12px', sm: '18px' },
          mb: 3.25,
          alignItems: 'stretch',
        }}
      >
        {kpis.map((kpi, idx) => (
          <Box key={idx} sx={{ minWidth: 0, display: 'flex', '& > *': { width: '100%' } }}>
            {statsLoading ? (
              <Card sx={{ width: '100%', borderRadius: '14px' }}>
                <CardContent sx={{ p: { xs: 1.75, sm: 2.5 } }}>
                  <Skeleton variant="text" width="55%" height={18} />
                  <Skeleton variant="text" width="45%" height={40} sx={{ my: 0.75 }} />
                  <Skeleton variant="text" width="65%" height={16} />
                </CardContent>
              </Card>
            ) : (
              <KpiCard {...kpi} />
            )}
          </Box>
        ))}
      </Box>

      {/* Analytics Section */}
      <Grid container spacing={2.5}>
        {/* A. Évolution du chiffre d'affaires */}
        <Grid item xs={12} lg={8}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1.5,
                  mb: 2.5,
                }}
              >
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box
                      sx={{
                        width: 34,
                        height: 34,
                        borderRadius: '10px',
                        bgcolor: `${COLORS.primaryGreen}16`,
                        color: COLORS.primaryGreen,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <BarChart3 size={18} />
                    </Box>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                      Évolution du chiffre d'affaires
                    </Typography>
                  </Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.35, display: 'block' }}>
                    Total sur la période :{' '}
                    <Box component="span" sx={{ fontWeight: 700, color: COLORS.primaryGreen }}>
                      {formatCurrency(periodRevenueTotal)}
                    </Box>
                  </Typography>
                </Box>

                <ButtonGroup
                  size="small"
                  aria-label="Période du graphique"
                  sx={{
                    bgcolor: 'background.default',
                    p: 0.4,
                    borderRadius: '10px',
                    border: `1px solid ${COLORS.border}`,
                    '& .MuiButton-root': {
                      border: 'none',
                      borderRadius: '8px !important',
                      px: 1.5,
                      py: 0.5,
                      fontSize: '0.78rem',
                      fontWeight: 600,
                    },
                  }}
                >
                  {PERIOD_OPTIONS.map((opt) => {
                    const active = chartDays === opt.days
                    return (
                      <Button
                        key={opt.days}
                        onClick={() => setChartDays(opt.days)}
                        variant={active ? 'contained' : 'text'}
                        sx={{
                          bgcolor: active ? COLORS.primaryGreen : 'transparent',
                          color: active ? '#FFFFFF' : 'text.secondary',
                          '&:hover': {
                            bgcolor: active ? COLORS.darkGreen : 'rgba(21, 128, 61, 0.08)',
                          },
                        }}
                      >
                        {opt.label}
                      </Button>
                    )
                  })}
                </ButtonGroup>
              </Box>

              {chartLoading ? (
                <Skeleton variant="rounded" height={290} sx={{ borderRadius: '12px' }} />
              ) : chartError ? (
                <Alert severity="error" sx={{ borderRadius: '12px' }}>
                  Erreur lors du chargement de la courbe des revenus.
                </Alert>
              ) : !chartData || chartData.length === 0 ? (
                <Box
                  sx={{
                    height: 290,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: 'background.default',
                    borderRadius: '12px',
                    border: `1px dashed ${COLORS.border}`,
                    px: 2,
                    textAlign: 'center',
                  }}
                >
                  <TrendingUp size={32} color={COLORS.textSecondary} style={{ opacity: 0.5, marginBottom: 8 }} />
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    Aucune donnée de chiffre d'affaires
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.25 }}>
                    Les commandes livrées sur cette période apparaîtront ici automatiquement.
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ width: '100%', height: 290 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                      <defs>
                        <linearGradient id="dflRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#22C55E" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#22C55E" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="4 4" stroke="rgba(120, 133, 125, 0.18)" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11, fill: COLORS.textSecondary }}
                        tickFormatter={(v) => formatShortDate(v, chartDays)}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={20}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: COLORS.textSecondary }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`)}
                      />
                      <RechartsTooltip content={<CustomRevenueTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke={COLORS.primaryGreen}
                        strokeWidth={2.75}
                        fill="url(#dflRevenueGrad)"
                        activeDot={{ r: 5, fill: COLORS.accentGreen, stroke: '#FFFFFF', strokeWidth: 2 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* B. Produits les plus vendus */}
        <Grid item xs={12} lg={4}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box
                    sx={{
                      width: 34,
                      height: 34,
                      borderRadius: '10px',
                      bgcolor: `${COLORS.accentGreen}1A`,
                      color: COLORS.primaryGreen,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Award size={18} />
                  </Box>
                  <Box>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary', lineHeight: 1.2 }}>
                      Produits les plus vendus
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      Top 5 par chiffre d'affaires
                    </Typography>
                  </Box>
                </Box>
              </Box>

              {topProductsLoading ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} variant="rounded" height={48} sx={{ borderRadius: '10px' }} />
                  ))}
                </Box>
              ) : topProductsError ? (
                <Alert severity="error" sx={{ borderRadius: '12px' }}>
                  Impossible de charger les meilleurs produits.
                </Alert>
              ) : !topProducts || topProducts.length === 0 ? (
                <Box
                  sx={{
                    height: 260,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: 'background.default',
                    borderRadius: '12px',
                    border: `1px dashed ${COLORS.border}`,
                    px: 2,
                    textAlign: 'center',
                  }}
                >
                  <Package size={30} color={COLORS.textSecondary} style={{ opacity: 0.5, marginBottom: 8 }} />
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    Aucune vente enregistrée
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.25 }}>
                    Le classement des produits apparaîtra après les premières commandes livrées.
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25 }}>
                  {topProducts.map((item, idx) => {
                    const matched = productLookup.get((item._id || '').trim().toLowerCase())
                    const pct = Math.max(8, Math.round(((item.total_revenue || 0) / maxTopRevenue) * 100))

                    return (
                      <Box key={item._id || idx}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 0.75 }}>
                          <Box
                            sx={{
                              width: 40,
                              height: 40,
                              borderRadius: '10px',
                              bgcolor: COLORS.lightGreen,
                              border: `1px solid ${COLORS.border}`,
                              overflow: 'hidden',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {matched?.image_url ? (
                              <img
                                src={`${API_URL}${matched.image_url}`}
                                alt={item._id}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            ) : (
                              <Leaf size={18} color={COLORS.primaryGreen} />
                            )}
                          </Box>

                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
                              <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary' }} noWrap>
                                {item._id}
                              </Typography>
                              <Typography
                                variant="body2"
                                sx={{ fontWeight: 800, color: COLORS.primaryGreen, flexShrink: 0 }}
                              >
                                {formatCurrency(item.total_revenue || 0)}
                              </Typography>
                            </Box>
                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                              {(item.total_qty || 0).toLocaleString('fr-FR')} {matched?.unit || 'unités'} vendues
                            </Typography>
                          </Box>
                        </Box>

                        {/* Green gradient horizontal bar */}
                        <Box
                          sx={{
                            width: '100%',
                            height: 8,
                            borderRadius: '999px',
                            bgcolor: 'background.default',
                            overflow: 'hidden',
                          }}
                        >
                          <Box
                            sx={{
                              width: `${pct}%`,
                              height: '100%',
                              borderRadius: '999px',
                              background: 'linear-gradient(90deg, #15803D 0%, #22C55E 100%)',
                              transition: 'width 0.5s cubic-bezier(0.22, 1, 0.36, 1)',
                            }}
                          />
                        </Box>
                      </Box>
                    )
                  })}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}

export default AdminDashboard
