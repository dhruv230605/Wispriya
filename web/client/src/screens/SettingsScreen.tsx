import type { App } from '../hooks/useWispriya'
import { LANGUAGES, type Settings } from '../lib/types'
import { Icon, type IconName } from '../components/Icons'

function Row({ icon, label, sub, on, onChange, testid }: {
  icon: IconName; label: string; sub?: string; on: boolean; onChange: (v: boolean) => void; testid: string
}) {
  return (
    <label className="row cursor-pointer">
      <span className="icon-tile"><Icon name={icon} /></span>
      <span className="row-main"><span className="row-title block">{label}</span>{sub && <span className="row-sub block">{sub}</span>}</span>
      <input type="checkbox" role="switch" className="switch" data-testid={testid} aria-label={label}
        checked={on} onChange={e => onChange(e.target.checked)} />
    </label>
  )
}

export function SettingsScreen({ app }: { app: App }) {
  const s = app.settings
  const set = (p: Partial<Settings>) => app.patchSettings(p)
  return (
    <section className="flex flex-col gap-4" aria-label="Settings">
      <div className="enter">
        <p className="hello">Make it yours</p>
        <h1 className="headline">Settings</h1>
      </div>

      <p className="group-label">Alerts</p>
      <div className="list panel enter enter-2">
        <label className="row">
          <span className="icon-tile"><Icon name="globe" /></span>
          <span className="row-main"><span className="row-title block">Alert language</span><span className="row-sub block">Auto uses the language you speak to me in</span></span>
          <select className="select" data-testid="settings-language" aria-label="Alert language"
            value={s.language} onChange={e => set({ language: e.target.value })}>
            {LANGUAGES.map(([v, l]) => <option key={v} value={v}>{v === 'auto' ? 'Auto' : l}</option>)}
          </select>
        </label>
        <Row icon="vibrate" label="Vibration" sub="Buzz the moment it's about you" testid="settings-vibrate" on={s.vibrate} onChange={v => set({ vibrate: v })} />
        <Row icon="volume" label="Spoken alerts" sub="Reads alerts into your earbuds" testid="settings-speak" on={s.speak} onChange={v => set({ speak: v })} />
        <Row icon="gauge" label="Show speed" sub="Time from words spoken to buzz" testid="settings-latency" on={s.showLatency} onChange={v => set({ showLatency: v })} />
      </div>

      <p className="group-label">Display</p>
      <div className="list panel enter enter-3">
        <Row icon="moon" label="Dark mode" testid="settings-theme" on={s.theme === 'dark'} onChange={v => set({ theme: v ? 'dark' : 'light' })} />
        <Row icon="contrast" label="High contrast" sub="Bold black, white and yellow" testid="settings-contrast" on={s.highContrast} onChange={v => set({ highContrast: v })} />
        <Row icon="text" label="Large text" testid="settings-large-text" on={s.largeText} onChange={v => set({ largeText: v })} />
      </div>

      {app.pinRequired && (
        <>
          <p className="group-label">Access</p>
          <label className="row panel">
            <span className="icon-tile"><Icon name="lock" /></span>
            <span className="row-main row-title">Access PIN</span>
            <input className="select" type="password" inputMode="numeric" data-testid="pin-input" aria-label="Access PIN"
              value={s.pin} onChange={e => set({ pin: e.target.value })} />
          </label>
        </>
      )}

      <div className="panel row enter enter-4">
        <span className={'status-dot'} style={{ background: app.connected ? 'var(--ok)' : 'var(--ink-3)' }} />
        <span className="row-main">
          <span className="row-title block">{app.connected ? 'Connected' : 'Not connected'}</span>
          <span className="row-sub block">{app.serverInfo || 'Starts when you listen or try a demo'}</span>
        </span>
      </div>
    </section>
  )
}
