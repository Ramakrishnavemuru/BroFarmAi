import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { authApi, type Account } from '../api/auth'

type AuthState = {
  user: Account | null
  loading: boolean
  login: (identifier: string, password: string) => Promise<void>
  logout: () => Promise<void>
}
const Context = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Account | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    authApi.session().then(({ user }) => { if (active) setUser(user) })
      .catch(() => { if (active) setUser(null) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const login = useCallback(async (identifier: string, password: string) => {
    const result = await authApi.login(identifier, password)
    setUser(result.user)
  }, [])
  const logout = useCallback(async () => {
    await authApi.logout()
    setUser(null)
  }, [])
  return <Context.Provider value={{ user, loading, login, logout }}>{children}</Context.Provider>
}

export function useAuth() {
  const context = useContext(Context)
  if (!context) throw new Error('AuthProvider is missing')
  return context
}
