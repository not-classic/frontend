/** Montant en unités mineures, tel que renvoyé par l'API : { amount: 15000, currency: "XOF" }. */
export interface Money {
  amount: number
  currency: 'XOF' | 'EUR'
}

/** Erreur RFC 7807 (application/problem+json) avec les extensions NOT CLASSIC. */
export interface ProblemDetail {
  type?: string
  title?: string
  status: number
  detail?: string
  instance?: string
  /** Identifiant stable, ex. "auth.invalid-credentials". */
  code?: string
  errors?: { field: string; message: string }[]
}

export interface Page<T> {
  content: T[]
  page: { number: number; size: number; totalElements: number; totalPages: number }
}

export type Role = 'ADMIN' | 'OPERATOR' | 'CUSTOMER'

export interface UserSummary {
  id: number
  email: string
  firstName?: string
  lastName?: string
  role: Role
  locale: 'fr' | 'en'
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  tokenType: 'Bearer'
  expiresIn: number
  user: UserSummary
}
