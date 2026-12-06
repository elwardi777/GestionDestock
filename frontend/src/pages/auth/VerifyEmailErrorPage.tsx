import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Typography } from '@mui/material'
import { XCircle, RefreshCw, ArrowLeft } from 'lucide-react'

const VerifyEmailErrorPage: React.FC = () => {
  const navigate = useNavigate()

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
            bgcolor: '#FFEBEE',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            mx: 'auto',
            mb: 3
          }}
        >
          <XCircle size={40} color="#D32F2F" />
        </Box>

        <Typography variant="h4" sx={{ fontWeight: 700, color: '#1a1a1a', mb: 2 }}>
          Échec de la vérification
        </Typography>

        <Typography variant="body1" sx={{ color: '#666', mb: 4 }}>
          Le lien de vérification est invalide ou a expiré. Veuillez demander un nouveau lien de vérification.
        </Typography>

        <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', sm: 'row' } }}>
          <Button
            onClick={() => navigate('/resend-verification')}
            variant="contained"
            startIcon={<RefreshCw size={18} />}
            sx={{
              py: 1.5,
              px: 4,
              borderRadius: 2,
              bgcolor: '#168A45',
              '&:hover': { bgcolor: '#064E35' },
              flex: 1
            }}
          >
            Renvoyer l'email
          </Button>

          <Button
            onClick={() => navigate('/login')}
            variant="outlined"
            startIcon={<ArrowLeft size={18} />}
            sx={{
              py: 1.5,
              px: 4,
              borderRadius: 2,
              borderColor: '#168A45',
              color: '#168A45',
              '&:hover': { borderColor: '#064E35', color: '#064E35' },
              flex: 1
            }}
          >
            Retour
          </Button>
        </Box>
      </Box>
    </div>
  )
}

export default VerifyEmailErrorPage
