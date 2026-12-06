import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { CartItem, Product } from '../types'
import { useAuth } from './AuthContext'

interface CartContextType {
  items: CartItem[]
  totalItems: number
  totalPrice: number
  drawerOpen: boolean
  openDrawer: () => void
  closeDrawer: () => void
  addItem: (product: Product, quantity: number) => void
  removeItem: (productId: string) => void
  updateQuantity: (productId: string, quantity: number) => void
  clearCart: () => void
}

const CART_STORAGE_KEY = 'dfl_fresh_cart'
const CartContext = createContext<CartContextType | null>(null)

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth()
  const storageKey = `${CART_STORAGE_KEY}_${user?.id || 'guest'}`

  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Reload cart when authenticated user changes
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      setItems(saved ? JSON.parse(saved) : [])
    } catch {
      setItems([])
    }
  }, [storageKey])

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items))
    } catch {
      // Ignore storage quota errors
    }
  }, [items, storageKey])

  const openDrawer = useCallback(() => setDrawerOpen(true), [])
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  const addItem = useCallback((product: Product, quantity: number) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id)
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: i.quantity + quantity }
            : i
        )
      }
      return [...prev, { product, quantity }]
    })
  }, [])

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((i) => i.product.id !== productId))
  }, [])

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    const item = items.find((i) => i.product.id === productId)
    const step = item?.product.unit === 'kg' ? 0.5 : 1
    if (quantity <= 0 || quantity < step) {
      setItems((prev) => prev.filter((i) => i.product.id !== productId))
      return
    }
    setItems((prev) =>
      prev.map((i) => (i.product.id === productId ? { ...i, quantity } : i))
    )
  }, [items])

  const clearCart = useCallback(() => setItems([]), [])

  const totalItems = items.reduce((sum, i) => sum + Number(i.quantity || 0), 0)
  const rawTotal = items.reduce((sum, i) => sum + Number(i.quantity || 0) * Number(i.product.selling_price || 0), 0)
  const totalPrice = Math.round(rawTotal * 100) / 100

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        totalPrice,
        drawerOpen,
        openDrawer,
        closeDrawer,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
