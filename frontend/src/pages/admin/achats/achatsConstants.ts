import { API_URL } from '../../../services/api'

export const CHARGE_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: 'transport', label: 'Transport' },
  { value: 'carburant', label: 'Carburant' },
  { value: 'chargement', label: 'Chargement' },
  { value: 'emballage', label: 'Emballage' },
  { value: 'main_oeuvre', label: "Main-d'œuvre" },
  { value: 'autres', label: 'Autres' },
]

export const getChargeTypeLabel = (type: string): string =>
  CHARGE_TYPE_OPTIONS.find((c) => c.value === type)?.label || type

export const getAssetUrl = (path?: string | null): string | undefined => {
  if (!path) return undefined
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  return `${API_URL}${path.startsWith('/') ? '' : '/'}${path}`
}

export const formatQty = (value?: number | null): string => {
  const num = Number(value || 0)
  return Number.isInteger(num) ? num.toLocaleString('fr-FR') : num.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
}

export const formatDateFr = (raw?: string | null): string => {
  if (!raw) return '—'
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return raw
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export const formatDateTimeFr = (raw?: string | null): string => {
  if (!raw) return '—'
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return raw
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
