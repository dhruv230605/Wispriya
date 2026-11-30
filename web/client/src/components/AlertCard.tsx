import { useEffect, useState } from 'react'
import type { AlertRecord } from '../lib/types'
import { Icon, type IconName } from './Icons'

const KIND: Record<string, [string, IconName]> = {
  direct: ['Someone called you', 'user'],
  identifier: ['Your number was called', 'ticket'],
  broad: ['This applies to you', 'users'],
  status: ['Travel update', 'plane'],
}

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
        const [kicker, icon] = a.unclear ? ['Needs one detail', 'help' as IconName] : (KIND[a.kind] || KIND.broad)
        const send = () => { if (text.trim()) { onClarify(a.id, text.trim()); setText('') } }
        return (
          <article key={a.id} className={'alert' + (a.unclear ? ' is-unclear' : '')} data-testid="alert-card">
            <span className="alert-shine" aria-hidden="true" />
            <div className="alert-top">
              <span className={'icon-tile' + (a.unclear ? ' amber' : '')}><Icon name={icon} /></span>
              <div>
                <div className="kicker">{kicker}</div>
                <div className="time">{new Date(record.receivedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
              </div>
              {showLatency && record.latency != null && (
                <span className="latency" data-testid="latency" aria-label={`Buzzed ${record.latency} milliseconds after the words were spoken`}>
                  ⚡ {record.latency} ms
                </span>
              )}
            </div>
            <h2 className="alert-headline" data-testid="alert-headline">{headline}</h2>
            {a.sensitive && a.identifier && (
              <button className="reveal" aria-label={revealed ? 'Hide number' : 'Reveal number'} onClick={() => setRevealed(r => !r)}>
                <Icon name="lock" size={15} /> {revealed ? a.identifier : 'Tap to reveal'}
              </button>
            )}
            {a.action && !a.unclear && (
              <p className="action-pill">{a.action} <Icon name="arrow" size={18} stroke={2.5} /></p>
            )}
            {a.matchedText && <p className="heard">Heard “{a.matchedText}”</p>}
            {a.unclear && (
              <div className="unclear-box">
                <p data-testid="alert-unclear">{a.unclear.message}</p>
                <div className="composer">
                  <input data-testid="clarify-input" aria-label={`Resend the ${a.unclear.field} or the full announcement`}
                    value={text} placeholder={`Type the ${a.unclear.field}…`} onChange={e => setText(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') send() }} style={{ paddingLeft: 12 }} />
                  <button className="send-btn" data-testid="clarify-send" aria-label="Send" disabled={!text.trim()} onClick={send}>
                    <Icon name="up" size={22} stroke={2.5} />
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
