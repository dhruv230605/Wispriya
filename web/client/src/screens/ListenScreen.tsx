import type { App } from '../hooks/useWispriya'
import { AlertCard } from '../components/AlertCard'
import { ContextArea } from '../components/ContextArea'
import { DemoButtons } from '../components/DemoButtons'
import { ListenToggle } from '../components/ListenToggle'
import { ProfileChips } from '../components/ProfileChips'
import { SetupUnclear } from '../components/SetupUnclear'
import { TranscriptFeed } from '../components/TranscriptFeed'

export function ListenScreen({ app }: { app: App }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="greeting">{app.profile.name ? `Hi ${app.profile.name} 👋` : 'Hi there 👋'}</h1>
        <p className="greeting-sub">I'll listen for anything meant for you.</p>
      </div>
      <ListenToggle listening={app.listening} connected={app.connected}
        onToggle={() => (app.listening ? app.stopListening() : void app.startListening())} />
      <AlertCard record={app.current} showLatency={app.settings.showLatency} onClarify={app.clarify} />
      <ContextArea busy={app.busy} onSetup={app.setup} onError={app.setError} />
      <SetupUnclear items={app.setupUnclear} busy={app.busy} onResend={t => app.setup({ text: t })} />
      <ProfileChips profile={app.profile} onChange={app.setProfile} />
      <TranscriptFeed segments={app.segments} />
      <DemoButtons onDemo={app.runDemo} />
    </div>
  )
}
