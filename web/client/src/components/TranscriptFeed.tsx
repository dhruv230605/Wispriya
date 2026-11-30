import { useEffect, useRef } from 'react'
import type { Segment } from '../lib/types'

export function TranscriptFeed({ segments, listening }: { segments: Segment[]; listening: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }) }, [segments])
  return (
    <section className="section" aria-label="Live transcript">
      <div className="section-head">
        <h2 className="section-title">{listening && <span className="live-dot" aria-hidden="true" />}Heard around you</h2>
        <span className="section-meta">Audio is never stored</span>
      </div>
      <div ref={box} className="feed" data-testid="transcript-feed">
        {segments.length === 0 && <p className="feed-empty">Announcements and voices will show here as they're heard.</p>}
        {segments.map(s => (
          <p key={s.id} className={'feed-line' + (s.final ? '' : ' partial')}><span>{s.text}</span></p>
        ))}
      </div>
    </section>
  )
}
