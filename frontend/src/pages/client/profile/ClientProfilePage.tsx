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
  Switch,
  TextField,
  Typography,
} from '@mui/material'
import {
  Bell,
  Check,
  Eye,
  EyeOff,
  Heart,
  Home,
  Leaf,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  Shield,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../../../contexts/AuthContext'
import { authApi, ordersApi } from '../../../services/api'
import { useToast } from '../../../components/notifications/ToastProvider'
import { formatCurrency } from '../../../utils/currency'

type SectionKey = 'profile' | 'addresses' | 'notifications' | 'security'

interface AddressItem {
  id: string
  label: string
  city: string
  quartier: string
  street: string
  instructions: string
  isDefault: boolean
}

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

const ClientProfilePage: React.FC = () => {
  const navigate = useNavigate()
  const { user, updateUser, logout } = useAuth()
  const { showToast } = useToast()

  const [activeSection, setActiveSection] = useState<SectionKey>('profile')
  const [fullName, setFullName] = useState(user?.full_name || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [savingProfile, setSavingProfile] = useState(false)

  // Addresses state (scoped per user)
  const addrKey = `dfl_addresses_${user?.id || 'guest'}`
  const [addresses, setAddresses] = useState<AddressItem[]>(() => {
    try {
      const saved = localStorage.getItem(addrKey)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [newAddr, setNewAddr] = useState({ label: 'Domicile', city: 'Casablanca', quartier: '', street: '', instructions: '' })
  const [showAddrForm, setShowAddrForm] = useState(false)

  // Security state
  const [pwdForm, setPwdForm] = useState({ current: '', next: '', confirm: '' })
  const [showPwd, setShowPwd] = useState(false)

  // Preferences state
  const [prefs, setPrefs] = useState({ emailNotifs: true, orderStatus: true, promoAlerts: true })

  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ['my-orders-summary'],
    queryFn: () => ordersApi.myOrders().then((r) => r.data?.orders || r.data || []),
    enabled: Boolean(user),
  })

  const stats = useMemo(() => {
    const list = Array.isArray(ordersData) ? ordersData : []
    const delivered = list.filter((o: any) => o.status === 'livree')
    const inProgress = list.filter((o: any) => !['livree', 'annulee', 'rejetee'].includes(o.status))
    const totalSpent = delivered.reduce((sum: number, o: any) => sum + Number(o.total || 0), 0)
    return {
      total: list.length,
      delivered: delivered.length,
      inProgress: inProgress.length,
      totalSpent,
    }
  }, [ordersData])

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

  const saveAddresses = (next: AddressItem[]) => {
    setAddresses(next)
    try {
      localStorage.setItem(addrKey, JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newAddr.quartier.trim() || !newAddr.street.trim()) return
    const item: AddressItem = {
      id: String(Date.now()),
      ...newAddr,
      isDefault: addresses.length === 0,
    }
    saveAddresses([item, ...addresses])
    setNewAddr({ label: 'Domicile', city: 'Casablanca', quartier: '', street: '', instructions: '' })
    setShowAddrForm(false)
    showToast({ type: 'success', title: 'Adresse ajoutée', message: 'Votre adresse de livraison a été enregistrée.' })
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

  const navItems: Array<{ key: SectionKey | 'orders' | 'favorites'; label: string; icon: React.ReactNode; route?: string }> = [
    { key: 'profile', label: 'Mon Profil', icon: <UserRound size={18} /> },
    { key: 'orders', label: 'Mes Commandes', icon: <Package size={18} />, route: '/mes-commandes' },
    { key: 'addresses', label: 'Mes Adresses', icon: <MapPin size={18} /> },
    { key: 'favorites', label: 'Mes Favoris', icon: <Heart size={18} />, route: '/favoris' },
    { key: 'notifications', label: 'Notifications', icon: <Bell size={18} /> },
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

              <Box sx={{ display: 'flex', flexDirection: { xs: 'row', md: 'column' }, gap: 0.5, overflowX: { xs: 'auto', md: 'visible' } }}>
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
                        gap: 1.25,
                        px: 1.5,
                        py: 1.1,
                        borderRadius: '12px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        bgcolor: isActive ? UI.lightGreen : 'transparent',
                        color: isActive ? UI.primary : UI.textPrimary,
                        fontWeight: isActive ? 700 : 500,
                        fontSize: '0.9rem',
                        transition: 'all 0.15s ease',
                        '&:hover': { bgcolor: UI.lightGreen, color: UI.primary },
                      }}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Box>
                  )
                })}

                <Divider sx={{ my: 1, display: { xs: 'none', md: 'block' }, borderColor: UI.border }} />

                <Box
                  onClick={() => logout()}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.25,
                    px: 1.5,
                    py: 1.1,
                    borderRadius: '12px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    color: '#C62828',
                    fontWeight: 600,
                    fontSize: '0.9rem',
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
                  <Typography variant="body2" sx={{ color: UI.textSecondary, mt: 0.25 }}>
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

                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, flexWrap: 'wrap' }}>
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

            {/* Section: Mes Adresses */}
            {activeSection === 'addresses' && (
              <Card elevation={0} sx={{ bgcolor: UI.white, border: `1px solid ${UI.border}`, borderRadius: '18px' }}>
                <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5, flexWrap: 'wrap', gap: 1 }}>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: UI.textPrimary }}>Mes Adresses</Typography>
                      <Typography variant="body2" sx={{ color: UI.textSecondary }}>Gérez vos adresses de livraison</Typography>
                    </Box>
                    <Button
                      variant="contained"
                      startIcon={<Plus size={16} />}
                      onClick={() => setShowAddrForm((p) => !p)}
                      sx={{ borderRadius: '10px', bgcolor: UI.primary, textTransform: 'none', fontWeight: 600, boxShadow: 'none', '&:hover': { bgcolor: UI.darkGreen } }}
                    >
                      Ajouter une adresse
                    </Button>
                  </Box>

                  {showAddrForm && (
                    <Box component="form" onSubmit={handleAddAddress} sx={{ p: 2, mb: 2.5, bgcolor: UI.bg, borderRadius: '14px', border: `1px solid ${UI.border}` }}>
                      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mb: 2 }}>
                        <TextField label="Libellé (ex: Domicile)" size="small" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} />
                        <TextField label="Ville" size="small" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} required />
                        <TextField label="Quartier" size="small" value={newAddr.quartier} onChange={(e) => setNewAddr({ ...newAddr, quartier: e.target.value })} required />
                        <TextField label="Adresse / Rue" size="small" value={newAddr.street} onChange={(e) => setNewAddr({ ...newAddr, street: e.target.value })} required />
                      </Box>
                      <TextField label="Instructions de livraison" size="small" fullWidth value={newAddr.instructions} onChange={(e) => setNewAddr({ ...newAddr, instructions: e.target.value })} sx={{ mb: 2 }} />
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Button size="small" onClick={() => setShowAddrForm(false)}>Annuler</Button>
                        <Button size="small" type="submit" variant="contained" sx={{ bgcolor: UI.primary }}>Enregistrer</Button>
                      </Box>
                    </Box>
                  )}

                  {addresses.length === 0 ? (
                    <Typography variant="body2" sx={{ color: UI.textSecondary, py: 3, textAlign: 'center' }}>
                      Aucune adresse enregistrée pour le moment.
                    </Typography>
                  ) : (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      {addresses.map((addr) => (
                        <Box key={addr.id} sx={{ p: 2, borderRadius: '12px', border: `1px solid ${addr.isDefault ? UI.primary : UI.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
                          <Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{addr.label}</Typography>
                              {addr.isDefault && <Chip label="Par défaut" size="small" sx={{ bgcolor: UI.lightGreen, color: UI.primary, fontWeight: 600, height: 20 }} />}
                            </Box>
                            <Typography variant="body2" sx={{ color: UI.textSecondary }}>
                              {addr.street}, {addr.quartier}, {addr.city}
                            </Typography>
                          </Box>
                          <Box sx={{ display: 'flex', gap: 1 }}>
                            {!addr.isDefault && (
                              <Button size="small" onClick={() => saveAddresses(addresses.map((a) => ({ ...a, isDefault: a.id === addr.id })))}>
                                Définir par défaut
                              </Button>
                            )}
                            <IconButton size="small" color="error" onClick={() => saveAddresses(addresses.filter((a) => a.id !== addr.id))}>
                              <Trash2 size={16} />
                            </IconButton>
                          </Box>
                        </Box>
                      ))}
                    </Box>
                  )}
                </CardContent>
              </Card>
            )}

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
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 440 }}>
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
                        sx={{ alignSelf: 'flex-start', borderRadius: '10px', bgcolor: UI.primary, textTransform: 'none', fontWeight: 600, boxShadow: 'none', '&:hover': { bgcolor: UI.darkGreen } }}
                      >
                        Mettre à jour le mot de passe
                      </Button>
                    </Box>
                  </form>
                </CardContent>
              </Card>
            )}

            {/* Section: Notifications */}
            {activeSection === 'notifications' && (
              <Card elevation={0} sx={{ bgcolor: UI.white, border: `1px solid ${UI.border}`, borderRadius: '18px' }}>
                <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: UI.textPrimary, mb: 0.5 }}>
                    Mes Préférences
                  </Typography>
                  <Typography variant="body2" sx={{ color: UI.textSecondary, mb: 2.5 }}>
                    Choisissez comment vous souhaitez être informé
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {[
                      { key: 'emailNotifs', label: 'Notifications par email', desc: 'Recevoir les confirmations et factures par email' },
                      { key: 'orderStatus', label: 'Suivi des commandes', desc: 'Alertes lors de la préparation et livraison' },
                      { key: 'promoAlerts', label: 'Offres & promotions', desc: 'Être informé des paniers et fruits de saison en promotion' },
                    ].map((item) => (
                      <Box key={item.key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, borderRadius: '12px', border: `1px solid ${UI.border}` }}>
                        <Box>
                          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{item.label}</Typography>
                          <Typography variant="caption" sx={{ color: UI.textSecondary }}>{item.desc}</Typography>
                        </Box>
                        <Switch
                          checked={prefs[item.key as keyof typeof prefs]}
                          onChange={(e) => setPrefs({ ...prefs, [item.key]: e.target.checked })}
                          color="success"
                        />
                      </Box>
                    ))}
                  </Box>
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
