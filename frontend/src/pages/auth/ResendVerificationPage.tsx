import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, CircularProgress, TextField, Typography } from '@mui/material'
import { Mail, ArrowLeft } from 'lucide-react'
import { authApi } from '../../services/api'
import { useToast } from '../../components/notifications/ToastProvider'

const ResendVerificationPage: React.FC = () => {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      showToast({
        type: 'error',
        title: 'Email requis',
        message: 'Veuillez entrer votre adresse email.',
      })
      return
    }

    setLoading(true)
    try {
      await authApi.resendVerification(email.trim())
      showToast({
        type: 'success',
        title: 'Email renvoyé',
        message: 'Un nouvel email de vérification a été envoyé.',
      })
      navigate('/check-email')
    } catch (err: any) {
      const detail = err.response?.data?.detail || 'Erreur lors de l\'envoi de l\'email.'
      showToast({
        type: 'error',
        title: 'Erreur',
        message: detail,
      })
    } finally {
      setLoading(false)
    }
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
          <Mail size={40} color="#168A45" />
        </Box>

        <Typography variant="h4" sx={{ fontWeight: 700, color: '#1a1a1a', mb: 2 }}>
          Renvoyer l'email de vérification
        </Typography>

        <Typography variant="body1" sx={{ color: '#666', mb: 4 }}>
          Entrez votre adresse email et nous vous enverrons un nouveau lien de vérification.
        </Typography>

        <form onSubmit={handleSubmit}>
          <TextField
            fullWidth
            label="Adresse email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            sx={{
              mb: 3,
              '& .MuiOutlinedInput-root': {
                borderRadius: 2,
              }
            }}
          />
          <Button
            type="submit"
            fullWidth
            variant="contained"
            disabled={loading}
            startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <Mail size={18} />}
            sx={{
              py: 1.5,
              borderRadius: 2,
              bgcolor: '#168A45',
              '&:hover': { bgcolor: '#064E35' }
            }}
          >
            {loading ? 'Envoi en cours...' : 'Envoyer'}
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

export default ResendVerificationPage
