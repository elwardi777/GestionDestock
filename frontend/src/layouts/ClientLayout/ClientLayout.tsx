import React from 'react'
import { Outlet } from 'react-router-dom'
import { Box } from '@mui/material'
import ClientHeader from './ClientHeader'
import ClientFooter from './ClientFooter'
import CartDrawer from '../../components/cart/CartDrawer'
import MobileFloatingCart from '../../components/cart/MobileFloatingCart'
import MobileCommandButton from '../../components/common/MobileCommandButton'
import { PageTransition } from '../../components/common/Motion'

const ClientLayout: React.FC = () => (
  <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', bgcolor: '#FFFFFF' }}>
    <ClientHeader />
    <Box component="main" sx={{ flexGrow: 1, mr: { xs: '60px', md: 0 } }}>
      <PageTransition>
        <Outlet />
      </PageTransition>
    </Box>
    <ClientFooter />
    <CartDrawer />
    <MobileFloatingCart />
    <MobileCommandButton />
  </Box>
)

export default ClientLayout
