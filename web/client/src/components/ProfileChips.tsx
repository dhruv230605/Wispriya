import { useState } from 'react'
import type { Profile } from '../lib/types'

type Chip = { key: string; label: string; value: string; sensitive: boolean; remove: () => void }

function ChipView({ c }: { c: Chip }) {
  const [shown, setShown] = useState(false)
  const masked = c.sensitive && !shown
  return (
    <span className="chip" data-testid="profile-chip">
      <button className="bg-transparent border-0 p-0 min-h-[44px]" aria-label={masked ? `Reveal ${c.label}` : `${c.label}: ${c.value}`}
        onClick={() => c.sensitive && setShown(s => !s)}>
        <span className="muted">{c.label}: </span>{masked ? '••••' : c.value}
      </button>
      <button className="bg-transparent border-0 p-0 min-w-[44px] min-h-[44px] font-bold" aria-label={`Remove ${c.label} ${masked ? '' : c.value}`.trim()}
        onClick={c.remove}>×</button>
    </span>
  )
}

export function ProfileChips({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const chips: Chip[] = []
  if (profile.name) chips.push({ key: 'name', label: 'Name', value: profile.name, sensitive: false, remove: () => onChange({ ...profile, name: null }) })
  profile.aliases.forEach(a => chips.push({ key: 'alias-' + a, label: 'Also called', value: a, sensitive: false, remove: () => onChange({ ...profile, aliases: profile.aliases.filter(x => x !== a) }) }))
  profile.identifiers.forEach((id, i) => chips.push({
    key: `id-${i}-${id.value}`, label: id.label || id.kind, value: id.value, sensitive: id.sensitive,
    remove: () => onChange({ ...profile, identifiers: profile.identifiers.filter((_, j) => j !== i) }),
  }))
  if (profile.situation) chips.push({ key: 'sit', label: 'Situation', value: profile.situation, sensitive: false, remove: () => onChange({ ...profile, situation: '' }) })

  return (
    <section className="card" aria-label="What I understood">
      <h2 className="m-0 mb-2 text-lg">What I understood</h2>
      <div className="flex flex-wrap gap-2" data-testid="profile-chips">
        {chips.length === 0 && <span className="muted">Nothing yet. Add context above, or just start listening.</span>}
        {chips.map(c => <ChipView key={c.key} c={c} />)}
      </div>
    </section>
  )
}
