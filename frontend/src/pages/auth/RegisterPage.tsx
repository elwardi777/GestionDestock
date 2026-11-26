import React, { useMemo, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Box,
  Typography,
  TextField,
  Button,
  Alert,
  InputAdornment,
  IconButton,
  CircularProgress,
  LinearProgress,
} from '@mui/material'
import { UserRound, Mail, Phone, Lock, Eye, EyeOff, ArrowRight, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../components/notifications/ToastProvider'
import { AuthSplitLayout, AUTH_COLORS, authInputSx } from '../../components/auth/AuthSplitLayout'

const getPasswordStrength = (password: string) => {
  if (!password) {
    return { label: '', color: '#E2E9E3', value: 0 }
  }
  let score = 0
  if (password.length >= 8) score += 1
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1

  if (password.length < 8 || score <= 1) {
    return { label: 'Faible', color: '#D32F2F', value: 33 }
  }
  if (score <= 3) {
    return { label: 'Moyen', color: '#ED6C02', value: 66 }
  }
  return { label: 'Fort', color: '#238B32', value: 100 }
}

const RegisterPage: React.FC = () => {
  const navigate = useNavigate()
  const { register } = useAuth()
  const { showToast } = useToast()

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
  })
  const [showPass, setShowPass] = useState(false)
  const [showConfirmPass, setShowConfirmPass] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password])
  const passwordsMismatch =
    Boolean(form.confirm_password) && form.password !== form.confirm_password

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return

    if (form.password.length < 8) {
      const msg = 'Le mot de passe doit contenir au moins 8 caractères.'
      setError(msg)
      showToast({ type: 'error', title: 'Mot de passe invalide', message: msg })
      return
    }

    if (form.password !== form.confirm_password) {
      const msg = 'Les mots de passe ne correspondent pas.'
      setError(msg)
      showToast({ type: 'error', title: 'Erreur de validation', message: msg })
      return
    }

    setError('')
    setLoading(true)
    try {
      await register(form)
      navigate('/login')
    } catch (err: any) {
      const rawDetail = err.response?.data?.detail
      const detail = Array.isArray(rawDetail)
        ? rawDetail[0]?.msg || 'Veuillez vérifier les informations saisies.'
        : rawDetail || 'Erreur lors de la création du compte.'
      setError(detail)
      showToast({
        type: 'error',
        title: "Erreur d'inscription",
        message: detail,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitLayout
      headline="Rejoignez la fraîcheur DFL Fresh."
      description="Créez votre compte client en quelques secondes pour commander des fruits et légumes frais livrés directement chez vous."
      cardMaxWidth={470}
    >
      <Box sx={{ textAlign: 'center', mb: 2.75 }} className="dfl-stagger-1">
        <Box
          component="img"
          src="/logo.png"
          alt="DFL Fresh"
          sx={{ height: 52, width: 'auto', objectFit: 'contain', mx: 'auto', mb: 1.5 }}
        />
        <Typography
          variant="h5"
          sx={{ fontWeight: 800, color: AUTH_COLORS.text, letterSpacing: '-0.015em' }}
        >
          Créer un compte client
        </Typography>
        <Typography variant="body2" sx={{ color: AUTH_COLORS.secondaryText, mt: 0.5 }}>
          Rejoignez DFL Fresh et commandez en ligne.
        </Typography>
      </Box>

      {error && (
        <Alert
          severity="error"
          sx={{
            mb: 2.25,
            borderRadius: '10px',
            border: '1px solid rgba(211, 47, 47, 0.25)',
          }}
        >
          {error}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmit}>
        <Box className="dfl-stagger-2" sx={{ mb: 1.75 }}>
          <TextField
            fullWidth
            label="Nom complet"
            type="text"
            autoComplete="name"
            value={form.full_name}
            onChange={(e) => setForm((prev) => ({ ...prev, full_name: e.target.value }))}
            required
            sx={authInputSx}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <UserRound size={18} color={AUTH_COLORS.secondaryText} />
                </InputAdornment>
              ),
            }}
          />
        </Box>

        <Box className="dfl-stagger-2" sx={{ mb: 1.75 }}>
          <TextField
            fullWidth
            label="Adresse email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            required
            sx={authInputSx}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Mail size={18} color={AUTH_COLORS.secondaryText} />
                </InputAdornment>
              ),
            }}
          />
        </Box>

        <Box className="dfl-stagger-3" sx={{ mb: 1.75 }}>
          <TextField
            fullWidth
            label="Téléphone"
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
            required
            sx={authInputSx}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Phone size={18} color={AUTH_COLORS.secondaryText} />
                </InputAdornment>
              ),
            }}
          />
        </Box>

        <Box className="dfl-stagger-4" sx={{ mb: form.password ? 1.5 : 1.75 }}>
          <TextField
            fullWidth
            label="Mot de passe"
            type={showPass ? 'text' : 'password'}
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
            required
            sx={authInputSx}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Lock size={18} color={AUTH_COLORS.secondaryText} />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => setShowPass((prev) => !prev)}
                    edge="end"
                    aria-label="Afficher le mot de passe"
                    sx={{ color: AUTH_COLORS.secondaryText }}
                  >
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          {form.password && (
            <Box sx={{ mt: 1, px: 0.25 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                <Typography variant="caption" sx={{ color: AUTH_COLORS.secondaryText }}>
                  Sécurité du mot de passe (min. 8 caractères)
                </Typography>
                <Typography variant="caption" sx={{ fontWeight: 700, color: strength.color }}>
                  {strength.label}
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                value={strength.value}
                sx={{
                  height: 5,
                  borderRadius: 99,
                  bgcolor: '#E2E9E3',
                  '& .MuiLinearProgress-bar': {
                    bgcolor: strength.color,
                    borderRadius: 99,
                  },
                }}
              />
            </Box>
          )}
        </Box>

        <Box className="dfl-stagger-4" sx={{ mb: 2.75 }}>
          <TextField
            fullWidth
            label="Confirmer le mot de passe"
            type={showConfirmPass ? 'text' : 'password'}
            autoComplete="new-password"
            value={form.confirm_password}
            onChange={(e) => setForm((prev) => ({ ...prev, confirm_password: e.target.value }))}
            required
            error={passwordsMismatch}
            helperText={
              passwordsMismatch
                ? 'Les mots de passe ne correspondent pas'
                : form.confirm_password && form.password === form.confirm_password
                  ? 'Les mots de passe correspondent'
                  : ''
            }
            FormHelperTextProps={{
              sx: {
                color: !passwordsMismatch && form.confirm_password ? AUTH_COLORS.primaryGreen : undefined,
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
              },
            }}
            sx={authInputSx}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  {!passwordsMismatch && form.confirm_password ? (
                    <CheckCircle2 size={18} color={AUTH_COLORS.primaryGreen} />
                  ) : (
                    <Lock size={18} color={AUTH_COLORS.secondaryText} />
                  )}
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => setShowConfirmPass((prev) => !prev)}
                    edge="end"
                    aria-label="Afficher la confirmation du mot de passe"
                    sx={{ color: AUTH_COLORS.secondaryText }}
                  >
                    {showConfirmPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
        </Box>

        <Box className="dfl-stagger-5">
          <Button
            fullWidth
            type="submit"
            variant="contained"
            size="large"
            disabled={loading || passwordsMismatch}
            endIcon={!loading ? <ArrowRight size={18} /> : undefined}
            sx={{
              height: 50,
              borderRadius: '10px',
              bgcolor: AUTH_COLORS.primaryGreen,
              fontWeight: 700,
              fontSize: '0.96rem',
              boxShadow: '0 8px 20px rgba(35, 139, 50, 0.24)',
              transition: 'transform 0.18s ease, box-shadow 0.2s ease, background-color 0.2s ease',
              '&:hover': {
                bgcolor: AUTH_COLORS.darkGreen,
                transform: 'translateY(-1px)',
                boxShadow: '0 10px 24px rgba(23, 71, 45, 0.30)',
              },
              '&:active': {
                transform: 'scale(0.985)',
              },
              '&.Mui-disabled': {
                bgcolor: '#A5CBB0',
                color: '#FFFFFF',
              },
            }}
          >
            {loading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <CircularProgress size={18} color="inherit" />
                <span>Création en cours...</span>
              </Box>
            ) : (
              'Créer mon compte'
            )}
          </Button>
        </Box>
      </Box>

      <Typography
        variant="body2"
        sx={{ textAlign: 'center', color: AUTH_COLORS.secondaryText, mt: 2.75 }}
      >
        Vous avez déjà un compte ?{' '}
        <Link to="/login" style={{ color: AUTH_COLORS.primaryGreen, fontWeight: 700 }}>
          Se connecter
        </Link>
      </Typography>
    </AuthSplitLayout>
  )
}

export default RegisterPage
