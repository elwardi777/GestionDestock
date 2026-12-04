# Clerk Parallel Authentication & Migration Guide

This document describes the parallel `@clerk/react` setup in `frontend/` and the requirements for a future full migration.

## Current Setup (Parallel Testing Mode)

- **Framework:** Vite + React 18 + React Router DOM v6
- **Package:** `@clerk/react` (installed in `frontend/` only)
- **Existing Auth:** `AuthContext`, `authStorage`, `authApi`, `/login`, `/register`, and `ProtectedRoute` remain completely unchanged and active by default.
- **Feature Flag:** Controlled by `VITE_ENABLE_CLERK_AUTH` and `VITE_CLERK_PUBLISHABLE_KEY` in `frontend/.env.local` (see `frontend/.env.example`).
  - When `VITE_ENABLE_CLERK_AUTH=false` (default), `ClerkProvider` is not mounted.
  - When `VITE_ENABLE_CLERK_AUTH=true` and `VITE_CLERK_PUBLISHABLE_KEY` is set, `ClerkProvider` wraps `<App />` in `frontend/src/main.tsx`.
- **Isolated Test Routes:**
  - `/clerk-test`: Renders `ClerkTestPage` with `<SignInButton />`, `<SignUpButton />`, `<UserButton />`, `<SignOutButton />`, and session details.
  - `/clerk-test/protected`: Renders `ClerkProtectedTestPage`, guarded independently by Clerk's `useAuth()` (`isSignedIn`).

## Testing Clerk Independently

1. Add your Clerk publishable key and enable the flag in `frontend/.env.local`:
   ```env
   VITE_ENABLE_CLERK_AUTH=true
   VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
   ```
2. Start the frontend dev server:
   ```bash
   cd frontend
   npm run dev
   ```
3. Visit `http://localhost:5173/clerk-test` to test sign-up, sign-in, session persistence across reloads, `/clerk-test/protected`, and sign-out.

## Future Migration Requirements

When ready to migrate from the existing auth system to Clerk:

1. **User Import:** Import existing backend users into Clerk via the Backend API (or `clerk-migrate`), preserving stable `externalId` values and compatible password hashes.
2. **Backend JWT Verification:** Update backend API middleware and WebSocket authentication to verify Clerk session tokens (JWKS / `@clerk/backend`).
3. **Permissions & Roles:** Map existing `hasPermission(module, action)` and `user.role` checks to Clerk user/organization metadata or roles.
4. **Cutover:** Replace `AuthContext` / `authStorage` / `ProtectedRoute` with Clerk hooks, then remove legacy auth routes and tokens.

