import type { Profile, Unclear } from './types'

export type SetupBody = {
  text?: string; imageBase64?: string; imageMime?: string
  audioBase64?: string; audioMime?: string; language?: string; profile?: Profile
}
export type SetupResult = { profile: Profile; transcript?: string; unclear: Unclear[] }

export function authHeaders(pin: string): Record<string, string> {
  return pin ? { 'x-wispriya-pin': pin } : {}
}

export async function postSetup(body: SetupBody, pin: string): Promise<SetupResult> {
  const r = await fetch('/api/setup', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...authHeaders(pin) },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'PIN required or wrong' : `Setup failed (${r.status})`)
  return r.json()
}

export async function getHealth(): Promise<{ ok: boolean; pinRequired: boolean; stt?: string; llm?: string } | null> {
  try { return await (await fetch('/api/health')).json() } catch { return null }
}

export function wsUrl(pin: string) {
  const base = (location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host + '/ws'
  return pin ? `${base}?pin=${encodeURIComponent(pin)}` : base
}
