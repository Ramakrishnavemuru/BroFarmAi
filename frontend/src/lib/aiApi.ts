type AiResponse = { answer?: unknown; error?: unknown }

export async function askAi(path: '/api/assistant' | '/api/planning', prompt: string, label: string): Promise<string> {
  let response: Response
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    })
  } catch {
    throw new Error(`${label} is unavailable. Check that the backend is running and try again.`)
  }

  let body: AiResponse | null = null
  try {
    const raw = await response.text()
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed as AiResponse
  } catch {
    // Proxy failures can return an empty body or HTML instead of JSON.
  }

  if (!response.ok) {
    const detail = typeof body?.error === 'string' ? body.error.trim() : ''
    throw new Error(detail || `${label} is unavailable (HTTP ${response.status}). Check that the backend is running.`)
  }
  if (typeof body?.answer !== 'string' || !body.answer.trim()) {
    throw new Error(`${label} returned no answer. Please try again.`)
  }
  return body.answer.trim()
}
