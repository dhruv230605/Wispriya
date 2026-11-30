import type { App } from '../hooks/useWispriya'

export function HistoryScreen({ app, onOpen }: { app: App; onOpen: () => void }) {
  return (
    <section aria-label="Alert history">
      <h1 className="text-2xl mt-0">History</h1>
      <ul className="list-none p-0 m-0 flex flex-col gap-2" data-testid="history-list">
        {app.records.length === 0 && <li className="muted">No alerts yet.</li>}
        {app.records.map(r => (
          <li key={r.alert.id}>
            <button className="card w-full text-left min-h-[64px] cursor-pointer" data-testid="history-item"
              aria-label={`Replay alert: ${r.alert.headline}`}
              onClick={() => { app.replay(r.alert.id); onOpen() }}>
              <div className="font-bold">{r.alert.headline}</div>
              <div className="muted text-sm">
                {new Date(r.receivedAt).toLocaleTimeString()}
                {r.latency != null && ` · ${r.latency} ms`}
                {r.alert.kind === 'status' && ' · status'}
              </div>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
