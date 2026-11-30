import type { App } from '../hooks/useWispriya'
import type { Settings } from '../lib/types'
import { NATIVE, useT } from '../lib/i18n'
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
  const t = useT()
  const s = app.settings
  const set = (p: Partial<Settings>) => app.patchSettings(p)
  return (
    <section className="flex flex-col gap-4" aria-label={t('setTitle')}>
      <div className="enter">
        <p className="hello">{t('setKicker')}</p>
        <h1 className="headline">{t('setTitle')}</h1>
      </div>

      <p className="group-label">{t('grpAlerts')}</p>
      <div className="list panel enter enter-2">
        <label className="row">
          <span className="icon-tile"><Icon name="globe" /></span>
          <span className="row-main"><span className="row-title block">{t('alertLang')}</span><span className="row-sub block">{t('alertLangSub')}</span></span>
          <select className="select" data-testid="settings-language" aria-label={t('alertLang')}
            value={s.language} onChange={e => set({ language: e.target.value })}>
            {NATIVE.map(([v, l]) => <option key={v} value={v}>{v === 'auto' ? t('auto') : l}</option>)}
          </select>
        </label>
        <Row icon="vibrate" label={t('vibration')} sub={t('vibrationSub')} testid="settings-vibrate" on={s.vibrate} onChange={v => set({ vibrate: v })} />
        <Row icon="volume" label={t('spoken')} sub={t('spokenSub')} testid="settings-speak" on={s.speak} onChange={v => set({ speak: v })} />
        <Row icon="gauge" label={t('speed')} sub={t('speedSub')} testid="settings-latency" on={s.showSpeed} onChange={v => set({ showSpeed: v })} />
      </div>

      <p className="group-label">{t('grpDisplay')}</p>
      <div className="list panel enter enter-3">
        <Row icon="moon" label={t('dark')} testid="settings-theme" on={s.theme === 'dark'} onChange={v => set({ theme: v ? 'dark' : 'light' })} />
        <Row icon="contrast" label={t('contrast')} sub={t('contrastSub')} testid="settings-contrast" on={s.highContrast} onChange={v => set({ highContrast: v })} />
        <Row icon="text" label={t('large')} testid="settings-large-text" on={s.largeText} onChange={v => set({ largeText: v })} />
      </div>

      {app.pinRequired && (
        <>
          <p className="group-label">{t('grpAccess')}</p>
          <label className="row panel">
            <span className="icon-tile"><Icon name="lock" /></span>
            <span className="row-main row-title">{t('pin')}</span>
            <input className="select" type="password" inputMode="numeric" data-testid="pin-input" aria-label={t('pin')}
              value={s.pin} onChange={e => set({ pin: e.target.value })} />
          </label>
        </>
      )}

      <div className="panel row enter enter-4">
        <span className={'status-dot'} style={{ background: app.connected ? 'var(--ok)' : 'var(--ink-3)' }} />
        <span className="row-main">
          <span className="row-title block">{app.connected ? t('connected') : t('notConnected')}</span>
          <span className="row-sub block">{app.serverInfo || t('connectHint')}</span>
        </span>
      </div>
    </section>
  )
}
