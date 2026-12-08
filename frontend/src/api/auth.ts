export type Account = { id: number; username: string; email: string }

async function request<T>(path: string, body?: Record<string, string>): Promise<T> {
  const response = await fetch(`/api/auth/${path}`, {
    method: body ? 'POST' : 'GET',
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await response.json() as T & { error?: string }
  if (!response.ok) throw new Error(result.error || 'The account service is unavailable.')
  return result
}

export const authApi = {
  session: () => request<{ user: Account | null }>('session'),
  register: (username: string, email: string, password: string) => request<{ user: Account }>('register', { username, email, password }),
  login: (identifier: string, password: string) => request<{ user: Account }>('login', { identifier, password }),
  logout: () => request<{ ok: boolean }>('logout', {}),
}
