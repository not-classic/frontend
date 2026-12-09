import { useQuery } from '@tanstack/react-query'
import { get, post } from './client'
import type { Customization } from './studio'
import type { AuthResponse, UserSummary } from './types'

export interface ProviderConfig {
  clientId: string
  redirectUri?: string
}

export interface Providers {
  google?: ProviderConfig
  apple?: ProviderConfig
}

export const accountApi = {
  providers: () => get<Providers>('/auth/providers'),
  login: (email: string, password: string) => post<AuthResponse>('/auth/login', { email, password }),
  register: (body: { email: string; password: string; firstName?: string; lastName?: string; locale?: string }) =>
    post<AuthResponse>('/auth/register', body),
  oauth: (provider: 'google' | 'apple', body: { idToken: string; nonce?: string; firstName?: string; lastName?: string }) =>
    post<AuthResponse>(`/auth/oauth/${provider}`, body),
  logout: (refreshToken: string) => post<void>('/auth/logout', { refreshToken }),
  me: () => get<UserSummary>('/me'),
  customizations: () => get<Customization[]>('/me/customizations'),
}

export function useProviders() {
  return useQuery({ queryKey: ['auth', 'providers'], queryFn: accountApi.providers, staleTime: Infinity, retry: false })
}

/** Nonce aléatoire (anti-rejeu) transmis au fournisseur puis au serveur, qui le retrouve dans le jeton signé. */
export function newNonce(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

const scripts = new Map<string, Promise<void>>()

/** Charge une seule fois un script tiers officiel (Google Identity Services, Sign in with Apple JS). */
export function loadScript(src: string): Promise<void> {
  let p = scripts.get(src)
  if (!p) {
    p = new Promise((resolve, reject) => {
      const el = document.createElement('script')
      el.src = src
      el.async = true
      el.onload = () => resolve()
      el.onerror = () => {
        scripts.delete(src)
        reject(new Error(`Script failed: ${src}`))
      }
      document.head.appendChild(el)
    })
    scripts.set(src, p)
  }
  return p
}
