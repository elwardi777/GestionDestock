export const isClerkAuthEnabled =
  import.meta.env.VITE_ENABLE_CLERK_AUTH === 'true'

export const clerkPublishableKey =
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || ''

export const isClerkConfigured =
  isClerkAuthEnabled && clerkPublishableKey.length > 0

