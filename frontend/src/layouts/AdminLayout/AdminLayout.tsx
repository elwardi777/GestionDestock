import React, { useState, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Box, useMediaQuery, useTheme } from '@mui/material'
import AdminSidebar from './AdminSidebar'
import AdminHeader from './AdminHeader'
import { PageTransition } from '../../components/common/Motion'

const SIDEBAR_WIDTH = 264
const SIDEBAR_WIDTH_COLLAPSED = 80

const AdminLayout: React.FC = () => {
  const theme = useTheme()
  const isTablet = useMediaQuery(theme.breakpoints.between('md', 'lg'))
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(isTablet)
  const { pathname } = useLocation()

  useEffect(() => {
    setCollapsed(isTablet)
  }, [isTablet])

  // Scroll to top cleanly and close mobile drawer when navigating between admin modules
  useEffect(() => {
    setMobileOpen(false)
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname])

  const currentSidebarWidth = collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100dvh',
        width: '100%',
        bgcolor: 'background.default',
      }}
    >
      <Box
        component="nav"
        sx={{
          width: { md: currentSidebarWidth },
          flexShrink: { md: 0 },
          minHeight: { md: '100dvh' },
          bgcolor: { md: '#064E35' },
          transition: 'width 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        aria-label="admin navigation"
      >
        <AdminSidebar
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          width={currentSidebarWidth}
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
        <Box
          sx={{
            p: { xs: 1.75, sm: 2.5, md: 3.5 },
            flexGrow: 1,
            minWidth: 0,
            maxWidth: 1600,
            width: '100%',
            mx: 'auto',
          }}
        >
          <PageTransition>
            <Outlet />
          </PageTransition>
        </Box>
      </Box>
    </Box>
  )
}

export default AdminLayout
