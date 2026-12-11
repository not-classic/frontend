import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import { currentLanguage, problemMessage } from '@/i18n'
import { useAuthStore } from '@/stores/authStore'
import type { AuthResponse, ProblemDetail } from './types'

const baseURL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

/** Client HTTP unique de l'application : langue, JWT, rafraîchissement transparent, erreurs RFC 7807. */
export const api = axios.create({
  baseURL,
  timeout: 15_000,
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  config.headers.set('Accept-Language', currentLanguage())
  const token = useAuthStore.getState().accessToken
  if (token && !config.headers.has('Authorization')) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

// Un seul rafraîchissement à la fois, partagé par les requêtes en échec simultané
let refreshing: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const { refreshToken, setSession, clear } = useAuthStore.getState()
  if (!refreshToken) return null
  try {
    const { data } = await axios.post<AuthResponse>(`${baseURL}/auth/refresh`, { refreshToken })
    setSession(data)
    return data.accessToken
  } catch {
    clear()
    return null
  }
}

/**
 * Restaure la session au chargement (l'access token n'est gardé qu'en mémoire) à partir du refresh token persisté.
 * Retourne true si une session valide est disponible.
 */
export async function restoreSession(): Promise<boolean> {
  if (useAuthStore.getState().accessToken) return true
  refreshing ??= refreshAccessToken().finally(() => {
    refreshing = null
  })
  return (await refreshing) !== null
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean }

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined
    const isAuthCall = original?.url?.startsWith('/auth/')
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true
      refreshing ??= refreshAccessToken().finally(() => {
        refreshing = null
      })
      const token = await refreshing
      if (token) {
        original.headers.set('Authorization', `Bearer ${token}`)
        return api(original)
      }
    }
    return Promise.reject(normalize(error))
  },
)

/** Normalise toute erreur HTTP en ProblemDetail exploitable par l'UI, avec un message dans la langue du visiteur. */
export function toProblem(error: unknown): ProblemDetail {
  const problem = normalize(error)
  return { ...problem, detail: problemMessage(problem.code, problem.status, problem.detail) }
}

function normalize(error: unknown): ProblemDetail {
  // Déjà normalisée (l'intercepteur rejette les erreurs HTTP sous forme de ProblemDetail) : la garder telle quelle
  if (error && typeof error === 'object' && !(error instanceof Error) && 'status' in error) {
    return error as ProblemDetail
  }
  if (error instanceof AxiosError) {
    const data = error.response?.data as Partial<ProblemDetail> | undefined
    if (data && typeof data === 'object' && 'status' in data) {
      return data as ProblemDetail
    }
    return {
      status: error.response?.status ?? 0,
      code: error.response ? 'http' : 'network',
      detail: error.message,
    }
  }
  return { status: 0, code: 'unknown', detail: String(error) }
}

export async function get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  return (await api.get<T>(url, config)).data
}

export async function post<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig): Promise<T> {
  return (await api.post<T>(url, body, config)).data
}
