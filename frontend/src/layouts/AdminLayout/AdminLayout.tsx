import React, { useState, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Box } from '@mui/material'
import AdminSidebar from './AdminSidebar'
import AdminHeader from './AdminHeader'

const SIDEBAR_WIDTH = 260
const SIDEBAR_WIDTH_COLLAPSED = 80

const AdminLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const { pathname } = useLocation()

  // Scroll to top cleanly when navigating between admin modules
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname])

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh', width: '100%', bgcolor: '#F5F7F5' }}>
      <Box
        component="nav"
        sx={{
          width: { md: collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH },
          flexShrink: { md: 0 },
          minHeight: { md: '100dvh' },
          bgcolor: { md: '#164B32' },
          transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
        aria-label="admin navigation"
      >
        <AdminSidebar
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          width={collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
        />
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          overflowX: 'clip',
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100dvh',
        }}
      >
        <AdminHeader onMenuClick={() => setMobileOpen((prev) => !prev)} />
        <Box sx={{ p: { xs: 1.5, sm: 2.5, md: 3 }, flexGrow: 1, minWidth: 0 }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}

export default AdminLayout
