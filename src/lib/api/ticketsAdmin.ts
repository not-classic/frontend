import { api } from './client'
import type { Ticket } from './checkout'

export type VerificationResult = 'RESERVED' | 'VALID' | 'ALREADY_USED' | 'CANCELLED' | 'FORGED' | 'UNKNOWN' | 'CHECKED_IN'

export interface Verification {
  result: VerificationResult
  signedQr: boolean
  ticket?: Ticket
  eventPast: boolean
}

const data = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data)

export const ticketsAdminApi = {
  verify: (input: string) => data(api.post<Verification>('/admin/tickets/verify', { input })),
  checkIn: (input: string) => data(api.post<Verification>('/admin/tickets/check-in', { input })),
  forEvent: (eventId: number) => data(api.get<Ticket[]>(`/admin/events/${eventId}/tickets`)),
}
