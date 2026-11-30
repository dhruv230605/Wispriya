import { useState } from 'react'
import type { Unclear } from '../lib/types'

export function SetupUnclear({ items, busy, onResend }: {
  items: Unclear[]; busy: boolean; onResend: (text: string) => Promise<void>
}) {
  const [text, setText] = useState('')
  if (!items.length) return null
  return (
    <section className="card flex flex-col gap-2" aria-label="Unclear details" data-testid="setup-unclear">
      {items.map((u, i) => <p key={i} className="m-0">{u.message}</p>)}
      <div className="flex gap-2">
        <input className="input" aria-label="Resend the unclear detail" data-testid="setup-resend-input"
          value={text} onChange={e => setText(e.target.value)} placeholder="Resend it here" />
        <button className="btn btn-primary" aria-label="Send detail" data-testid="setup-resend-send"
          disabled={busy || !text.trim()} onClick={async () => { await onResend(text.trim()); setText('') }}>Send</button>
      </div>
    </section>
  )
}
