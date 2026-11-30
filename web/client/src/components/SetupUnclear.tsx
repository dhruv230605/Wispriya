import { useState } from 'react'
import type { Unclear } from '../lib/types'
import { Icon } from './Icons'
import { useT } from '../lib/i18n'

/** Silent note when part of the setup couldn't be understood; resend just that detail. */
export function SetupUnclear({ items, busy, onResend }: {
  items: Unclear[]; busy: boolean; onResend: (text: string) => Promise<void>
}) {
  const t = useT()
  const [text, setText] = useState('')
  if (!items.length) return null
  const send = async () => { if (text.trim()) { await onResend(text.trim()); setText('') } }
  return (
    <section className="unclear-box enter" aria-label="Unclear details" data-testid="setup-unclear">
      <div className="flex gap-3 items-start">
        <span className="icon-tile amber"><Icon name="help" /></span>
        <div className="flex flex-col gap-1">{items.map((u, i) => <p key={i}>{u.message}</p>)}</div>
      </div>
      <div className="composer">
        <input aria-label="Resend the unclear detail" data-testid="setup-resend-input" style={{ paddingLeft: 12 }}
          value={text} onChange={e => setText(e.target.value)} placeholder={t('resendPlaceholder')}
          onKeyDown={e => { if (e.key === 'Enter') void send() }} />
        <button className="send-btn" aria-label={t('send')} data-testid="setup-resend-send"
          disabled={busy || !text.trim()} onClick={() => void send()}><Icon name="up" size={22} stroke={2.5} /></button>
      </div>
    </section>
  )
}
