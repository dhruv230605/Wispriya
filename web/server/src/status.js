// Status agent: polls "approved sources" for the user's flight/train identifiers.
import { canon } from './matcher.js';

export function mockStatus(kind, identifier) {
  const id = canon(identifier);
  if (kind === 'flight' && id === 'ai202') {
    return { identifier: 'AI 202', message: 'Flight AI 202: gate changed to 12', action: 'Go to gate 12' };
  }
  if (kind === 'train' && id === '12951') {
    return { identifier: '12951', message: 'Train 12951 is running 15 minutes late', action: 'Wait at platform 4' };
  }
  return null;
}

export function matchingSources(cfg, profile) {
  const out = [];
  for (const src of cfg.statusSources || []) {
    if (!src || !['flight', 'train'].includes(src.kind) || !src.url) continue;
    if ((profile.identifiers || []).some((i) => i.kind === src.kind && canon(i.value) === canon(src.identifier))) out.push(src);
  }
  return out;
}

/** Fetch one source; resolves to {message, action, identifier} or null. */
export async function fetchStatus(cfg, src, profile) {
  try {
    const headers = { Accept: 'application/json', 'Accept-Language': profile.language || 'en' };
    if (cfg.demoPin && src.url.startsWith(cfg.selfBase)) headers['x-wispriya-pin'] = cfg.demoPin;
    const res = await fetch(src.url, { headers, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const j = await res.json();
    if (canon(j.identifier) !== canon(src.identifier)) return null;
    const message = String(j.message ?? '').trim();
    if (!message) return null;
    return { identifier: String(j.identifier), message, action: String(j.action ?? '').trim() };
  } catch {
    return null;
  }
}
