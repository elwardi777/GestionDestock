import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Typography } from '@mui/material'
import { CheckCircle, ArrowRight } from 'lucide-react'

const VerifyEmailSuccessPage: React.FC = () => {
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
            bgcolor: '#E8F5E9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            mx: 'auto',
            mb: 3
          }}
        >
          <CheckCircle size={40} color="#168A45" />
        </Box>

        <Typography variant="h4" sx={{ fontWeight: 700, color: '#1a1a1a', mb: 2 }}>
          Email vérifié avec succès !
        </Typography>

        <Typography variant="body1" sx={{ color: '#666', mb: 4 }}>
          Votre adresse email a été vérifiée. Votre compte est maintenant actif et vous pouvez vous connecter.
        </Typography>

        <Button
          onClick={() => navigate('/login')}
          variant="contained"
          endIcon={<ArrowRight size={18} />}
          sx={{
            py: 1.5,
            px: 4,
            borderRadius: 2,
            bgcolor: '#168A45',
            '&:hover': { bgcolor: '#064E35' }
          }}
        >
          Se connecter
        </Button>
      </Box>
    </div>
  )
}

export default VerifyEmailSuccessPage
