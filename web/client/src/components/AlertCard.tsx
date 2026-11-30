import { useEffect, useState } from 'react'
import type { AlertRecord } from '../lib/types'
import { Icon } from './Icons'
import { useT, type Key } from '../lib/i18n'

const KIND: Record<string, Key> = {
  direct: 'alertDirect', identifier: 'alertIdentifier', broad: 'alertBroad', status: 'alertStatus',
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function AlertCard({ record, showSpeed, onClarify, onDismiss }: {
  record: AlertRecord | null; showSpeed: boolean
  onClarify: (alertId: string, text: string) => void; onDismiss: () => void
}) {
  const t = useT()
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
              <span className="alert-kicker">{t(a.unclear ? 'alertUnclear' : KIND[a.kind] || 'alertBroad')}</span>
              <span className="alert-time">
                {time}
                {showSpeed && record.latency != null && <span data-testid="latency"> · {record.latency} ms</span>}
              </span>
              <button className="alert-close" aria-label={t('dismissAlert')} onClick={onDismiss}><Icon name="x" size={16} stroke={2.4} /></button>
            </header>
            <h2 className="alert-headline" data-testid="alert-headline">{headline}</h2>
            {action && <p className="alert-action">{action}</p>}
            {a.sensitive && a.identifier && (
              <button className="alert-reveal" aria-label={revealed ? t('hideNumber') : t('showNumber')} onClick={() => setRevealed(r => !r)}>
                <Icon name="lock" size={14} /> {revealed ? t('hideNumber') : t('showNumber')}
              </button>
            )}
            {a.unclear && (
              <div className="alert-unclear">
                <p data-testid="alert-unclear">{a.unclear.message}</p>
                <div className="composer">
                  <input data-testid="clarify-input" aria-label={`Resend the ${a.unclear.field} or the full announcement`}
                    value={text} placeholder={t('typeMissing')} onChange={e => setText(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') send() }} style={{ paddingLeft: 14 }} />
                  <button className="send-btn" data-testid="clarify-send" aria-label={t('send')} disabled={!text.trim()} onClick={send}>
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
