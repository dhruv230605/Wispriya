import type { DemoKind } from '../hooks/useWispriya'
import { Icon, type IconName } from './Icons'
import { useT, type Key } from '../lib/i18n'

const DEMOS: [DemoKind, Key, Key, IconName][] = [
  ['direct', 'demoDirect', 'demoDirectSub', 'user'],
  ['broad', 'demoBroad', 'demoBroadSub', 'users'],
  ['noisy', 'demoNoisy', 'demoNoisySub', 'help'],
]

export function DemoButtons({ onDemo }: { onDemo: (k: DemoKind) => void }) {
  const t = useT()
  return (
    <section className="section" aria-label={t('demoTitle')}>
      <div className="section-head">
        <h2 className="section-title">{t('demoTitle')}</h2>
        <span className="section-meta">{t('noMic')}</span>
      </div>
      <div className="tiles">
        {DEMOS.map(([k, title, sub, icon]) => (
          <button key={k} className="tile" data-testid={`demo-${k}`} aria-label={t(title)} onClick={() => onDemo(k)}>
            <span className="icon-tile"><Icon name={icon} /></span>
            <span className="arrow"><Icon name="arrow" size={16} /></span>
            <span><strong>{t(title)}</strong><small>{t(sub)}</small></span>
          </button>
        ))}
      </div>
    </section>
  )
}
