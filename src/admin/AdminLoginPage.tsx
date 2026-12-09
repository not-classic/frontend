import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { adminApi } from '@/lib/api/admin'
import { useAuthStore } from '@/stores/authStore'
import { Button, Field, ProblemBanner, TextInput } from './ui'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const setSession = useAuthStore((s) => s.setSession)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [denied, setDenied] = useState(false)

  const login = useMutation({
    mutationFn: () => adminApi.login(email, password),
    onSuccess: (auth) => {
      if (auth.user.role !== 'ADMIN' && auth.user.role !== 'OPERATOR') {
        setDenied(true)
        return
      }
      setSession(auth)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from && from.startsWith('/admin') ? from : '/admin/dashboard', { replace: true })
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setDenied(false)
    login.mutate()
  }

  return (
    <div className="flex min-h-dvh items-center justify-center p-5">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5">
        <img src="/brand/logo-white.webp" alt="NOT CLASSIC" className="h-12 w-auto" />
        <h1 className="text-3xl">Back-office</h1>
        <ProblemBanner problem={login.error} />
        {denied && <ProblemBanner problem={{ status: 403, detail: "Ce compte n'a pas accès au back-office." }} />}
        <Field label="E-mail">
          <TextInput type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Mot de passe">
          <TextInput
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Button type="submit" className="w-full" disabled={login.isPending}>
          {login.isPending ? 'Connexion…' : 'Se connecter'}
        </Button>
      </form>
    </div>
  )
}
