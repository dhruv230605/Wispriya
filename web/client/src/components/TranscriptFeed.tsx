import type { Segment } from '../lib/types'

export function TranscriptFeed({ segments }: { segments: Segment[] }) {
  return (
    <section className="card" aria-label="Live transcript">
      <h2 className="m-0 mb-2 text-lg">Heard</h2>
      <div data-testid="transcript-feed" className="flex flex-col gap-1 max-h-48 overflow-y-auto">
        {segments.length === 0 && <span className="muted">Nothing heard yet.</span>}
        {segments.map(s => (
          <p key={s.id} className={'feed-line ' + (s.final ? '' : 'muted italic')}>{s.text}</p>
        ))}
      </div>
    </section>
  )
}
