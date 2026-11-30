import { useState } from 'react'
import { useWispriya } from './hooks/useWispriya'
import { TabBar, type Tab } from './components/TabBar'
import { Icon } from './components/Icons'
import { ListenScreen } from './screens/ListenScreen'
import { HistoryScreen } from './screens/HistoryScreen'
import { SettingsScreen } from './screens/SettingsScreen'

export default function App() {
  const app = useWispriya()
  const [tab, setTab] = useState<Tab>('listen')
  const state = app.listening ? (app.connected ? 'live' : 'wait') : ''
  return (
    <>
      <div className="ambient" aria-hidden="true"><span /><span /><span /></div>
      <div className="shell">
        <header className="topbar">
          <span className="brand"><span className="brand-orb" aria-hidden="true" />Wispriya</span>
          <span className={'status-pill ' + state} aria-hidden="true">
            <span className="status-dot" />{state === 'live' ? 'Live' : state === 'wait' ? 'Connecting' : 'Idle'}
          </span>
        </header>
        {app.error && (
          <div className="toast" role="status" data-testid="error">
            <span className="icon-tile"><Icon name="info" size={18} /></span>
            <span className="flex-1 text-sm font-semibold">{app.error}</span>
            <button className="btn-ghost" aria-label="Dismiss error" onClick={() => app.setError(null)}>OK</button>
          </div>
        )}
        <main key={tab}>
          {tab === 'listen' && <ListenScreen app={app} />}
          {tab === 'history' && <HistoryScreen app={app} onOpen={() => setTab('listen')} />}
          {tab === 'settings' && <SettingsScreen app={app} />}
        </main>
      </div>
      <TabBar tab={tab} onTab={setTab} />
    </>
  )
}
