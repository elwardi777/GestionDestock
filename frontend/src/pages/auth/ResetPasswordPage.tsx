import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Box, Button, CircularProgress, TextField, Typography, LinearProgress } from '@mui/material'
import { Lock, ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { authApi } from '../../services/api'
import { useToast } from '../../components/notifications/ToastProvider'

const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!token) {
      showToast({
        type: 'error',
        title: 'Token manquant',
        message: 'Le lien de réinitialisation est invalide.',
      })
      navigate('/forgot-password')
    }
  }, [token, navigate, showToast])

  const getPasswordStrength = (pwd: string) => {
    if (!pwd) return { label: '', color: '#E2E9E3', value: 0 }
    let score = 0
    if (pwd.length >= 8) score += 1
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1
    if (/\d/.test(pwd)) score += 1
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1

    if (pwd.length < 8 || score <= 1) return { label: 'Faible', color: '#D32F2F', value: 33 }
    if (score <= 3) return { label: 'Moyen', color: '#ED6C02', value: 66 }
    return { label: 'Fort', color: '#168A45', value: 100 }
  }

  const strength = getPasswordStrength(password)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (password.length < 8) {
      showToast({
        type: 'error',
        title: 'Mot de passe faible',
        message: 'Le mot de passe doit contenir au moins 8 caractères.',
      })
      return
    }

    if (password !== confirmPassword) {
      showToast({
        type: 'error',
        title: 'Erreur de validation',
        message: 'Les mots de passe ne correspondent pas.',
      })
      return
    }

    setLoading(true)
    try {
      await authApi.resetPassword({
        token,
        new_password: password,
        confirm_password: confirmPassword
      })
      showToast({
        type: 'success',
        title: 'Mot de passe réinitialisé',
        message: 'Votre mot de passe a été réinitialisé avec succès.',
      })
      navigate('/login')
    } catch (err: any) {
      const detail = err.response?.data?.detail || 'Erreur lors de la réinitialisation.'
      showToast({
        type: 'error',
        title: 'Erreur',
        message: detail,
      })
    } finally {
      setLoading(false)
    }
  }

  if (!token) {
    return null
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%)',
      padding: '20px'
    }}>
      <Box
        sx={{
          maxWidth: 480,
          width: '100%',
          bgcolor: 'white',
          borderRadius: 3,
          boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
          p: 4,
          textAlign: 'center'
        }}
      >
        <Box
          sx={{
            width: 80,
            height: 80,
            borderRadius: '50%',
            bgcolor: '#E8F5E9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            mx: 'auto',
            mb: 3
          }}
        >
          <Lock size={40} color="#168A45" />
        </Box>

        <Typography variant="h4" sx={{ fontWeight: 700, color: '#1a1a1a', mb: 2 }}>
          Réinitialiser le mot de passe
        </Typography>

        <Typography variant="body1" sx={{ color: '#666', mb: 4 }}>
          Entrez votre nouveau mot de passe ci-dessous.
        </Typography>

        <form onSubmit={handleSubmit}>
          <Box sx={{ position: 'relative', mb: 2 }}>
            <TextField
              fullWidth
              label="Nouveau mot de passe"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2,
                }
              }}
            />
            <Button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              sx={{
                position: 'absolute',
                right: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                minWidth: 'auto',
                p: 0.5
              }}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </Button>
          </Box>

          {password && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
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

          <Box sx={{ position: 'relative', mb: 3 }}>
            <TextField
              fullWidth
              label="Confirmer le mot de passe"
              type={showConfirm ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2,
                }
              }}
            />
            <Button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              sx={{
                position: 'absolute',
                right: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                minWidth: 'auto',
                p: 0.5
              }}
            >
              {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
            </Button>
          </Box>

          <Button
            type="submit"
            fullWidth
            variant="contained"
            disabled={loading}
            startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <Lock size={18} />}
            sx={{
              py: 1.5,
              borderRadius: 2,
              bgcolor: '#168A45',
              '&:hover': { bgcolor: '#064E35' }
            }}
          >
            {loading ? 'Réinitialisation...' : 'Réinitialiser le mot de passe'}
          </Button>
        </form>

        <Button
          onClick={() => navigate('/login')}
          startIcon={<ArrowLeft size={18} />}
          sx={{
            mt: 3,
            color: '#666',
            '&:hover': { bgcolor: 'transparent' }
          }}
        >
          Retour à la connexion
        </Button>
      </Box>
    </div>
  )
}

export default ResetPasswordPage
