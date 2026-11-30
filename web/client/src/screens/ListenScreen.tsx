import type { App } from '../hooks/useWispriya'
import { AlertCard } from '../components/AlertCard'
import { ContextArea } from '../components/ContextArea'
import { DemoButtons } from '../components/DemoButtons'
import { ListenToggle } from '../components/ListenToggle'
import { ProfileChips } from '../components/ProfileChips'
import { SetupUnclear } from '../components/SetupUnclear'
import { TranscriptFeed } from '../components/TranscriptFeed'
import { useT } from '../lib/i18n'

export function ListenScreen({ app }: { app: App }) {
  const t = useT()
  // Telling Wispriya what to listen for also starts listening. Start it right away (still inside the
  // tap/Enter gesture, which browsers need for the mic) while the context is understood in parallel.
  const setupAndListen: typeof app.setup = body => {
    if (!app.listening) void app.startListening()
    return app.setup(body)
  }
  return (
    // phone: one column. Laptop: the orb and alerts stay pinned on the left, everything else on the right
    <div className="listen-grid">
      <div className="listen-main">
      <div className="enter">
        <p className="hello">{t('hello')}{app.profile.name ? ` ${app.profile.name}` : ''} <span className="wave-hand">👋</span></p>
        {!app.current && <h1 className="headline">{t('headlineA')} <span className="grad-text">{t('headlineB')}</span></h1>}
      </div>
      {/* a fresh alert goes first so it's visible without scrolling; the orb steps back */}
      <AlertCard record={app.current} showSpeed={app.settings.showSpeed} onClarify={app.clarify} onDismiss={app.dismiss} />
      <div className={'enter enter-2' + (app.current ? ' compact' : '')}>
        <ListenToggle listening={app.listening} connected={app.connected}
          onToggle={() => (app.listening ? app.stopListening() : void app.startListening())} />
      </div>
      </div>
      <div className="listen-side">
      <div className="enter enter-3 flex flex-col gap-4">
        <ContextArea busy={app.busy} onSetup={setupAndListen} onError={app.setError} />
        <SetupUnclear items={app.setupUnclear} busy={app.busy} onResend={text => setupAndListen({ text })} />
      </div>
      <div className="enter enter-4"><ProfileChips profile={app.profile} onChange={app.setProfile} /></div>
      <div className="enter enter-5"><TranscriptFeed segments={app.segments} listening={app.listening} /></div>
      <DemoButtons onDemo={app.runDemo} />
      </div>
    </div>
  )
}
