import { api } from './client'
import type { I18nText } from './admin'
import type { OrderItem, OrderStatus } from './checkout'
import type { Money, Page } from './types'

const data = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data)

// ---------- Commandes ----------

export interface AdminOrderSummary {
  kind: 'MERCHANDISE' | 'TICKETS'
  id: number
  number: string
  status: OrderStatus
  createdAt: string
  customer?: string
  email: string
  city?: string
  total: Money
  itemCount: number
}

export interface AdminOrderDetail {
  kind: 'MERCHANDISE' | 'TICKETS'
  id: number
  number: string
  status: OrderStatus
  nextStates: OrderStatus[]
  createdAt: string
  updatedAt: string
  userId?: number
  email: string
  phone: string
  locale: string
  shippingAddress: Record<string, string>
  shippingMethod?: string
  items: OrderItem[]
  subtotal: Money
  shippingFee: Money
  discount: Money
  total: Money
  paidAt?: string
  cancelledAt?: string
  reservationExpiresAt?: string
  notes?: string
  shipment?: { carrier?: string; trackingNumber?: string; trackingUrl?: string; status: string; shippedAt?: string; deliveredAt?: string }
}

export interface AdminPayment {
  id: number
  orderId: number
  method: string
  provider: string
  providerReference?: string
  amount: Money
  status: string
  failureReason?: string
  createdAt: string
  paidAt?: string
}

// ---------- Promotions ----------

export interface PromoCode {
  id: number
  code: string
  type: 'PERCENTAGE' | 'FIXED_AMOUNT'
  value: number
  currency?: 'XOF' | 'EUR'
  minOrderAmount?: number
  validFrom?: string
  validUntil?: string
  maxUses?: number
  usedCount: number
  active: boolean
  createdAt: string
}

export type PromoPayload = Omit<PromoCode, 'id' | 'usedCount' | 'createdAt'>

// ---------- Livraison ----------

export interface ShippingMethodAdmin {
  id: number
  zoneId: number
  code: string
  name: I18nText
  fee: Money
  freeAbove?: Money
  minDays: number
  maxDays: number
  cashOnDelivery: boolean
  position: number
  active: boolean
}

export interface ShippingZoneAdmin {
  id: number
  code: string
  name: I18nText
  countryCodes: string[]
  cities: string[]
  position: number
  active: boolean
  methods: ShippingMethodAdmin[]
}

export interface ZonePayload {
  code: string
  name: I18nText
  countryCodes: string[]
  cities: string[]
  position: number
  active: boolean
}

export interface MethodPayload {
  zoneId: number
  code: string
  name: I18nText
  fee: number
  freeAbove?: number
  currency: 'XOF' | 'EUR'
  minDays: number
  maxDays: number
  cashOnDelivery: boolean
  position: number
  active: boolean
}

export const salesAdminApi = {
  orders: {
    search: (params: { status?: OrderStatus; q?: string; page?: number }) =>
      data(api.get<Page<AdminOrderSummary>>('/admin/orders', { params: { ...params, size: 25 } })),
    get: (id: number) => data(api.get<AdminOrderDetail>(`/admin/orders/${id}`)),
    payments: (id: number) => data(api.get<AdminPayment[]>(`/admin/orders/${id}/payments`)),
    changeStatus: (id: number, status: OrderStatus, note?: string) =>
      data(api.patch<AdminOrderDetail>(`/admin/orders/${id}/status`, { status, note })),
    paymentReceived: (id: number) => data(api.post<AdminPayment>(`/admin/orders/${id}/payment-received`)),
    shipment: (id: number, body: { carrier?: string; trackingNumber?: string; trackingUrl?: string }) =>
      data(api.put<AdminOrderDetail>(`/admin/orders/${id}/shipment`, body)),
  },
  promos: {
    list: () => data(api.get<PromoCode[]>('/admin/promo-codes')),
    create: (body: PromoPayload) => data(api.post<PromoCode>('/admin/promo-codes', body)),
    update: (id: number, body: PromoPayload) => data(api.put<PromoCode>(`/admin/promo-codes/${id}`, body)),
    remove: (id: number) => api.delete(`/admin/promo-codes/${id}`),
  },
  shipping: {
    zones: () => data(api.get<ShippingZoneAdmin[]>('/admin/shipping-zones')),
    createZone: (body: ZonePayload) => data(api.post<ShippingZoneAdmin>('/admin/shipping-zones', body)),
    updateZone: (id: number, body: ZonePayload) => data(api.put<ShippingZoneAdmin>(`/admin/shipping-zones/${id}`, body)),
    removeZone: (id: number) => api.delete(`/admin/shipping-zones/${id}`),
    createMethod: (body: MethodPayload) => data(api.post<ShippingZoneAdmin>('/admin/shipping-methods', body)),
    updateMethod: (id: number, body: MethodPayload) => data(api.put<ShippingZoneAdmin>(`/admin/shipping-methods/${id}`, body)),
    removeMethod: (id: number) => data(api.delete<ShippingZoneAdmin>(`/admin/shipping-methods/${id}`)),
  },
}
