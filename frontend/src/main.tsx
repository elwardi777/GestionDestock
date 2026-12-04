import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CssBaseline } from '@mui/material'
import { ClerkProvider } from '@clerk/react'
import App from './App'
import { isClerkConfigured, clerkPublishableKey } from './config/clerk'
import { ThemeModeProvider } from './contexts/ThemeModeContext'
import { AuthProvider } from './contexts/AuthContext'
import { CartProvider } from './contexts/CartContext'
import { FavoritesProvider } from './contexts/FavoritesContext'
import { SettingsProvider } from './contexts/SettingsContext'
import ScrollToTop from './components/common/ScrollToTop'
import { ToastProvider } from './components/notifications/ToastProvider'
import { GlobalLiveSync } from './ws'
import './index.css'
import './storefront.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <GlobalLiveSync />
      <ThemeModeProvider>
        <CssBaseline />
        <ToastProvider>
          <BrowserRouter>
            <ScrollToTop />
            <AuthProvider>
              <SettingsProvider>
                <CartProvider>
                  <FavoritesProvider>
                    {isClerkConfigured ? (
                      <ClerkProvider publishableKey={clerkPublishableKey}>
                        <App />
                      </ClerkProvider>
                    ) : (
                      <App />
                    )}
                  </FavoritesProvider>
                </CartProvider>
              </SettingsProvider>
            </AuthProvider>
          </BrowserRouter>
        </ToastProvider>
      </ThemeModeProvider>
    </QueryClientProvider>
  </React.StrictMode>,
)
