export interface User {
  id: string
  full_name: string
  email: string
  phone: string
  role: 'client' | 'administrator' | 'admin' | 'gestionnaire' | 'livreur' | 'commercial' | 'acheteur'
  permissions: Record<string, Record<string, boolean>>
  quartier?: string
  quartiers?: string[]
  cities?: string[]
  city_quartiers?: Record<string, string[]>
  visibility_mode?: 'own_only' | 'all_filtered'
  is_active: boolean
  is_online?: boolean
  last_seen?: string
  active_sessions_count?: number
  created_at: string
  last_login?: string
}

export interface ProductImage {
  url: string
  isPrimary: boolean
  order: number
}

export interface Product {
  id: string
  slug?: string
  name_fr: string
  name_ar?: string
  description?: string
  description_ar?: string
  category_id: string
  category_name?: string
  category_slug?: string
  purchase_price: number
  selling_price: number
  unit: 'kg' | 'piece' | 'botte' | 'pack' | 'panier' | 'caisse'
  /** Optional kg contained in one caisse. Stock quantity remains canonical kg. */
  kg_per_unit?: number | null
  quantity_kg?: number
  quantity_caisse?: number | null
  quantity: number
  stock_threshold: number
  stock_status: 'en_stock' | 'faible' | 'rupture'
  is_active: boolean
  is_visible: boolean
  image_url?: string
  images?: ProductImage[]
  created_at: string
}

export interface Category {
  id: string
  name: string
  name_ar?: string
  slug: string
  description?: string
  image_url?: string
  icon?: string
  order: number
  is_active: boolean
  product_count?: number
  created_at?: string
}

export interface OrderItem {
  product_id: string
  product_name: string
  unit: string
  quantity: number
  unit_price: number
  line_total: number
  image_url?: string
}

export interface Order {
  id: string
  order_number: string
  customer_id: string
  customer_name: string
  customer_phone: string
  items: OrderItem[]
  subtotal: number
  delivery_fee: number
  total: number
  delivery_address: string
  delivery_city: string
  delivery_time_slot: string
  payment_method: string
  notes?: string
  status: OrderStatus
  livreur_id?: string
  livreur_name?: string
  status_history: StatusHistoryEntry[]
  created_at: string
}

export type OrderStatus =
  | 'en_attente'
  | 'confirmee'
  | 'en_preparation'
  | 'prete_livraison'
  | 'en_livraison'
  | 'livree'
  | 'annulee'
  | 'non_livree'

export interface StatusHistoryEntry {
  status: string
  timestamp: string
  note: string
}

export interface CartItem {
  product: Product
  quantity: number
}

export interface DashboardStats {
  monthly_revenue: number
  total_orders: number
  active_clients: number
  active_products: number
  low_stock: number
  out_of_stock: number
  pending_orders: number
}

export interface Permission {
  view: boolean
  create: boolean
  update: boolean
  delete: boolean
}

export interface Promotion {
  id: string
  title: string
  description?: string
  type: 'percentage' | 'fixed'
  value: number
  product_ids?: string[]
  start_date?: string
  end_date?: string
  is_active: boolean
}

export type ClientNeedStatus = 'EN_ATTENTE_ACHAT' | 'ACHETE' | 'LIVRE' | 'ANNULE'

export interface ClientNeed {
  id: string
  product_id?: string | null
  produit: string
  quantite_kg: number
  unit?: string
  unit_requested?: string
  kg_per_unit_snapshot?: number | null
  image_url?: string | null
  selling_price?: number | null
  status: ClientNeedStatus | string
  created_at?: string
  updated_at?: string
}

export interface CommercialClient {
  id: string
  name: string
  activity_type: string
  phone: string
  address: string
  city?: string
  quartier?: string
  commercial_id?: string
  commercial_name?: string
  needs: ClientNeed[]
  created_at: string
  updated_at?: string
}

export type ChargeType =
  | 'transport'
  | 'carburant'
  | 'chargement'
  | 'emballage'
  | 'main_oeuvre'
  | 'autres'

export type PurchaseStatus =
  | 'en_cours'
  | 'partiellement_recue'
  | 'recue'
  | 'annulee'

export interface PurchaseCharge {
  id?: string
  type: ChargeType | string
  amount: number
  description: string
  allocable?: boolean
}

export interface PurchaseReception {
  id: string
  idempotency_key?: string | null
  quantity_received: number
  notes?: string
  received_by: string
  received_by_name: string
  received_at: string
  stock_before?: number
  stock_after?: number
  stock_movement_id?: string
}

export interface Purchase {
  id: string
  purchase_number: string
  product_id: string
  product_name: string
  unit: string
  image_url?: string | null
  quantity_ordered: number
  quantity_received: number
  quantity_remaining: number
  unit_price: number
  subtotal: number
  charges: PurchaseCharge[]
  total_charges: number
  allocable_charges?: number
  total_cost: number
  effective_unit_cost: number
  supplier_id: string
  supplier_name: string
  purchase_date: string
  invoice_number?: string
  invoice_url?: string | null
  notes?: string
  linked_need_ids?: string[]
  status: PurchaseStatus | string
  receptions: PurchaseReception[]
  created_by: string
  created_by_name: string
  created_at: string
  updated_at?: string
}

export interface Supplier {
  id: string
  name: string
  phone: string
  address: string
  contact_info: string
  notes: string
  is_active: boolean
  purchase_count?: number
  open_purchase_count?: number
  total_spent?: number
  created_at: string
  updated_at?: string
}

export interface ProcurementNeedClient {
  client_id: string
  client_name: string
  activity_type?: string
  quartier?: string
  city?: string
  phone?: string
  commercial_name?: string
  need_id?: string
  quantity: number
  unit: string
  status: string
  created_at?: string
}

export interface ProcurementNeedItem {
  key: string
  product_id: string | null
  product_name: string
  unit: string
  image_url?: string | null
  last_purchase_price?: number
  total_requested: number
  physical_stock: number
  reserved_stock: number
  available_stock: number
  to_purchase: number
  ordered_pending: number
  clients_count: number
  needs_count: number
  need_ids: string[]
  clients: ProcurementNeedClient[]
}

export interface AchatsSummary {
  besoins_a_acheter: number
  produits_en_rupture: number
  commandes_en_cours: number
  total_qty_to_purchase?: number
}
