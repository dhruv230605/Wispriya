export function ListenToggle({ listening, connected, onToggle }: {
  listening: boolean; connected: boolean; onToggle: () => void
}) {
  return (
    <div className="flex flex-col items-center gap-3">
      <button className="listen-btn" data-testid="listen-toggle" aria-pressed={listening}
        aria-label={listening ? 'Stop listening' : 'Start listening'} onClick={onToggle}>
        {listening ? 'Stop' : 'Start'}
        <span className="block text-base font-semibold">listening</span>
      </button>
      <p className="muted m-0" role="status" aria-label="Listening state">
        {listening ? (connected ? 'Listening. Phone will buzz if it matters to you.' : 'Listening. Reconnecting to server...') : 'Not listening'}
      </p>
    </div>
  )
}
