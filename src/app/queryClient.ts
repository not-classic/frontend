import { QueryClient } from '@tanstack/react-query'
import type { ProblemDetail } from '@/lib/api/types'

/** API injoignable ou en cours de redémarrage (déploiement, instance en veille) : on patiente jusqu'à environ deux minutes. */
const UNAVAILABLE = new Set([0, 502, 503, 504])

const statusOf = (error: unknown) => (error as ProblemDetail | undefined)?.status ?? 0

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      // Pas de nouvelle tentative sur les erreurs client (4xx) : elles ne se corrigeront pas seules
      retry: (failureCount, error) => {
        const status = statusOf(error)
        if (UNAVAILABLE.has(status)) return failureCount < 10
        return status >= 500 && failureCount < 2
      },
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000),
    },
  },
})
