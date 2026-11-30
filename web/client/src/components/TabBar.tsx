import { Icon, type IconName } from './Icons'
import { useT, type Key } from '../lib/i18n'

export type Tab = 'listen' | 'history' | 'settings'
const TABS: [Tab, Key, IconName][] = [['listen', 'tabListen', 'ear'], ['history', 'tabHistory', 'clock'], ['settings', 'tabSettings', 'sliders']]

export function TabBar({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const t = useT()
  const i = TABS.findIndex(x => x[0] === tab)
  return (
    <nav className="tabbar" aria-label="Main">
      <span className="tab-indicator" style={{ transform: `translateX(${i * 100}%)` }} aria-hidden="true" />
      {TABS.map(([id, key, icon]) => (
        <button key={id} className="tab" aria-current={tab === id ? 'page' : undefined}
          aria-label={t(key)} data-testid={`tab-${id}`} onClick={() => onTab(id)}>
          <Icon name={icon} size={19} stroke={2.2} /><span className="truncate">{t(key)}</span>
        </button>
      ))}
    </nav>
  )
}
