import type { DemoKind } from '../hooks/useWispriya'

const DEMOS: [DemoKind, string][] = [
  ['direct', 'Demo: someone calls my name'],
  ['broad', 'Demo: group announcement'],
  ['noisy', 'Demo: unclear announcement'],
]

export function DemoButtons({ onDemo }: { onDemo: (k: DemoKind) => void }) {
  return (
    <section className="card flex flex-col gap-2" aria-label="Try a demo">
      <h2 className="m-0 text-lg">Try a demo</h2>
      {DEMOS.map(([k, label]) => (
        <button key={k} className="btn" data-testid={`demo-${k}`} aria-label={label} onClick={() => onDemo(k)}>{label}</button>
      ))}
    </section>
  )
}
