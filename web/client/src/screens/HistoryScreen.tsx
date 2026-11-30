import type { App } from '../hooks/useWispriya'
import { Icon, type IconName } from '../components/Icons'

const ICON: Record<string, IconName> = { direct: 'user', identifier: 'ticket', broad: 'users', status: 'plane' }

export function HistoryScreen({ app, onOpen }: { app: App; onOpen: () => void }) {
  return (
    <section className="flex flex-col gap-5" aria-label="Alert history">
      <div className="enter">
        <p className="hello">Everything that buzzed</p>
        <h1 className="headline">History</h1>
      </div>
      {app.records.length === 0 ? (
        <div className="panel empty enter enter-2" data-testid="history-list">
          <span className="brand-orb" aria-hidden="true" />
          <p className="font-bold" style={{ color: 'var(--ink)' }}>Nothing yet</p>
          <p className="text-sm">Alerts land here so you can replay them later.</p>
        </div>
      ) : (
        <ul className="list panel enter enter-2" data-testid="history-list">
          {app.records.map(r => (
            <li key={r.alert.id}>
              <button className="row" data-testid="history-item" aria-label={`Replay alert: ${r.alert.headline}`}
                onClick={() => { app.replay(r.alert.id); onOpen() }}>
                <span className={'icon-tile' + (r.alert.unclear ? ' amber' : '')}><Icon name={r.alert.unclear ? 'help' : ICON[r.alert.kind] || 'bell'} /></span>
                <span className="row-main">
                  <span className="row-title block truncate">{r.alert.sensitive ? r.alert.lockScreenText : r.alert.headline}</span>
                  <span className="row-sub block">
                    {new Date(r.receivedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {app.settings.showSpeed && r.latency != null && ` · ${r.latency} ms`}
                  </span>
                </span>
                <span className="faint"><Icon name="chevron" size={18} /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
