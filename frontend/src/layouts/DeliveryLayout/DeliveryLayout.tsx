import React from 'react'
import { Outlet } from 'react-router-dom'
import { Box, AppBar, Toolbar, Typography, Button, Avatar } from '@mui/material'
import { LogOut } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { COLORS } from '../../theme/theme'

const DeliveryLayout: React.FC = () => {
  const { user, logout } = useAuth()
  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: '#F5F7F5', overflowX: 'clip' }}>
      <AppBar position="sticky" elevation={0} sx={{ bgcolor: COLORS.darkGreen }}>
        <Toolbar sx={{ gap: 1, px: { xs: 1.5, sm: 2 } }}>
          <Box sx={{ bgcolor: 'white', borderRadius: 2, px: 1, py: 0.35, display: 'flex', alignItems: 'center', flexShrink: 0 }}>
            <Box component="img" src="/logo.png" alt="DFL Fresh" sx={{ height: { xs: 26, sm: 32 }, width: 'auto', objectFit: 'contain' }} />
          </Box>
          <Typography variant="caption" sx={{ ml: { xs: 0.5, sm: 1.5 }, color: 'rgba(255,255,255,0.75)', fontWeight: 600 }}>Livreur</Typography>
          <Box sx={{ flexGrow: 1 }} />
          <Avatar sx={{ bgcolor: COLORS.primaryGreen, mr: { xs: 0.5, sm: 1 }, width: 32, height: 32, fontSize: '0.85rem' }}>
            {user?.full_name.charAt(0)}
          </Avatar>
          <Button
            onClick={logout}
            startIcon={<LogOut size={16} />}
            sx={{ color: 'rgba(255,255,255,0.85)', minWidth: 'auto', px: { xs: 1, sm: 1.5 } }}
          >
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Déconnexion</Box>
          </Button>
        </Toolbar>
      </AppBar>
      <Box sx={{ p: { xs: 1.5, sm: 2 } }}>
        <Outlet />
      </Box>
    </Box>
  )
}

export default DeliveryLayout

