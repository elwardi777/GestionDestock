import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  LinearProgress,
  Typography,
} from '@mui/material'
import { Eye, EyeOff, Lock, Mail, Phone, UserRound } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../notifications/ToastProvider'
import { authApi } from '../../services/api'
import './AuthAnimatedCard.css'

const REMEMBERED_EMAIL_KEY = 'dfl_remembered_email'

const getPasswordStrength = (password: string) => {
  if (!password) return { label: '', color: '#E2E9E3', value: 0 }
  let score = 0
  if (password.length >= 8) score += 1
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1

  if (password.length < 8 || score <= 1) return { label: 'Faible', color: '#D32F2F', value: 33 }
  if (score <= 3) return { label: 'Moyen', color: '#ED6C02', value: 66 }
  return { label: 'Fort', color: '#168A45', value: 100 }
}

interface Props {
  initialMode: 'login' | 'register'
}

const AuthAnimatedView: React.FC<Props> = ({ initialMode }) => {
  const navigate = useNavigate()
  const { login, register, user } = useAuth()
  const { showToast } = useToast()

  const [isRegister, setIsRegister] = useState(initialMode === 'register')

  // Login state
  const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY) || ''
  const [loginEmail, setLoginEmail] = useState(savedEmail)
  const [loginPassword, setLoginPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(Boolean(savedEmail))
  const [showLoginPass, setShowLoginPass] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

  // Register state
  const [regForm, setRegForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
  })
  const [showRegPass, setShowRegPass] = useState(false)
  const [showRegConfirm, setShowRegConfirm] = useState(false)
  const [regError, setRegError] = useState('')
  const [regLoading, setRegLoading] = useState(false)

  useEffect(() => {
    setIsRegister(initialMode === 'register')
  }, [initialMode])

  useEffect(() => {
    if (user) {
      if (user.role === 'client') navigate('/')
      else if (user.role === 'livreur') navigate('/delivery')
      else if (user.role === 'acheteur') navigate('/admin/achats')
      else navigate('/admin')
    }
  }, [user, navigate])

  const strength = useMemo(() => getPasswordStrength(regForm.password), [regForm.password])

  const switchMode = (toRegister: boolean) => {
    setIsRegister(toRegister)
    setLoginError('')
    setRegError('')
    window.history.replaceState(null, '', toRegister ? '/register' : '/login')
  }

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loginLoading) return
    setLoginError('')
    setLoginLoading(true)
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, loginEmail.trim())
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY)
      }
      await login(loginEmail.trim(), loginPassword)
    } catch (err: any) {
      const detail = err.response?.data?.detail || 'Adresse email ou mot de passe incorrect.'
      setLoginError(detail)
      showToast({ type: 'error', title: 'Erreur de connexion', message: detail })
    } finally {
      setLoginLoading(false)
    }
  }

  const handleResendVerification = async () => {
    if (!loginEmail.trim()) {
      showToast({
        type: 'error',
        title: 'Email requis',
        message: 'Veuillez entrer votre adresse email d\'abord.',
      })
      return
    }

    try {
      await authApi.resendVerification(loginEmail.trim())
      showToast({
        type: 'success',
        title: 'Email renvoyé',
        message: 'Si un compte existe avec cet email, vous recevrez un email de vérification.',
      })
    } catch (err: any) {
      const detail = err.response?.data?.detail || 'Erreur lors de l\'envoi de l\'email.'
      showToast({
        type: 'error',
        title: 'Erreur',
        message: detail,
      })
    }
  }

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (regLoading) return
    if (regForm.password.length < 8) {
      const msg = 'Le mot de passe doit contenir au moins 8 caractères.'
      setRegError(msg)
      showToast({ type: 'error', title: 'Mot de passe invalide', message: msg })
      return
    }
    if (regForm.password !== regForm.confirm_password) {
      const msg = 'Les mots de passe ne correspondent pas.'
      setRegError(msg)
      showToast({ type: 'error', title: 'Erreur de validation', message: msg })
      return
    }
    setRegError('')
    setRegLoading(true)
    try {
      await register(regForm)
      // register() already navigates to /check-email
    } catch (err: any) {
      const rawDetail = err.response?.data?.detail
      const detail = Array.isArray(rawDetail)
        ? rawDetail[0]?.msg || 'Veuillez vérifier les informations saisies.'
        : rawDetail || 'Erreur lors de la création du compte.'
      setRegError(detail)
      showToast({ type: 'error', title: "Erreur d'inscription", message: detail })
    } finally {
      setRegLoading(false)
    }
  }

  return (
    <div className="dfl-auth-page">
      <div className={`dfl-auth-wrapper${isRegister ? ' active' : ''}`}>
        <span className="rotate-bg" />
        <span className="rotate-bg2" />

        {/* LOGIN FORM */}
        <div className="form-box login">
          <div className="dfl-auth-form-inner">
            <div className="dfl-mobile-brand">
              <img
                src="/logo.png"
                alt="DFL Fresh"
                style={{ height: 48, width: 'auto', objectFit: 'contain', marginBottom: 8 }}
              />
            </div>
            <h2 className="title animation" style={{ '--i': 0, '--j': 8 } as React.CSSProperties}>
              Connexion
            </h2>
            <p className="dfl-auth-subtitle animation" style={{ '--i': 0, '--j': 8 } as React.CSSProperties}>
              Accédez à votre espace client DFL Fresh
            </p>

          {loginError && (
            <Alert severity="error" sx={{ mb: 1.5, borderRadius: '10px', py: 0.25 }}>
              {loginError}
              {loginError.includes('pas encore été vérifiée') && (
                <Box sx={{ mt: 1 }}>
                  <Typography
                    component="button"
                    type="button"
                    onClick={handleResendVerification}
                    sx={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      color: '#064E35',
                      fontWeight: 600,
                      textDecoration: 'underline',
                    }}
                  >
                    Renvoyer l'email de vérification
                  </Typography>
                </Box>
              )}
            </Alert>
          )}

          <form onSubmit={handleLoginSubmit}>
            <div
              className={`dfl-input-box animation${loginEmail ? ' has-value' : ''}`}
              style={{ '--i': 1, '--j': 9 } as React.CSSProperties}
            >
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                autoComplete="email"
              />
              <label>Adresse email</label>
              <span className="dfl-input-icon">
                <Mail size={17} />
              </span>
            </div>

            <div
              className={`dfl-input-box animation${loginPassword ? ' has-value' : ''}`}
              style={{ '--i': 2, '--j': 10 } as React.CSSProperties}
            >
              <input
                type={showLoginPass ? 'text' : 'password'}
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                autoComplete="current-password"
              />
              <label>Mot de passe</label>
              <button
                type="button"
                onClick={() => setShowLoginPass((p) => !p)}
                className="dfl-input-icon"
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                aria-label="Afficher le mot de passe"
              >
                {showLoginPass ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            <Box
              className="animation"
              style={{ '--i': 3, '--j': 11 } as React.CSSProperties}
              sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}
            >
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    sx={{ color: '#94A3B8', '&.Mui-checked': { color: '#168A45' } }}
                  />
                }
                label={
                  <Typography variant="caption" sx={{ color: '#475569', fontWeight: 500 }}>
                    Se souvenir de moi
                  </Typography>
                }
              />
              <Typography
                component="button"
                type="button"
                onClick={() => navigate('/forgot-password')}
                sx={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.75rem',
                  color: '#064E35',
                  fontWeight: 600,
                }}
              >
                Mot de passe oublié ?
              </Typography>
            </Box>

            <button
              type="submit"
              disabled={loginLoading || !loginEmail.trim() || !loginPassword}
              className="dfl-auth-btn animation"
              style={{ '--i': 4, '--j': 12 } as React.CSSProperties}
            >
              {loginLoading ? <CircularProgress size={18} color="inherit" /> : 'Se connecter'}
            </button>

            <div className="dfl-link-txt animation" style={{ '--i': 5, '--j': 13 } as React.CSSProperties}>
              Pas encore de compte ?{' '}
              <button type="button" onClick={() => switchMode(true)}>
                Créer un compte
              </button>
            </div>
          </form>
          </div>
        </div>

        {/* LOGIN WELCOME PANEL */}
        <div className="info-text login">
          <img
            src="/logo.png"
            alt="DFL Fresh"
            className="animation"
            style={{
              height: 58,
              width: 'auto',
              objectFit: 'contain',
              marginBottom: 14,
              filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.25))',
              '--i': 0,
              '--j': 8,
            } as React.CSSProperties}
          />
          <h2 className="animation" style={{ '--i': 1, '--j': 9 } as React.CSSProperties}>
            Bon retour !
          </h2>
          <p className="animation" style={{ '--i': 2, '--j': 10 } as React.CSSProperties}>
            Retrouvez vos fruits et légumes frais livrés directement chez vous avec DFL Fresh.
          </p>
        </div>

        {/* REGISTER FORM */}
        <div className="form-box register">
          <div className="dfl-auth-form-inner">
            <div className="dfl-mobile-brand">
              <img
                src="/logo.png"
                alt="DFL Fresh"
                style={{ height: 48, width: 'auto', objectFit: 'contain', marginBottom: 8 }}
              />
            </div>
            <h2 className="title animation" style={{ '--i': 8, '--j': 0 } as React.CSSProperties}>
              Créer un compte
            </h2>
            <p className="dfl-auth-subtitle animation" style={{ '--i': 8, '--j': 0 } as React.CSSProperties}>
              Rejoignez DFL Fresh en quelques secondes
            </p>

          {regError && (
            <Alert severity="error" sx={{ mb: 1, borderRadius: '10px', py: 0.25 }}>
              {regError}
            </Alert>
          )}

          <form onSubmit={handleRegisterSubmit}>
            <div className="dfl-register-grid">
              <div
                className={`dfl-input-box animation${regForm.full_name ? ' has-value' : ''}`}
                style={{ '--i': 9, '--j': 1, margin: '10px 0' } as React.CSSProperties}
              >
                <input
                  type="text"
                  required
                  value={regForm.full_name}
                  onChange={(e) => setRegForm((p) => ({ ...p, full_name: e.target.value }))}
                  autoComplete="name"
                />
                <label>Nom complet</label>
                <span className="dfl-input-icon">
                  <UserRound size={16} />
                </span>
              </div>

              <div
                className={`dfl-input-box animation${regForm.phone ? ' has-value' : ''}`}
                style={{ '--i': 10, '--j': 2, margin: '10px 0' } as React.CSSProperties}
              >
                <input
                  type="tel"
                  required
                  value={regForm.phone}
                  onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                  autoComplete="tel"
                />
                <label>Téléphone</label>
                <span className="dfl-input-icon">
                  <Phone size={16} />
                </span>
              </div>
            </div>

            <div
              className={`dfl-input-box animation${regForm.email ? ' has-value' : ''}`}
              style={{ '--i': 11, '--j': 3, margin: '10px 0' } as React.CSSProperties}
            >
              <input
                type="email"
                required
                value={regForm.email}
                onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                autoComplete="email"
              />
              <label>Adresse email</label>
              <span className="dfl-input-icon">
                <Mail size={16} />
              </span>
            </div>

            <div
              className={`dfl-input-box animation${regForm.password ? ' has-value' : ''}`}
              style={{ '--i': 12, '--j': 4, margin: '10px 0' } as React.CSSProperties}
            >
              <input
                type={showRegPass ? 'text' : 'password'}
                required
                value={regForm.password}
                onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                autoComplete="new-password"
              />
              <label>Mot de passe</label>
              <button
                type="button"
                onClick={() => setShowRegPass((p) => !p)}
                className="dfl-input-icon"
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                aria-label="Afficher le mot de passe"
              >
                {showRegPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {regForm.password && (
              <Box
                className="animation"
                style={{ '--i': 12, '--j': 4 } as React.CSSProperties}
                sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}
              >
                <LinearProgress
                  variant="determinate"
                  value={strength.value}
                  sx={{
                    flex: 1,
                    height: 5,
                    borderRadius: 99,
                    bgcolor: '#E2E9E3',
                    '& .MuiLinearProgress-bar': { bgcolor: strength.color, borderRadius: 99 },
                  }}
                />
                <Typography variant="caption" sx={{ fontWeight: 700, color: strength.color, fontSize: '0.7rem' }}>
                  {strength.label}
                </Typography>
              </Box>
            )}

            <div
              className={`dfl-input-box animation${regForm.confirm_password ? ' has-value' : ''}`}
              style={{ '--i': 13, '--j': 5, margin: '10px 0 16px' } as React.CSSProperties}
            >
              <input
                type={showRegConfirm ? 'text' : 'password'}
                required
                value={regForm.confirm_password}
                onChange={(e) => setRegForm((p) => ({ ...p, confirm_password: e.target.value }))}
                autoComplete="new-password"
              />
              <label>Confirmer le mot de passe</label>
              <button
                type="button"
                onClick={() => setShowRegConfirm((p) => !p)}
                className="dfl-input-icon"
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                aria-label="Afficher la confirmation"
              >
                {showRegConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <button
              type="submit"
              disabled={regLoading}
              className="dfl-auth-btn animation"
              style={{ '--i': 14, '--j': 6 } as React.CSSProperties}
            >
              {regLoading ? <CircularProgress size={18} color="inherit" /> : 'Créer mon compte'}
            </button>

            <div className="dfl-link-txt animation" style={{ '--i': 15, '--j': 7 } as React.CSSProperties}>
              Déjà inscrit ?{' '}
              <button type="button" onClick={() => switchMode(false)}>
                Se connecter
              </button>
            </div>
          </form>
          </div>
        </div>

        {/* REGISTER WELCOME PANEL */}
        <div className="info-text register">
          <img
            src="/logo.png"
            alt="DFL Fresh"
            className="animation"
            style={{
              height: 58,
              width: 'auto',
              objectFit: 'contain',
              marginBottom: 14,
              filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.25))',
              '--i': 8,
              '--j': 0,
            } as React.CSSProperties}
          />
          <h2 className="animation" style={{ '--i': 9, '--j': 1 } as React.CSSProperties}>
            Bienvenue !
          </h2>
          <p className="animation" style={{ '--i': 10, '--j': 2 } as React.CSSProperties}>
            Rejoignez DFL Fresh en quelques secondes et commandez vos produits frais en ligne.
          </p>
        </div>
      </div>
    </div>
  )
}

export default AuthAnimatedView

