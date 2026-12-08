import { QueryClient } from '@tanstack/react-query'
import type { ProblemDetail } from '@/lib/api/types'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      // Pas de nouvelle tentative sur les erreurs client (4xx) : elles ne se corrigeront pas seules
      retry: (failureCount, error) => {
        const status = (error as unknown as ProblemDetail | undefined)?.status ?? 0
        return status >= 500 || status === 0 ? failureCount < 2 : false
      },
    },
  },
})
