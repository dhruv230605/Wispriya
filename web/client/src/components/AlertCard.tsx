import { useEffect, useState } from 'react'
import type { AlertRecord } from '../lib/types'

export function AlertCard({ record, showLatency, onClarify }: {
  record: AlertRecord | null; showLatency: boolean; onClarify: (alertId: string, text: string) => void
}) {
  const [revealed, setRevealed] = useState(false)
  const [text, setText] = useState('')
  const id = record?.alert.id
  useEffect(() => { setRevealed(false); setText('') }, [id])

  return (
    <div aria-live="assertive" aria-atomic="true" role="alert" aria-label="Alert">
      {record && (() => {
        const a = record.alert
        const hide = a.sensitive && !revealed && a.identifier
        const headline = hide ? a.headline.split(a.identifier!).join('••••') : a.headline
        return (
          <article className={'alert-card flex flex-col gap-3' + (a.unclear ? ' is-unclear' : '')} data-testid="alert-card">
            <div className="flex justify-between items-start gap-2">
              <h2 className="m-0 alert-headline" data-testid="alert-headline">{headline}</h2>
              {showLatency && record.latency != null && (
                <span className="chip shrink-0" data-testid="latency" aria-label={`Latency ${record.latency} milliseconds`}>
                  {record.latency} ms
                </span>
              )}
            </div>
            {a.sensitive && a.identifier && (
              <button className="btn self-start" aria-label={revealed ? 'Hide identifier' : 'Reveal identifier'}
                onClick={() => setRevealed(r => !r)}>{revealed ? 'Hide' : 'Tap to reveal'}: {revealed ? a.identifier : '••••'}</button>
            )}
            {a.action && <p className="m-0 action-chip">{a.action}</p>}
            {a.matchedText && <p className="m-0 muted">Heard: “{a.matchedText}”</p>}
            {a.unclear && (
              <div className="flex flex-col gap-2 border-t pt-3" style={{ borderColor: 'var(--alert-border)' }}>
                <p className="m-0" data-testid="alert-unclear">{a.unclear.message}</p>
                <div className="flex gap-2">
                  <input className="input" data-testid="clarify-input" aria-label={`Resend ${a.unclear.field} or the full announcement`}
                    value={text} placeholder={`Resend ${a.unclear.field}`} onChange={e => setText(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && text.trim()) { onClarify(a.id, text.trim()); setText('') } }} />
                  <button className="btn btn-primary" data-testid="clarify-send" aria-label="Send clarification"
                    disabled={!text.trim()} onClick={() => { onClarify(a.id, text.trim()); setText('') }}>Send</button>
                </div>
              </div>
            )}
          </article>
        )
      })()}
    </div>
  )
}
