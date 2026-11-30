export type Tab = 'listen' | 'history' | 'settings'
const TABS: [Tab, string][] = [['listen', 'Listen'], ['history', 'History'], ['settings', 'Settings']]

export function TabBar({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(([id, label]) => (
        <button key={id} className="tab" aria-current={tab === id ? 'page' : undefined}
          aria-label={`${label} tab`} data-testid={`tab-${id}`} onClick={() => onTab(id)}>
          {label}
        </button>
      ))}
    </nav>
  )
}
