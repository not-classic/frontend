import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { AuthResponse, UserSummary } from '@/lib/api/types'

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  user: UserSummary | null
  setSession: (auth: AuthResponse) => void
  clear: () => void
}

/**
 * Session client. Le compte est optionnel (commande invité autorisée).
 * L'access token (15 min) reste en mémoire ; seul le refresh token est persisté.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      setSession: (auth) =>
        set({ accessToken: auth.accessToken, refreshToken: auth.refreshToken, user: auth.user }),
      clear: () => set({ accessToken: null, refreshToken: null, user: null }),
    }),
    {
      name: 'nc.auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ refreshToken: state.refreshToken, user: state.user }),
    },
  ),
)
