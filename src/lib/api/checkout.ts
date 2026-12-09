import { useQuery } from '@tanstack/react-query'
import type { LocalCartLine } from '@/stores/cartStore'
import { api, get, post } from './client'
import type { Money } from './types'

// ---------- Types (miroir de /api/v1/checkout, /orders, /webhooks) ----------

export type PaymentMethod = 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'CARD' | 'CASH_ON_DELIVERY'
export type OrderStatus =
  | 'EN_ATTENTE_PAIEMENT' | 'PAYEE' | 'CONFIRMEE' | 'EN_PRODUCTION' | 'PRETE' | 'EXPEDIEE' | 'LIVREE' | 'ANNULEE' | 'REMBOURSEE'

export interface LineRequest {
  variantId?: number
  customizationId?: string
  ticketTierId?: number
  quantity: number
}

export interface QuoteLine {
  index: number
  kind: 'PRODUCT' | 'CUSTOMIZATION' | 'TICKET'
  name: string
  detail?: string
  imageUrl?: string
  unitPrice: Money
  quantity: number
  total: Money
  available: boolean
  issue?: string
  maxQuantity?: number
}

export interface ShippingOption {
  id: number
  code: string
  name: string
  zoneName: string
  fee: Money
  freeAbove?: Money
  free: boolean
  minDays: number
  maxDays: number
  cashOnDelivery: boolean
}

export interface Quote {
  currency: Money['currency']
  lines: QuoteLine[]
  subtotal: Money
  shippingOptions: ShippingOption[]
  shippingMethodId?: number
  shippingFee: Money
  promo?: { code: string; valid: boolean; rejection?: string; discount: Money }
  discount: Money
  total: Money
  paymentMethods: PaymentMethod[]
  orderable: boolean
}

export interface Address {
  fullName: string
  line1: string
  line2?: string
  city: string
  region?: string
  country: string
  postalCode?: string
}

export interface CreateOrder {
  lines: LineRequest[]
  email: string
  phone: string
  address: Address
  shippingMethodId: number
  promoCode?: string
  locale: string
  notes?: string
}

export interface CreatedOrder {
  number: string
  accessToken: string
  status: OrderStatus
  total: Money
  reservationExpiresAt?: string
  paymentMethods: PaymentMethod[]
}

export interface StartedPayment {
  paymentId: number
  method: PaymentMethod
  status: string
  paymentUrl?: string
  orderStatus: OrderStatus
  /** fake | fedapay | cod… */
  provider?: string
  /** Identifiant de la transaction chez le prestataire (FedaPay : id numérique, ouvert dans le widget). */
  providerReference?: string
}

export interface PaymentState {
  orderNumber: string
  orderStatus: OrderStatus
  reservationExpiresAt?: string
  paymentStatus?: 'INITIE' | 'EN_ATTENTE' | 'CONFIRME' | 'ECHOUE' | 'ANNULE' | 'EXPIRE' | 'REMBOURSE'
  paymentMethod?: PaymentMethod
  failureReason?: string
}

export interface OrderItem {
  kind: QuoteLine['kind']
  name: string
  sizeLabel?: string
  colorName?: string
  quantity: number
  unitPrice: Money
  total: Money
  imageUrl?: string
}

export interface OrderDetail {
  number: string
  kind: 'MERCHANDISE' | 'TICKETS'
  status: OrderStatus
  createdAt: string
  email: string
  phone: string
  shippingAddress: Record<string, string>
  shippingMethod?: string
  items: OrderItem[]
  subtotal: Money
  shippingFee: Money
  discount: Money
  total: Money
  paidAt?: string
  reservationExpiresAt?: string
  paymentMethods: PaymentMethod[]
  whatsappUrl?: string
}

export interface OrderSummary {
  number: string
  kind: 'MERCHANDISE' | 'TICKETS'
  status: OrderStatus
  createdAt: string
  total: Money
  itemCount: number
  firstItemImageUrl?: string
}

/** Statuts où la commande est ferme (payée ou confirmée à la livraison, puis production, expédition…). */
export const PLACED: OrderStatus[] = ['PAYEE', 'CONFIRMEE', 'EN_PRODUCTION', 'PRETE', 'EXPEDIEE', 'LIVREE']

