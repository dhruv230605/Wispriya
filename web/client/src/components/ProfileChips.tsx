import { useState } from 'react'
import type { Profile } from '../lib/types'
import { Icon, type IconName } from './Icons'
import { useT, type Key } from '../lib/i18n'

type Chip = { key: string; label: string; value: string; sensitive: boolean; icon: IconName; remove: () => void }

const KINDS = new Set(['kind_token','kind_flight','kind_train','kind_pnr','kind_passport','kind_seat','kind_gate','kind_platform','kind_counter','kind_other'])
const ICON: Record<string, IconName> = {
  token: 'ticket', flight: 'plane', train: 'ticket', pnr: 'ticket', passport: 'lock', seat: 'ticket',
  gate: 'pin', platform: 'pin', counter: 'pin',
}

function ChipView({ c }: { c: Chip }) {
  const t = useT()
  const [shown, setShown] = useState(false)
  const masked = c.sensitive && !shown
  return (
    <span className="chip" data-testid="profile-chip">
      <span className="chip-icon"><Icon name={c.icon} size={15} stroke={2.3} /></span>
      <button aria-label={masked ? `Reveal ${c.label}` : `${c.label}: ${c.value}`}
        onClick={() => c.sensitive && setShown(s => !s)}>
        <span className="k">{c.label} </span>{masked ? '••••' : c.value}
      </button>
      <button className="x" aria-label={`${t('remove')} ${c.label} ${masked ? '' : c.value}`.trim()} onClick={c.remove}>
        <Icon name="x" size={14} stroke={2.5} />
      </button>
    </span>
  )
}

/** "Listening for you about…": what Wispriya understood from your context. */
export function ProfileChips({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const t = useT()
  const kindLabel = (k: string, fallback: string) => KINDS.has('kind_' + k) ? t(('kind_' + k) as Key) : fallback
  const chips: Chip[] = []
  // removing a chip also forgets the user's own words that mention it, so the live agent stops using it
  const forget = (p: Profile, value: string) => {
    const v = value.toLowerCase()
    return { ...p, notes: (p.notes || []).filter(n => !n.toLowerCase().includes(v)) }
  }
  if (profile.name) chips.push({ key: 'name', label: t('chipName'), value: profile.name, sensitive: false, icon: 'user', remove: () => onChange({ ...forget(profile, profile.name!), name: null }) })
  profile.aliases.forEach(a => chips.push({ key: 'alias-' + a, label: t('chipAlso'), value: a, sensitive: false, icon: 'user', remove: () => onChange({ ...forget(profile, a), aliases: profile.aliases.filter(x => x !== a) }) }))
  profile.identifiers.forEach((id, i) => chips.push({
    key: `id-${i}-${id.value}`, label: kindLabel(id.kind, id.label || id.kind), value: id.value, sensitive: id.sensitive, icon: ICON[id.kind] || 'ticket',
    remove: () => onChange({ ...forget(profile, id.value), identifiers: profile.identifiers.filter((_, j) => j !== i) }),
  }))
  if (profile.situation) chips.push({ key: 'sit', label: t('chipAt'), value: profile.situation, sensitive: false, icon: 'pin', remove: () => onChange({ ...profile, situation: '', context: '', notes: [] }) })

  return (
    <section className="section" aria-label={t('forTitle')}>
      <div className="section-head">
        <h2 className="section-title">{t('forTitle')}</h2>
        {chips.length > 0 && <span className="section-meta">{chips.length === 1 ? t('thingOne') : t('thingMany', chips.length)}</span>}
      </div>
      <div className="chips" data-testid="profile-chips">
        {chips.length === 0
          ? <p className="faint text-sm">{t('forEmpty')}</p>
          : chips.map(c => <ChipView key={c.key} c={c} />)}
      </div>
    </section>
  )
}
