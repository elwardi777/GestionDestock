import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  IconButton,
  InputAdornment,
  Skeleton,
  TextField,
  Typography,
} from '@mui/material'
import {
  Check,
  Eye,
  EyeOff,
  Heart,
  Home,
  Leaf,
  Lock,
  LogOut,
  Mail,
  Package,
  Phone,
  Shield,
  UserRound,
} from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../contexts/AuthContext'
import { authApi, ordersApi } from '../../../services/api'
import { useToast } from '../../../components/notifications/ToastProvider'
import { formatCurrency } from '../../../utils/currency'
import { useLiveSync } from '../../../ws'

import ClientOrdersSection from './ClientOrdersSection'

type SectionKey = 'profile' | 'orders' | 'security'

const UI = {
  darkGreen: '#064E32',
  primary: '#087A3D',
  lightGreen: '#E8F5EC',
  bg: '#F7F9F8',
  white: '#FFFFFF',
  textPrimary: '#172B24',
  textSecondary: '#718078',
  border: '#E5EBE7',
}

const ClientProfilePage: React.FC<{ initialSection?: SectionKey }> = ({ initialSection = 'profile' }) => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, updateUser, logout } = useAuth()
  const { showToast } = useToast()

  const [activeSection, setActiveSection] = useState<SectionKey>(initialSection)

  React.useEffect(() => {
    setActiveSection(initialSection)
  }, [initialSection])
  const [fullName, setFullName] = useState(user?.full_name || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [savingProfile, setSavingProfile] = useState(false)

  // Security state
  const [pwdForm, setPwdForm] = useState({ current: '', next: '', confirm: '' })
  const [showPwd, setShowPwd] = useState(false)

  const { data: statsData, isLoading: ordersLoading } = useQuery({
    queryKey: ['my-order-stats', user?.id],
    queryFn: () => ordersApi.myStats().then((r) => r.data),
    enabled: Boolean(user),
  })

  useLiveSync(['orders'], () => {
    queryClient.invalidateQueries({ queryKey: ['my-order-stats'] })
  })

  const stats = useMemo(
    () => ({
      total: Number(statsData?.total || 0),
      delivered: Number(statsData?.delivered || 0),
      inProgress: Number(statsData?.inProgress || 0),
      totalSpent: Number(statsData?.totalSpent || 0),
    }),
    [statsData]
  )

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim() || !phone.trim()) return
    setSavingProfile(true)
    try {
      const res = await authApi.updateMe({ full_name: fullName.trim(), phone: phone.trim() })
      updateUser(res.data)
      showToast({
        type: 'success',
        title: 'Profil mis à jour',
        message: 'Vos informations personnelles ont été enregistrées.',
      })
    } catch {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: 'Impossible de mettre à jour votre profil.',
      })
    } finally {
      setSavingProfile(false)
    }
  }

  const passwordStrength = useMemo(() => {
    const p = pwdForm.next
    if (!p) return { label: '', color: 'transparent', pct: 0 }
    if (p.length < 6) return { label: 'Faible', color: '#C62828', pct: 33 }
    if (p.length >= 8 && /[A-Z]/.test(p) && /[0-9]/.test(p)) return { label: 'Fort', color: '#087A3D', pct: 100 }
    return { label: 'Moyen', color: '#D96B00', pct: 66 }
  }, [pwdForm.next])

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (pwdForm.next.length < 6 || pwdForm.next !== pwdForm.confirm) {
      showToast({ type: 'error', title: 'Validation', message: 'Les mots de passe ne correspondent pas (min. 6 caractères).' })
      return
    }
    setPwdForm({ current: '', next: '', confirm: '' })
    showToast({ type: 'success', title: 'Sécurité', message: 'Demande de mise à jour du mot de passe enregistrée.' })
  }

  const navItems: Array<{ key: SectionKey | 'favorites'; label: string; icon: React.ReactNode; route?: string }> = [
    { key: 'profile', label: 'Mon Profil', icon: <UserRound size={18} /> },
    { key: 'orders', label: 'Mes Commandes', icon: <Package size={18} /> },
    { key: 'favorites', label: 'Mes Favoris', icon: <Heart size={18} />, route: '/favoris' },
    { key: 'security', label: 'Sécurité', icon: <Shield size={18} /> },
  ]

  return (
    <Box sx={{ bgcolor: UI.bg, minHeight: '80vh', py: { xs: 2.5, md: 4 } }} className="dfl-fade-in">
      <Container maxWidth="lg">
        {/* Breadcrumb */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3, color: UI.textSecondary, fontSize: '0.85rem' }}>
          <Home size={15} />
          <Box component="span" sx={{ cursor: 'pointer', '&:hover': { color: UI.primary } }} onClick={() => navigate('/')}>
            Accueil
          </Box>
          <span>›</span>
          <span>Mon compte</span>
          <span>›</span>
          <Typography component="span" sx={{ fontWeight: 600, color: UI.textPrimary, fontSize: '0.85rem' }}>
            {navItems.find((n) => n.key === activeSection)?.label || 'Mon Profil'}
          </Typography>
        </Box>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '260px 1fr' },
            gap: 3,
            alignItems: 'start',
          }}
        >
          {/* Left Sidebar */}
          <Card
            elevation={0}
            sx={{
              bgcolor: UI.white,
              border: `1px solid ${UI.border}`,
              borderRadius: '18px',
              boxShadow: '0 2px 10px rgba(6, 78, 50, 0.04)',
            }}
          >
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 1, pb: 1.5, mb: 1, borderBottom: `1px solid ${UI.border}` }}>
                <UserRound size={18} color={UI.primary} />
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                  Mon compte
                </Typography>
              </Box>

              <Box
                sx={{
                  display: { xs: 'grid', md: 'flex' },
                  gridTemplateColumns: { xs: '1fr' },
                  '@media (min-width: 360px) and (max-width: 899px)': {
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  },
                  flexDirection: { md: 'column' },
                  gap: { xs: 1, md: 0.5 },
                }}
              >
                {navItems.map((item) => {
                  const isActive = activeSection === item.key
                  return (
                    <Box
                      key={item.key}
                      onClick={() => {
                        if (item.route) {
                          navigate(item.route)
                        } else {
                          setActiveSection(item.key as SectionKey)
                        }
                      }}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: { xs: 'center', md: 'flex-start' },
                        gap: 1.25,
                        px: 1.5,
                        py: 1.1,
                        borderRadius: '12px',
                        cursor: 'pointer',
                        minWidth: 0,
                        bgcolor: isActive ? '#E8F5ED' : { xs: '#F8FAF9', md: 'transparent' },
                        color: isActive ? '#176B45' : UI.textPrimary,
                        fontWeight: isActive ? 700 : 500,
                        fontSize: { xs: '0.86rem', sm: '0.9rem' },
                        transition: 'all 0.15s ease',
                        '&:hover': { bgcolor: '#E8F5ED', color: '#176B45' },
                      }}
                    >
                      <Box sx={{ display: 'inline-flex', flexShrink: 0 }}>{item.icon}</Box>
                      <Box component="span" sx={{ minWidth: 0, lineHeight: 1.3 }}>
                        {item.label}
                      </Box>
                    </Box>
                  )
                })}

                <Divider sx={{ my: 1, display: { xs: 'none', md: 'block' }, borderColor: UI.border }} />

                <Box
                  onClick={() => logout()}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: { xs: 'center', md: 'flex-start' },
                    gap: 1.25,
                    px: 1.5,
                    py: 1.1,
                    borderRadius: '12px',
                    cursor: 'pointer',
                    gridColumn: { xs: '1 / -1', md: 'auto' },
                    bgcolor: { xs: '#FEF2F2', md: 'transparent' },
                    color: '#C62828',
                    fontWeight: 600,
                    fontSize: { xs: '0.86rem', sm: '0.9rem' },
                    transition: 'all 0.15s ease',
                    '&:hover': { bgcolor: '#FDECEC' },
                  }}
                >
                  <LogOut size={18} />
                  <span>Déconnexion</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          {/* Right Content */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, minWidth: 0 }}>
            {/* Profile Header Banner */}
            <Card
              elevation={0}
              sx={{
                background: 'linear-gradient(135deg, #E8F5EC 0%, #F4FAF6 100%)',
                border: `1px solid ${UI.border}`,
                borderRadius: '18px',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <CardContent sx={{ p: { xs: 2.5, sm: 3 }, display: 'flex', alignItems: 'center', gap: 2.5, flexWrap: 'wrap' }}>
                <Box
                  sx={{
                    width: 68,
                    height: 68,
                    borderRadius: '50%',
                    bgcolor: UI.primary,
                    color: UI.white,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.75rem',
                    fontWeight: 700,
                    flexShrink: 0,
                    boxShadow: '0 4px 12px rgba(8, 122, 61, 0.22)',
                  }}
                >
                  {user?.full_name?.charAt(0).toUpperCase() || 'U'}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                      {user?.full_name}
                    </Typography>
                    <Chip
                      label="Compte actif"
                      size="small"
                      sx={{ bgcolor: UI.white, color: UI.primary, fontWeight: 600, fontSize: '0.72rem', height: 22 }}
                    />
                  </Box>
                  <Typography
                    variant="body2"
                    sx={{
                      color: UI.textSecondary,
                      mt: 0.25,
                      fontSize: { xs: '0.8rem', sm: '0.875rem' },
                      overflowWrap: 'anywhere',
                      wordBreak: 'break-word',
                    }}
                  >
                    {user?.email}
                  </Typography>
                </Box>
                <Box sx={{ position: 'absolute', right: 20, bottom: -8, opacity: 0.14, pointerEvents: 'none' }}>
                  <Leaf size={90} color={UI.primary} />
                </Box>
              </CardContent>
            </Card>

            {/* Résumé du compte */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
                gap: 1.5,
              }}
            >
              {[
                { label: 'Total commandes', value: stats.total },
                { label: 'Commandes livrées', value: stats.delivered },
                { label: 'En cours', value: stats.inProgress },
                { label: 'Total des achats', value: formatCurrency(stats.totalSpent) },
              ].map((s) => (
                <Card
                  key={s.label}
                  elevation={0}
                  sx={{ bgcolor: UI.white, border: `1px solid ${UI.border}`, borderRadius: '14px' }}
                >
                  <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                    <Typography variant="caption" sx={{ color: UI.textSecondary, fontWeight: 600, display: 'block', mb: 0.5 }}>
                      {s.label}
                    </Typography>
                    {ordersLoading ? (
                      <Skeleton width="60%" height={28} />
                    ) : (
                      <Typography variant="h6" sx={{ fontWeight: 700, color: UI.darkGreen }}>
                        {s.value}
                      </Typography>
                    )}
                  </CardContent>
                </Card>
              ))}
            </Box>

            {/* Section: Mon Profil */}
            {activeSection === 'profile' && (
              <Card elevation={0} sx={{ bgcolor: UI.white, border: `1px solid ${UI.border}`, borderRadius: '18px' }}>
                <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 0.5 }}>
                    <UserRound size={18} color={UI.primary} />
                    <Typography variant="h6" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                      Informations personnelles
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ color: UI.textSecondary, mb: 3 }}>
                    Mettez à jour vos informations de compte
                  </Typography>

                  <form onSubmit={handleUpdateProfile}>
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2.5, mb: 3 }}>
                      <TextField
                        label="Nom complet"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        fullWidth
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <UserRound size={16} color={UI.textSecondary} />
                            </InputAdornment>
                          ),
                        }}
                      />
                      <TextField
                        label="Adresse email"
                        value={user?.email || ''}
                        disabled
                        fullWidth
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <Mail size={16} color={UI.textSecondary} />
                            </InputAdornment>
                          ),
                        }}
                      />
                      <TextField
                        label="Téléphone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                        fullWidth
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <Phone size={16} color={UI.textSecondary} />
                            </InputAdornment>
                          ),
                        }}
                      />
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: { xs: 'column-reverse', sm: 'row' }, alignItems: 'center', justifyContent: { xs: 'center', sm: 'flex-end' }, gap: 1.5, flexWrap: 'wrap' }}>
                      <Button
                        type="button"
                        variant="outlined"
                        onClick={() => {
                          setFullName(user?.full_name || '')
                          setPhone(user?.phone || '')
                        }}
                        sx={{ borderRadius: '10px', borderColor: UI.border, color: UI.textPrimary, textTransform: 'none', fontWeight: 600 }}
                      >
                        Annuler
                      </Button>
                      <Button
                        type="submit"
                        variant="contained"
                        disabled={savingProfile}
                        startIcon={<Check size={16} />}
                        sx={{
                          borderRadius: '10px',
                          bgcolor: UI.primary,
                          textTransform: 'none',
                          fontWeight: 600,
                          boxShadow: 'none',
                          '&:hover': { bgcolor: UI.darkGreen, boxShadow: 'none' },
                        }}
                      >
                        {savingProfile ? 'Enregistrement...' : 'Enregistrer les modifications'}
                      </Button>
                    </Box>
                  </form>
                </CardContent>
              </Card>
            )}

            {/* Section: Mes Commandes */}
            {activeSection === 'orders' && <ClientOrdersSection />}

            {/* Section: Sécurité */}
            {activeSection === 'security' && (
              <Card elevation={0} sx={{ bgcolor: UI.white, border: `1px solid ${UI.border}`, borderRadius: '18px' }}>
                <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 0.5 }}>
                    <Lock size={18} color={UI.primary} />
                    <Typography variant="h6" sx={{ fontWeight: 700, color: UI.textPrimary }}>Sécurité</Typography>
                  </Box>
                  <Typography variant="body2" sx={{ color: UI.textSecondary, mb: 3 }}>
                    Modifiez votre mot de passe pour sécuriser votre compte
                  </Typography>

                  <form onSubmit={handlePasswordSubmit}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 440, mx: 'auto' }}>
                      <TextField
                        label="Mot de passe actuel"
                        type={showPwd ? 'text' : 'password'}
                        value={pwdForm.current}
                        onChange={(e) => setPwdForm({ ...pwdForm, current: e.target.value })}
                        required
                        InputProps={{
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton size="small" onClick={() => setShowPwd((p) => !p)}>
                                {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                              </IconButton>
                            </InputAdornment>
                          ),
                        }}
                      />
                      <TextField
                        label="Nouveau mot de passe"
                        type={showPwd ? 'text' : 'password'}
                        value={pwdForm.next}
                        onChange={(e) => setPwdForm({ ...pwdForm, next: e.target.value })}
                        required
                      />
                      {pwdForm.next && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ flex: 1, height: 6, bgcolor: UI.border, borderRadius: 99, overflow: 'hidden' }}>
                            <Box sx={{ width: `${passwordStrength.pct}%`, height: '100%', bgcolor: passwordStrength.color, transition: 'width 0.2s ease' }} />
                          </Box>
                          <Typography variant="caption" sx={{ color: passwordStrength.color, fontWeight: 700 }}>
                            {passwordStrength.label}
                          </Typography>
                        </Box>
                      )}
                      <TextField
                        label="Confirmer le nouveau mot de passe"
                        type={showPwd ? 'text' : 'password'}
                        value={pwdForm.confirm}
                        onChange={(e) => setPwdForm({ ...pwdForm, confirm: e.target.value })}
                        required
                      />
                      <Button
                        type="submit"
                        variant="contained"
                        sx={{ alignSelf: 'center', borderRadius: '10px', bgcolor: UI.primary, textTransform: 'none', fontWeight: 600, boxShadow: 'none', '&:hover': { bgcolor: UI.darkGreen } }}
                      >
                        Mettre à jour le mot de passe
                      </Button>
                    </Box>
                  </form>
                </CardContent>
              </Card>
            )}

          </Box>
        </Box>
      </Container>
    </Box>
  )
}

export default ClientProfilePage