// ---------- Jetons commande (invité) ----------

const TOKENS_KEY = 'nc.orders'

/** Le jeton d'accès d'une commande invité n'est renvoyé qu'une fois : on le garde sur cet appareil. */
export const orderTokens = {
  get(number: string): string | undefined {
    try {
      return (JSON.parse(localStorage.getItem(TOKENS_KEY) ?? '{}') as Record<string, string>)[number]
    } catch {
      return undefined
    }
  },
  set(number: string, token: string) {
    const all = (() => {
      try {
        return JSON.parse(localStorage.getItem(TOKENS_KEY) ?? '{}') as Record<string, string>
      } catch {
        return {}
      }
    })()
    all[number] = token
    localStorage.setItem(TOKENS_KEY, JSON.stringify(all))
  },
}

const withToken = (number: string) => {
  const token = orderTokens.get(number)
  return token ? { headers: { 'X-Order-Token': token } } : {}
}

/** Lignes du panier local → requête serveur (les prix ne sont jamais envoyés : le serveur les recalcule). */
export function toLineRequests(lines: LocalCartLine[]): LineRequest[] {
  return lines.map((l) =>
    l.ticketTierId
      ? { ticketTierId: l.ticketTierId, variantId: l.variantId, quantity: l.quantity }
      : l.customizationId
        ? { customizationId: l.customizationId, quantity: l.quantity }
        : { variantId: l.variantId, quantity: l.quantity },
  )
}

/** Billet nominatif (QR code signé, généré par le serveur). */
export interface Ticket {
  code: string
  qrPayload: string
  qrImage?: string
  status: 'VALID' | 'USED' | 'CANCELLED'
  eventSlug: string
  eventTitle: string
  venueName: string
  city: string
  startsAt: string
  endsAt?: string
  coverImageUrl?: string
  tierName: string
  holderName: string
  includedItem?: string
  orderId: number
  checkedInAt?: string
}

export interface CreateTicketOrder {
  lines: LineRequest[]
  fullName: string
  email: string
  phone: string
  country: string
  promoCode?: string
  locale: string
}

export const checkoutApi = {
  quote: (body: { lines: LineRequest[]; country: string; city?: string; shippingMethodId?: number; promoCode?: string }) =>
    post<Quote>('/checkout/quote', body),
  createOrder: (body: CreateOrder) => post<CreatedOrder>('/orders', body),
  pay: (number: string, method: PaymentMethod) =>
    post<StartedPayment>(`/orders/${number}/payments`, { method }, withToken(number)),
  status: (number: string) => get<PaymentState>(`/orders/${number}/status`, withToken(number)),
  confirmation: (number: string) => get<OrderDetail>(`/orders/${number}/confirmation`, withToken(number)),
  quoteTickets: (body: { lines: LineRequest[]; country: string; promoCode?: string }) => post<Quote>('/checkout/tickets/quote', body),
  createTicketOrder: (body: CreateTicketOrder) => post<CreatedOrder>('/orders/tickets', body),
  tickets: (number: string) => get<Ticket[]>(`/orders/${number}/tickets`, withToken(number)),
}

export function useMyTickets(enabled: boolean) {
  return useQuery({ queryKey: ['me', 'tickets'], queryFn: () => get<Ticket[]>('/me/tickets'), enabled })
}

export function useMyOrders(enabled: boolean) {
  return useQuery({ queryKey: ['me', 'orders'], queryFn: () => get<OrderSummary[]>('/me/orders'), enabled })
}

// ---------- Prestataire simulé (dev) ----------

export interface FakeTransaction {
  reference: string
  orderNumber: string
  amount: Money
  method: PaymentMethod
  returnUrl: string
  outcome: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED'
}

export const fakeGatewayApi = {
  get: (reference: string) => get<FakeTransaction>(`/dev/fake-payments/${reference}`),
  decide: (reference: string, decision: 'approve' | 'decline') =>
    api.post<FakeTransaction>(`/dev/fake-payments/${reference}/${decision}`).then((r) => r.data),
}
