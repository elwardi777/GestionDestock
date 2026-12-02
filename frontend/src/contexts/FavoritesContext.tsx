import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from './AuthContext'
import { favoritesApi } from '../services/api'
import { Product } from '../types'
import { useAppSnackbar as useSnackbar } from '../components/notifications/ToastProvider'

interface FavoritesResponse {
  favorites: Product[]
  favorite_ids: string[]
}

interface FavoritesContextValue {
  favorites: Product[]
  favoriteIds: Set<string>
  isLoading: boolean
  isFavorite: (productId: string) => boolean
  isPending: (productId: string) => boolean
  toggleFavorite: (product: Product) => Promise<boolean>
  removeFavorite: (productId: string) => Promise<void>
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null)

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const { enqueueSnackbar } = useSnackbar()
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set())

  const queryKey = useMemo(() => ['favorites', user?.id || 'guest'], [user?.id])

  const { data, isLoading } = useQuery<FavoritesResponse>({
    queryKey,
    queryFn: () => favoritesApi.list().then((r) => r.data),
    enabled: Boolean(user),
    staleTime: 30_000,
  })

  const favorites = useMemo(() => (user ? data?.favorites || [] : []), [user, data])
  const favoriteIds = useMemo(
    () => new Set<string>(user ? data?.favorite_ids || favorites.map((p) => p.id) : []),
    [user, data, favorites]
  )

  const isFavorite = useCallback((productId: string) => favoriteIds.has(productId), [favoriteIds])
  const isPending = useCallback((productId: string) => pendingIds.has(productId), [pendingIds])

  const setProductPending = (productId: string, pending: boolean) => {
    setPendingIds((prev) => {
      const next = new Set(prev)
      if (pending) next.add(productId)
      else next.delete(productId)
      return next
    })
  }

  const toggleFavorite = useCallback(
    async (product: Product): Promise<boolean> => {
      if (!user) {
        enqueueSnackbar('Connectez-vous pour ajouter des favoris', { variant: 'info' })
        return false
      }
      if (pendingIds.has(product.id)) return favoriteIds.has(product.id)

      setProductPending(product.id, true)
      try {
        const res = await favoritesApi.toggle(product.id)
        const nowFav = Boolean(res.data?.is_favorite)

        queryClient.setQueryData<FavoritesResponse>(queryKey, (old) => {
          const prevList = old?.favorites || []
          const nextList = nowFav
            ? [product, ...prevList.filter((p) => p.id !== product.id)]
            : prevList.filter((p) => p.id !== product.id)
          return {
            favorites: nextList,
            favorite_ids: nextList.map((p) => p.id),
          }
        })

        enqueueSnackbar(
          nowFav ? `${product.name_fr} ajouté aux favoris` : `${product.name_fr} retiré des favoris`,
          { variant: nowFav ? 'success' : 'info' }
        )
        return nowFav
      } catch {
        enqueueSnackbar('Impossible de mettre à jour les favoris', { variant: 'error' })
        return favoriteIds.has(product.id)
      } finally {
        setProductPending(product.id, false)
      }
    },
    [user, pendingIds, favoriteIds, queryClient, queryKey, enqueueSnackbar]
  )

  const removeFavorite = useCallback(
    async (productId: string): Promise<void> => {
      if (!user || pendingIds.has(productId)) return

      setProductPending(productId, true)
      try {
        await favoritesApi.remove(productId)
        queryClient.setQueryData<FavoritesResponse>(queryKey, (old) => {
          const nextList = (old?.favorites || []).filter((p) => p.id !== productId)
          return {
            favorites: nextList,
            favorite_ids: nextList.map((p) => p.id),
          }
        })
        enqueueSnackbar('Produit retiré de vos favoris', { variant: 'info' })
      } catch {
        enqueueSnackbar('Impossible de retirer ce favori', { variant: 'error' })
      } finally {
        setProductPending(productId, false)
      }
    },
    [user, pendingIds, queryClient, queryKey, enqueueSnackbar]
  )

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        favoriteIds,
        isLoading: Boolean(user) && isLoading,
        isFavorite,
        isPending,
        toggleFavorite,
        removeFavorite,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  )
}

export const useFavorites = () => {
  const ctx = useContext(FavoritesContext)
  if (!ctx) throw new Error('useFavorites must be used inside FavoritesProvider')
  return ctx
}

