import { useState } from 'react'
import type { Profile } from '../lib/types'
import { Icon, type IconName } from './Icons'

type Chip = { key: string; label: string; value: string; sensitive: boolean; icon: IconName; remove: () => void }

const ICON: Record<string, IconName> = {
  token: 'ticket', flight: 'plane', train: 'ticket', pnr: 'ticket', passport: 'lock', seat: 'ticket',
  gate: 'pin', platform: 'pin', counter: 'pin',
}

function ChipView({ c }: { c: Chip }) {
  const [shown, setShown] = useState(false)
  const masked = c.sensitive && !shown
  return (
    <span className="chip" data-testid="profile-chip">
      <span className="chip-icon"><Icon name={c.icon} size={15} stroke={2.3} /></span>
      <button aria-label={masked ? `Reveal ${c.label}` : `${c.label}: ${c.value}`}
        onClick={() => c.sensitive && setShown(s => !s)}>
        <span className="k">{c.label} </span>{masked ? '••••' : c.value}
      </button>
      <button className="x" aria-label={`Stop listening for ${c.label} ${masked ? '' : c.value}`.trim()} onClick={c.remove}>
        <Icon name="x" size={14} stroke={2.5} />
      </button>
    </span>
  )
}

/** "Listening for you about…": what Wispriya understood from your context. */
export function ProfileChips({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const chips: Chip[] = []
  if (profile.name) chips.push({ key: 'name', label: 'Name', value: profile.name, sensitive: false, icon: 'user', remove: () => onChange({ ...profile, name: null }) })
  profile.aliases.forEach(a => chips.push({ key: 'alias-' + a, label: 'Also', value: a, sensitive: false, icon: 'user', remove: () => onChange({ ...profile, aliases: profile.aliases.filter(x => x !== a) }) }))
  profile.identifiers.forEach((id, i) => chips.push({
    key: `id-${i}-${id.value}`, label: id.label || id.kind, value: id.value, sensitive: id.sensitive, icon: ICON[id.kind] || 'ticket',
    remove: () => onChange({ ...profile, identifiers: profile.identifiers.filter((_, j) => j !== i) }),
  }))
  if (profile.situation) chips.push({ key: 'sit', label: 'At', value: profile.situation, sensitive: false, icon: 'pin', remove: () => onChange({ ...profile, situation: '' }) })

  return (
    <section className="section" aria-label="Listening for you about">
      <div className="section-head">
        <h2 className="section-title">Listening for you about</h2>
        {chips.length > 0 && <span className="section-meta">{chips.length} {chips.length === 1 ? 'thing' : 'things'}</span>}
      </div>
      <div className="chips" data-testid="profile-chips">
        {chips.length === 0
          ? <p className="faint text-sm">Your name, and anything meant for everyone nearby. Add a token, flight or place above to catch more.</p>
          : chips.map(c => <ChipView key={c.key} c={c} />)}
      </div>
    </section>
  )
}
