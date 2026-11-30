const K = 'wispriya.'

export function loadObject<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(K + key)
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback
  } catch { return fallback }
}
export function loadList<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(K + key) || '[]')
    return Array.isArray(v) ? v : []
  } catch { return [] }
}
export function save(key: string, value: unknown) {
  try { localStorage.setItem(K + key, JSON.stringify(value)) } catch { /* ignore */ }
}
