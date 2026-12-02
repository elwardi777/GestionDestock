import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Box,
  Typography,
  TextField,
  Button,
  Alert,
  InputAdornment,
  IconButton,
  Checkbox,
  FormControlLabel,
  CircularProgress,
} from '@mui/material'
import { Eye, EyeOff, Mail, Lock, ArrowRight } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../components/notifications/ToastProvider'
import { AuthSplitLayout, AUTH_COLORS, authInputSx } from '../../components/auth/AuthSplitLayout'

const REMEMBERED_EMAIL_KEY = 'dfl_remembered_email'

const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const { login, user } = useAuth()
  const { showToast } = useToast()

  const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY) || ''
  const [email, setEmail] = useState(savedEmail)
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(Boolean(savedEmail))
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  React.useEffect(() => {
    if (user) {
      if (user.role === 'client') navigate('/')
      else if (user.role === 'livreur') navigate('/delivery')
      else if (user.role === 'acheteur') navigate('/admin/achats')
      else navigate('/admin')
    }
  }, [user, navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setError('')
    setLoading(true)
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim())
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY)
      }
      await login(email.trim(), password)
    } catch (err: any) {
      const detail = err.response?.data?.detail || 'Adresse email ou mot de passe incorrect.'
      setError(detail)
      showToast({
        type: 'error',
        title: 'Erreur de connexion',
        message: detail,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitLayout cardMaxWidth={440}>
      <Box sx={{ textAlign: 'center', mb: 3.25 }} className="dfl-stagger-1">
        <Box
          component="img"
          src="/logo.png"
          alt="DFL Fresh"
          sx={{ height: 54, width: 'auto', objectFit: 'contain', mx: 'auto', mb: 1.75 }}
        />
        <Typography
          variant="h5"
          sx={{ fontWeight: 800, color: AUTH_COLORS.text, letterSpacing: '-0.015em' }}
        >
          Bienvenue sur DFL Fresh
        </Typography>
        <Typography variant="body2" sx={{ color: AUTH_COLORS.secondaryText, mt: 0.6 }}>
          Connectez-vous à votre espace personnel
        </Typography>
      </Box>

      {error && (
        <Alert
          severity="error"
          sx={{
            mb: 2.5,
            borderRadius: '10px',
            border: '1px solid rgba(211, 47, 47, 0.25)',
          }}
        >
          {error}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Box className="dfl-stagger-2" sx={{ mb: 2.25 }}>
          <TextField
            fullWidth
            label="Adresse email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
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

        <Box className="dfl-stagger-3" sx={{ mb: 1.5 }}>
          <TextField
            fullWidth
            label="Mot de passe"
            type={showPass ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
        </Box>

        <Box
          className="dfl-stagger-4"
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2.5 }}
        >
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                sx={{
                  color: '#B8C9BC',
                  '&.Mui-checked': { color: AUTH_COLORS.primaryGreen },
                }}
              />
            }
            label={
              <Typography variant="body2" sx={{ color: AUTH_COLORS.secondaryText, fontSize: '0.84rem' }}>
                Se souvenir de moi
              </Typography>
            }
          />
        </Box>

        <Box className="dfl-stagger-5">
          <Button
            fullWidth
            type="submit"
            variant="contained"
            disabled={loading || !email.trim() || !password}
            size="large"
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
                <span>Connexion en cours...</span>
              </Box>
            ) : (
              'Se connecter'
            )}
          </Button>
        </Box>
      </Box>

      <Typography
        variant="body2"
        sx={{ textAlign: 'center', color: AUTH_COLORS.secondaryText, mt: 3 }}
      >
        Pas encore de compte ?{' '}
        <Link to="/register" style={{ color: AUTH_COLORS.primaryGreen, fontWeight: 700 }}>
          Créer un compte
        </Link>
      </Typography>

      <Box
        sx={{
          mt: 3,
          p: 1.5,
          bgcolor: AUTH_COLORS.lightGreen,
          borderRadius: '10px',
          border: '1px solid rgba(35, 139, 50, 0.16)',
          textAlign: 'center',
        }}
      >
        <Typography variant="caption" sx={{ color: AUTH_COLORS.darkGreen, display: 'block' }}>
          <strong>Compte Admin :</strong> admin@dflfresh.ma / Admin@2024!
        </Typography>
      </Box>
    </AuthSplitLayout>
  )
}

export default LoginPage
