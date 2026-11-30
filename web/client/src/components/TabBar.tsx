import { Icon, type IconName } from './Icons'

export type Tab = 'listen' | 'history' | 'settings'
const TABS: [Tab, string, IconName][] = [['listen', 'Listen', 'ear'], ['history', 'History', 'clock'], ['settings', 'Settings', 'sliders']]

export function TabBar({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const i = TABS.findIndex(t => t[0] === tab)
  return (
    <nav className="tabbar" aria-label="Main">
      <span className="tab-indicator" style={{ transform: `translateX(${i * 100}%)` }} aria-hidden="true" />
      {TABS.map(([id, label, icon]) => (
        <button key={id} className="tab" aria-current={tab === id ? 'page' : undefined}
          aria-label={`${label} tab`} data-testid={`tab-${id}`} onClick={() => onTab(id)}>
          <Icon name={icon} size={19} stroke={2.2} />{label}
        </button>
      ))}
    </nav>
  )
}
