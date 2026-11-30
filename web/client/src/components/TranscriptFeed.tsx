import { useEffect, useRef } from 'react'
import type { Segment } from '../lib/types'
import { useT } from '../lib/i18n'

export function TranscriptFeed({ segments, listening }: { segments: Segment[]; listening: boolean }) {
  const t = useT()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }) }, [segments])
  return (
    <section className="section" aria-label={t('heardTitle')}>
      <div className="section-head">
        <h2 className="section-title">{listening && <span className="live-dot" aria-hidden="true" />}{t('heardTitle')}</h2>
        <span className="section-meta">{t('neverStored')}</span>
      </div>
      <div ref={box} className="feed" data-testid="transcript-feed">
        {segments.length === 0 && <p className="feed-empty">{t('heardEmpty')}</p>}
        {segments.map(s => (
          <p key={s.id} className={'feed-line' + (s.final ? '' : ' partial')}><span>{s.text}</span></p>
        ))}
      </div>
    </section>
  )
}
