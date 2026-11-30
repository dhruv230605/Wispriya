import { useState } from 'react'
import { useWispriya } from './hooks/useWispriya'
import { TabBar, type Tab } from './components/TabBar'
import { ListenScreen } from './screens/ListenScreen'
import { HistoryScreen } from './screens/HistoryScreen'
import { SettingsScreen } from './screens/SettingsScreen'

export default function App() {
  const app = useWispriya()
  const [tab, setTab] = useState<Tab>('listen')
  return (
    <div className="mx-auto max-w-xl px-5 pt-5 pb-32">
      <header className="flex items-center justify-between mb-4">
        <strong className="text-lg" style={{ color: "var(--accent)" }}>Wispriya</strong>
        <span className="muted text-sm">listens when you can't</span>
      </header>
      {app.error && (
        <p className="card m-0 mb-3" role="status" data-testid="error" style={{ borderColor: 'var(--danger)' }}>
          {app.error} <button className="btn" aria-label="Dismiss error" onClick={() => app.setError(null)}>OK</button>
        </p>
      )}
      <main>
        {tab === 'listen' && <ListenScreen app={app} />}
        {tab === 'history' && <HistoryScreen app={app} onOpen={() => setTab('listen')} />}
        {tab === 'settings' && <SettingsScreen app={app} />}
      </main>
      <TabBar tab={tab} onTab={setTab} />
    </div>
  )
}
