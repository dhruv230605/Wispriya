import type { App } from '../hooks/useWispriya'
import { LANGUAGES, type Settings } from '../lib/types'

function Row({ label, on, onChange, testid }: { label: string; on: boolean; onChange: (v: boolean) => void; testid: string }) {
  return (
    <label className="flex items-center justify-between min-h-[56px] gap-3">
      <span>{label}</span>
      <input type="checkbox" role="switch" className="w-8 h-8" data-testid={testid} aria-label={label}
        checked={on} onChange={e => onChange(e.target.checked)} />
    </label>
  )
}

export function SettingsScreen({ app }: { app: App }) {
  const s = app.settings
  const set = (p: Partial<Settings>) => app.patchSettings(p)
  return (
    <section className="flex flex-col gap-4" aria-label="Settings">
      <h1 className="text-2xl m-0">Settings</h1>
      <div className="card flex flex-col">
        <label className="flex flex-col gap-1 mb-2">
          <span>Alert language</span>
          <select className="input" data-testid="settings-language" aria-label="Alert language"
            value={s.language} onChange={e => set({ language: e.target.value })}>
            {LANGUAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <Row label="Light theme" testid="settings-theme" on={s.theme === 'light'} onChange={v => set({ theme: v ? 'light' : 'dark' })} />
        <Row label="High contrast" testid="settings-contrast" on={s.highContrast} onChange={v => set({ highContrast: v })} />
        <Row label="Large text" testid="settings-large-text" on={s.largeText} onChange={v => set({ largeText: v })} />
        <Row label="Vibration" testid="settings-vibrate" on={s.vibrate} onChange={v => set({ vibrate: v })} />
        <Row label="Spoken alerts (works with earbuds)" testid="settings-speak" on={s.speak} onChange={v => set({ speak: v })} />
        <Row label="Show latency" testid="settings-latency" on={s.showLatency} onChange={v => set({ showLatency: v })} />
      </div>
      {app.pinRequired && (
        <label className="card flex flex-col gap-1">
          <span>Access PIN</span>
          <input className="input" type="password" inputMode="numeric" data-testid="pin-input" aria-label="Access PIN"
            value={s.pin} onChange={e => set({ pin: e.target.value })} />
        </label>
      )}
      <p className="muted m-0">{app.connected ? `Server connected (${app.serverInfo})` : 'Server not connected'}</p>
    </section>
  )
}
