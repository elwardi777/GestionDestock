import React from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Box, Button, Card, CardContent, CircularProgress, Stack, Typography } from '@mui/material'
import {
  Show,
  SignInButton,
  SignOutButton,
  SignUpButton,
  UserButton,
  useAuth,
  useUser,
} from '@clerk/react'
import { isClerkAuthEnabled, isClerkConfigured } from '../../config/clerk'

const ClerkDisabledNotice: React.FC = () => (
  <Box sx={{ maxWidth: 640, mx: 'auto', mt: 8, px: 2 }}>
    <Card>
      <CardContent>
        <Typography variant="h5" gutterBottom>
          Clerk Test Mode Disabled
        </Typography>
        <Typography variant="body2" color="text.secondary" paragraph>
          Clerk authentication is currently disabled by the feature flag (
          <code>VITE_ENABLE_CLERK_AUTH</code>) or missing{' '}
          <code>VITE_CLERK_PUBLISHABLE_KEY</code>.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Existing authentication remains active. Set{' '}
          <code>VITE_ENABLE_CLERK_AUTH=true</code> and{' '}
          <code>VITE_CLERK_PUBLISHABLE_KEY</code> in <code>frontend/.env.local</code>{' '}
          to test Clerk alongside the existing auth system.
        </Typography>
      </CardContent>
    </Card>
  </Box>
)

const ClerkTestContent: React.FC = () => {
  const { isLoaded, isSignedIn, userId, sessionId } = useAuth()
  const { user } = useUser()

  if (!isLoaded) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <Box sx={{ maxWidth: 640, mx: 'auto', mt: 8, px: 2 }}>
      <Card>
        <CardContent>
          <Stack spacing={3}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h5">Clerk Parallel Auth Test</Typography>
              <Show when="signed-in">
                <UserButton />
              </Show>
            </Box>

            <Typography variant="body2" color="text.secondary">
              This page tests <code>@clerk/react</code> independently of{' '}
              <code>AuthContext</code>, <code>authStorage</code>, and{' '}
              <code>authApi</code>.
            </Typography>

            <Show when="signed-out">
              <Stack direction="row" spacing={2}>
                <SignInButton mode="modal">
                  <Button variant="contained">Sign In with Clerk</Button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <Button variant="outlined">Sign Up with Clerk</Button>
                </SignUpButton>
              </Stack>
            </Show>

            <Show when="signed-in">
              <Stack spacing={1.5}>
                <Typography variant="subtitle1">Signed In (Clerk Session)</Typography>
                <Typography variant="body2">
                  <strong>User ID:</strong> {userId}
                </Typography>
                <Typography variant="body2">
                  <strong>Session ID:</strong> {sessionId}
                </Typography>
                <Typography variant="body2">
                  <strong>Email:</strong>{' '}
                  {user?.primaryEmailAddress?.emailAddress ?? 'N/A'}
                </Typography>
                <Typography variant="body2">
                  <strong>Status:</strong> {isSignedIn ? 'Authenticated' : 'Signed out'}
                </Typography>

                <Stack direction="row" spacing={2} sx={{ pt: 1 }}>
                  <Button component={Link} to="/clerk-test/protected" variant="contained">
                    Open Protected Route
                  </Button>
                  <SignOutButton>
                    <Button variant="outlined" color="error">
                      Sign Out
                    </Button>
                  </SignOutButton>
                </Stack>
              </Stack>
            </Show>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  )
}

export const ClerkTestPage: React.FC = () => {
  if (!isClerkAuthEnabled || !isClerkConfigured) {
    return <ClerkDisabledNotice />
  }
  return <ClerkTestContent />
}

const ClerkProtectedContent: React.FC = () => {
  const { isLoaded, isSignedIn, userId } = useAuth()

  if (!isLoaded) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
        <CircularProgress />
      </Box>
    )
  }

  if (!isSignedIn) {
    return <Navigate to="/clerk-test" replace />
  }

  return (
    <Box sx={{ maxWidth: 640, mx: 'auto', mt: 8, px: 2 }}>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h5">Clerk Protected Route</Typography>
            <Typography variant="body2" color="text.secondary">
              Access granted via Clerk session (<code>userId: {userId}</code>).
            </Typography>
            <Stack direction="row" spacing={2}>
              <Button component={Link} to="/clerk-test" variant="outlined">
                Back to Clerk Test
              </Button>
              <SignOutButton>
                <Button variant="outlined" color="error">
                  Sign Out
                </Button>
              </SignOutButton>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  )
}

export const ClerkProtectedTestPage: React.FC = () => {
  if (!isClerkAuthEnabled || !isClerkConfigured) {
    return <ClerkDisabledNotice />
  }
  return <ClerkProtectedContent />
}

