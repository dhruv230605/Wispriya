import { useEffect, useState } from 'react'
import type { AlertRecord } from '../lib/types'
import { Icon } from './Icons'

const KIND: Record<string, string> = {
  direct: 'Someone is calling you',
  identifier: 'Your number was called',
  broad: 'This applies to you',
  status: 'Travel update',
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function AlertCard({ record, showSpeed, onClarify, onDismiss }: {
  record: AlertRecord | null; showSpeed: boolean
  onClarify: (alertId: string, text: string) => void; onDismiss: () => void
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
        // only show the action line when the headline doesn't already say it
        const action = a.action && !a.unclear && !norm(headline).includes(norm(a.action)) ? a.action : ''
        const send = () => { if (text.trim()) { onClarify(a.id, text.trim()); setText('') } }
        const time = new Date(record.receivedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        return (
          <article key={a.id} className={'alert' + (a.unclear ? ' is-unclear' : '')} data-testid="alert-card">
            <span className="alert-glow" aria-hidden="true" />
            <span className="alert-shine" aria-hidden="true" />
            <header className="alert-top">
              <span className="alert-dot" aria-hidden="true" />
              <span className="alert-kicker">{a.unclear ? 'One detail was unclear' : KIND[a.kind] || KIND.broad}</span>
              <span className="alert-time">
                {time}
                {showSpeed && record.latency != null && <span data-testid="latency"> · {record.latency} ms</span>}
              </span>
              <button className="alert-close" aria-label="Dismiss alert" onClick={onDismiss}><Icon name="x" size={16} stroke={2.4} /></button>
            </header>
            <h2 className="alert-headline" data-testid="alert-headline">{headline}</h2>
            {action && <p className="alert-action">{action}</p>}
            {a.sensitive && a.identifier && (
              <button className="alert-reveal" aria-label={revealed ? 'Hide number' : 'Show number'} onClick={() => setRevealed(r => !r)}>
                <Icon name="lock" size={14} /> {revealed ? 'Hide number' : 'Show number'}
              </button>
            )}
            {a.unclear && (
              <div className="alert-unclear">
                <p data-testid="alert-unclear">{a.unclear.message}</p>
                <div className="composer">
                  <input data-testid="clarify-input" aria-label={`Resend the ${a.unclear.field} or the full announcement`}
                    value={text} placeholder={`Type the ${a.unclear.field}…`} onChange={e => setText(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') send() }} style={{ paddingLeft: 14 }} />
                  <button className="send-btn" data-testid="clarify-send" aria-label="Send" disabled={!text.trim()} onClick={send}>
                    <Icon name="up" size={20} stroke={2.5} />
                  </button>
                </div>
              </div>
            )}
          </article>
        )
      })()}
    </div>
  )
}
