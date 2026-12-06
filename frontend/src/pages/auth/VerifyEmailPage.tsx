import React, { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Box, CircularProgress, Typography } from '@mui/material'
import { authApi } from '../../services/api'
import { useToast } from '../../components/notifications/ToastProvider'

const VerifyEmailPage: React.FC = () => {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const verifyEmail = async () => {
      if (!token) {
        showToast({
          type: 'error',
          title: 'Token manquant',
          message: 'Le lien de vérification est invalide.',
        })
        navigate('/verify-email-error')
        return
      }

      try {
        await authApi.verifyEmail(token)
        navigate('/verify-email-success')
      } catch (err: any) {
        const detail = err.response?.data?.detail || 'Erreur lors de la vérification.'
        showToast({
          type: 'error',
          title: 'Erreur de vérification',
          message: detail,
        })
        navigate('/verify-email-error')
      } finally {
        setLoading(false)
      }
    }

    verifyEmail()
  }, [token, navigate, showToast])

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%)',
      padding: '20px'
    }}>
      <Box sx={{ textAlign: 'center' }}>
        <CircularProgress size={60} sx={{ color: '#168A45', mb: 3 }} />
        <Typography variant="h6" sx={{ color: '#666' }}>
          Vérification de votre email en cours...
        </Typography>
      </Box>
    </div>
  )
}

export default VerifyEmailPage
