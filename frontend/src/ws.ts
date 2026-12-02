import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { authStorage } from './utils/authStorage'

const BASE_WS_URL = import.meta.env.VITE_WS_URL || 'ws://127.0.0.1:8000/ws'
const RECONNECT_MS = 3000
const DEBOUNCE_MS = 300

type Listener = () => void

const topicListeners = new Map<string, Set<Listener>>()
const reconnectListeners = new Set<Listener>()
const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>()
let ws: WebSocket | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let pingTimer: ReturnType<typeof setInterval> | null = null
let hasConnectedOnce = false
let needsResyncOnOpen = false

function buildWsUrl(): string {
  const token = authStorage.getAccessToken()
  if (!token) return BASE_WS_URL
  const sep = BASE_WS_URL.includes('?') ? '&' : '?'
  return `${BASE_WS_URL}${sep}token=${encodeURIComponent(token)}`
}

function stopPing() {
  if (pingTimer) {
    clearInterval(pingTimer)
    pingTimer = null
  }
}

function connect() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return

  try {
    ws = new WebSocket(buildWsUrl())
  } catch {
    scheduleReconnect()
    return
  }

  ws.onopen = () => {
    stopPing()
    pingTimer = setInterval(() => {
      if (ws?.readyState === WebSocket.OPEN) {
        try {
          ws.send('ping')
        } catch {
          // ignore send error
        }
      }
    }, 25000)

    if (hasConnectedOnce && needsResyncOnOpen) {
      needsResyncOnOpen = false
      reconnectListeners.forEach((cb) => cb())
    }
    hasConnectedOnce = true
  }

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data)
      const topic: string | undefined = data?.topic
      if (!topic || topic === 'pong') return

      const listeners = topicListeners.get(topic)
      if (!listeners || listeners.size === 0) return

      // Debounce per topic
      const existing = debounceTimers.get(topic)
      if (existing) clearTimeout(existing)

      debounceTimers.set(
        topic,
        setTimeout(() => {
          debounceTimers.delete(topic)
          listeners.forEach((cb) => cb())
        }, DEBOUNCE_MS),
      )
    } catch {
      // ignore malformed messages
    }
  }

  ws.onclose = () => {
    stopPing()
    if (hasConnectedOnce) {
      needsResyncOnOpen = true
    }
    scheduleReconnect()
  }
  ws.onerror = () => ws?.close()
}

function scheduleReconnect() {
  if (reconnectTimer) return
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    connect()
  }, RECONNECT_MS)
}

/**
 * Cleanly reconnect WebSocket when authentication state (login/logout/refresh) changes.
 */
export function reconnectWebSocket(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
  stopPing()
  if (ws) {
    ws.onclose = null
    ws.onerror = null
    ws.close()
    ws = null
  }
  needsResyncOnOpen = false
  connect()
}

export function subscribeTopic(topic: string, callback: Listener): () => void {
  if (!topicListeners.has(topic)) topicListeners.set(topic, new Set())
  topicListeners.get(topic)!.add(callback)

  // Ensure connection is alive
  connect()

  return () => {
    const listeners = topicListeners.get(topic)
    if (listeners) {
      listeners.delete(callback)
      if (listeners.size === 0) {
        topicListeners.delete(topic)
        const timer = debounceTimers.get(topic)
        if (timer) {
          clearTimeout(timer)
          debounceTimers.delete(topic)
        }
      }
    }
  }
}

/**
 * Reusable hook that subscribes to one or multiple topics (with 300ms debounce)
 * and automatically unsubscribes on unmount.
 */
export function useLiveSync(topics: string | string[], refetch?: () => void): void {
  const refetchRef = useRef(refetch)
  refetchRef.current = refetch

  const topicList = Array.isArray(topics) ? topics : [topics]
  const topicKey = topicList.slice().sort().join(',')

  useEffect(() => {
    if (!topicList.length) return

    const unsubscribers = topicList.map((topic) =>
      subscribeTopic(topic, () => {
        refetchRef.current?.()
      })
    )

    return () => {
      unsubscribers.forEach((unsub) => unsub())
    }
  }, [topicKey])
}

/**
 * Map topics to React Query cache query keys for global cache invalidation
 */
export const TOPIC_QUERY_KEYS: Record<string, string[][]> = {
  orders: [
    ['orders'],
    ['admin-orders'],
    ['my-orders'],
    ['my-order-stats'],
    ['dashboard-stats'],
    ['finance-summary'],
    ['finance-chart'],
    ['top-products'],
    ['stock-overview'],
    ['deliveries'],
  ],
  products: [
    ['products'],
    ['admin-products'],
    ['clients-products-catalog'],
    ['categories'],
    ['categories-all'],
    ['admin-categories'],
    ['all-categories'],
    ['public-categories'],
    ['public-products-all-home'],
    ['promotions'],
    ['active-promotions'],
    ['stock-products'],
    ['dashboard-stats'],
    ['top-products'],
  ],
  stock: [
    ['stock-overview'],
    ['stock-products'],
    ['stock-movements'],
    ['products'],
    ['admin-products'],
    ['clients-products-catalog'],
    ['dashboard-stats'],
  ],
  users: [
    ['users'],
    ['livreurs'],
  ],
  presence: [
    ['users'],
  ],
  livraisons: [
    ['deliveries'],
    ['my-deliveries'],
    ['livreurs'],
    ['admin-orders'],
    ['orders'],
  ],
  clients: [
    ['clients'],
    ['achats-needs'],
    ['achats-summary'],
  ],
  achats: [
    ['achats-needs'],
    ['achats-summary'],
    ['achats-list'],
    ['achats-detail'],
  ],
  fournisseurs: [
    ['fournisseurs'],
    ['achats-list'],
  ],
  promotions: [
    ['promotions'],
    ['active-promotions'],
  ],
  notifications: [
    ['notifications'],
  ],
  settings: [
    ['app-settings'],
    ['settings'],
  ],
  audit: [
    ['audit-logs'],
  ],
  dashboard: [
    ['dashboard-stats'],
    ['finance-summary'],
    ['finance-chart'],
    ['top-products'],
  ],
  settings: [
    ['settings'],
  ],
}

/**
 * Global component placed at root inside QueryClientProvider to automatically
 * invalidate matching React Query queries whenever a WebSocket topic event is received,
 * and resync all active queries after offline reconnection.
 */
export function GlobalLiveSync(): null {
  const queryClient = useQueryClient()

  useEffect(() => {
    const allTopics = Object.keys(TOPIC_QUERY_KEYS)
    const unsubscribers = allTopics.map((topic) =>
      subscribeTopic(topic, () => {
        const queryKeyList = TOPIC_QUERY_KEYS[topic] || []
        queryKeyList.forEach((queryKey) => {
          queryClient.invalidateQueries({ queryKey })
        })
      })
    )

    const onReconnect = () => {
      queryClient.invalidateQueries()
    }
    reconnectListeners.add(onReconnect)

    const onOnline = () => {
      reconnectWebSocket()
      queryClient.invalidateQueries()
    }
    window.addEventListener('online', onOnline)

    return () => {
      unsubscribers.forEach((unsub) => unsub())
      reconnectListeners.delete(onReconnect)
      window.removeEventListener('online', onOnline)
    }
  }, [queryClient])

  return null
}
