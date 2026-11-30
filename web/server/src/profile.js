import { canon } from './matcher.js';

const KINDS = ['name', 'token', 'flight', 'train', 'pnr', 'passport', 'seat', 'gate', 'platform', 'counter', 'other'];
const SENSITIVE = new Set(['passport', 'pnr']);
const SINGLE = new Set(['token', 'flight', 'train', 'passport', 'pnr']);
const LABELS = { token: 'Token', flight: 'Flight', train: 'Train', pnr: 'PNR', passport: 'Passport', seat: 'Seat', gate: 'Gate', platform: 'Platform', counter: 'Counter', other: 'Other' };

const MAX_NOTES = 8;
const MAX_NOTE = 300;
const MAX_CONTEXT = 800;

const str = (v) => (v === null || v === undefined ? '' : String(v).trim());

export function normalizeIdentifier(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const value = str(raw.value);
  if (!value) return null;
  let kind = str(raw.kind).toLowerCase();
  if (!KINDS.includes(kind)) kind = 'other';
  return {
    kind,
    value,
    label: str(raw.label) || LABELS[kind],
    sensitive: SENSITIVE.has(kind) || Boolean(raw.sensitive),
  };
}

export function normalizeProfile(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  let name = str(r.name) || null;
  const identifiers = [];
  const src = Array.isArray(r.identifiers) ? r.identifiers : [];
  for (const x of src) {
    const id = normalizeIdentifier(x);
    if (!id) continue;
    if (id.kind === 'name') { name = name || id.value; continue; }
    identifiers.push(id);
  }
  const unclear = (Array.isArray(r.unclear) ? r.unclear : [])
    .filter((u) => u && str(u.message))
    .map((u) => ({ field: str(u.field) || 'detail', message: str(u.message) }));
  return {
    name,
    aliases: (Array.isArray(r.aliases) ? r.aliases : []).map(str).filter(Boolean),
    identifiers,
    situation: str(r.situation),
    language: str(r.language) || 'en',
    languageStyle: str(r.languageStyle),
    // the user's own words (typed or dictated), newest last, so the live agent sees more than the chips
    notes: (Array.isArray(r.notes) ? r.notes : []).map(str).filter(Boolean).map((x) => x.slice(0, MAX_NOTE)).slice(-MAX_NOTES),
    // setup agent's fuller picture: destination, times, companions, what they asked to be told about
    context: str(r.context).slice(0, MAX_CONTEXT),
    unclear,
  };
}

/** Merge a freshly understood profile into the previous one, keeping what was already understood. */
export function mergeProfile(prev, next) {
  const p = normalizeProfile(prev);
  const n = normalizeProfile(next);
  const out = { ...p };
  out.name = n.name || p.name;
  const aliasSeen = new Set(p.aliases.map(canon));
  out.aliases = [...p.aliases];
  for (const a of n.aliases) if (!aliasSeen.has(canon(a)) && canon(a) !== canon(out.name)) { out.aliases.push(a); aliasSeen.add(canon(a)); }
  out.identifiers = [...p.identifiers];
  for (const id of n.identifiers) {
    const i = out.identifiers.findIndex((x) => x.kind === id.kind && (SINGLE.has(id.kind) || canon(x.value) === canon(id.value)));
    if (i >= 0) out.identifiers[i] = id; else out.identifiers.push(id);
  }
  out.situation = n.situation || p.situation;
  out.language = n.language || p.language;
  out.languageStyle = n.languageStyle || p.languageStyle;
  out.context = n.context || p.context;
  out.notes = [...p.notes];
  for (const t of n.notes) if (!out.notes.includes(t)) out.notes.push(t);
  out.notes = out.notes.slice(-MAX_NOTES);
  // previous unclear items stay until their detail is present
  const resolved = (u) => out.identifiers.some((i) => u.field.toLowerCase().includes(i.kind));
  const merged = [...n.unclear.filter((u) => !resolved(u)), ...p.unclear.filter((u) => !resolved(u))];
  const seen = new Set();
  out.unclear = merged.filter((u) => (seen.has(u.field) ? false : seen.add(u.field)));
  return out;
}
