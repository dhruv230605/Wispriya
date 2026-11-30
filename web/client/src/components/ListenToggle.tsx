export function ListenToggle({ listening, connected, onToggle }: {
  listening: boolean; connected: boolean; onToggle: () => void
}) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className={'orb-wrap' + (listening ? ' on' : '')}>
        <span className="orb-glow" aria-hidden="true" />
        <span className="orb-ring" aria-hidden="true" />
        <span className="orb-ring" aria-hidden="true" />
        <span className="orb-ring" aria-hidden="true" />
        <button className="listen-btn" data-testid="listen-toggle" aria-pressed={listening}
          aria-label={listening ? 'Stop listening' : 'Start listening'} onClick={onToggle}>
          <span className="orb-inner" aria-hidden="true" />
          <svg className="orb-mic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </button>
      </div>
      <p className="orb-label" aria-hidden="true">{listening ? 'Listening… tap to stop' : 'Start listening'}</p>
      <p className="muted m-0 text-center" role="status" aria-label="Listening state">
        {listening ? (connected ? 'Listening. Phone will buzz if it matters to you.' : 'Listening. Reconnecting to server...') : 'Not listening'}
      </p>
    </div>
  )
}
