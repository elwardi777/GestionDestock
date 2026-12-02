import React, { createContext, useCallback, useContext, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { settingsApi } from '../services/api'
import { useLiveSync } from '../ws'

export interface AppSettings {
  company_name: string
  email: string
  phone: string
  address: string
  delivery_fee: number
  min_order_amount: number
  free_delivery_threshold: number
}

const DEFAULT_SETTINGS: AppSettings = {
  company_name: 'DFL Fresh',
  email: 'contact@dflfresh.ma',
  phone: '+212 522 00 00 00',
  address: 'Casablanca, Maroc',
  delivery_fee: 15,
  min_order_amount: 50,
  free_delivery_threshold: 200,
}

export interface DeliveryCalculation {
  subtotal: number
  deliveryFee: number
  freeDeliveryThreshold: number
  minOrderAmount: number
  meetsMinOrder: boolean
  remainingForFreeDelivery: number
  grandTotal: number
}

interface SettingsContextValue {
  settings: AppSettings
  isLoading: boolean
  refetchSettings: () => Promise<unknown>
  computeDelivery: (subtotal: number) => DeliveryCalculation
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['app-settings'],
    queryFn: () => settingsApi.get().then((r) => r.data),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })

  useLiveSync(['settings'], () => {
    refetch()
  })

  const settings = useMemo<AppSettings>(() => {
    if (!data) return DEFAULT_SETTINGS
    return {
      company_name: data.company_name ?? DEFAULT_SETTINGS.company_name,
      email: data.email ?? DEFAULT_SETTINGS.email,
      phone: data.phone ?? DEFAULT_SETTINGS.phone,
      address: data.address ?? DEFAULT_SETTINGS.address,
      delivery_fee: Number(data.delivery_fee ?? DEFAULT_SETTINGS.delivery_fee),
      min_order_amount: Number(data.min_order_amount ?? DEFAULT_SETTINGS.min_order_amount),
      free_delivery_threshold: Number(
        data.free_delivery_threshold ?? DEFAULT_SETTINGS.free_delivery_threshold
      ),
    }
  }, [data])

  const computeDelivery = useCallback(
    (subtotal: number): DeliveryCalculation => {
      const cleanSub = Math.round(Number(subtotal || 0) * 100) / 100
      const threshold = settings.free_delivery_threshold
      const minOrder = settings.min_order_amount
      const baseFee = settings.delivery_fee

      const isFree = cleanSub === 0 || (threshold > 0 && cleanSub >= threshold)
      const deliveryFee = isFree ? 0 : Math.round(baseFee * 100) / 100
      const remainingForFreeDelivery =
        threshold > 0 && cleanSub < threshold ? Math.round((threshold - cleanSub) * 100) / 100 : 0
      const meetsMinOrder = minOrder <= 0 || cleanSub >= minOrder
      const grandTotal = Math.round((cleanSub + deliveryFee) * 100) / 100

      return {
        subtotal: cleanSub,
        deliveryFee,
        freeDeliveryThreshold: threshold,
        minOrderAmount: minOrder,
        meetsMinOrder,
        remainingForFreeDelivery,
        grandTotal,
      }
    },
    [settings]
  )

  return (
    <SettingsContext.Provider
      value={{
        settings,
        isLoading,
        refetchSettings: refetch,
        computeDelivery,
      }}
    >
      {children}
    </SettingsContext.Provider>
  )
}

export const useSettings = (): SettingsContextValue => {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider')
  return ctx
}

