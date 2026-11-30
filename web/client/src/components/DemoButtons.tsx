import type { DemoKind } from '../hooks/useWispriya'
import { Icon, type IconName } from './Icons'

const DEMOS: [DemoKind, string, string, IconName, string][] = [
  ['direct', 'Someone calls my name', '“Rahul, dinner’s ready”', 'user', 'Demo: someone calls my name'],
  ['broad', 'Announcement for a group', 'Blood collection queue', 'users', 'Demo: group announcement'],
  ['noisy', 'Noisy call, one detail lost', 'Token 46, bay unclear', 'help', 'Demo: unclear announcement'],
]

export function DemoButtons({ onDemo }: { onDemo: (k: DemoKind) => void }) {
  return (
    <section className="section" aria-label="Try a demo">
      <div className="section-head">
        <h2 className="section-title">Try a demo</h2>
        <span className="section-meta">No mic needed</span>
      </div>
      <div className="tiles">
        {DEMOS.map(([k, title, sub, icon, label]) => (
          <button key={k} className="tile" data-testid={`demo-${k}`} aria-label={label} onClick={() => onDemo(k)}>
            <span className="icon-tile"><Icon name={icon} /></span>
            <span className="arrow"><Icon name="arrow" size={16} /></span>
            <span><strong>{title}</strong><small>{sub}</small></span>
          </button>
        ))}
      </div>
    </section>
  )
}
