// Offline heuristic interpreter + offline setup (used with no LLM key or when the LLM fails).
import {
  findMatches, findPlace, findUnknownPlace, spelledToDigits, addressesOtherIdentifier, asciiDigits,
} from './matcher.js';
import {
  langOf, calledSentence, goTo, unclearFor, joinHeadline, setupUnclearMessage,
} from './templates.js';

const IRRELEVANT = { relevant: false, kind: 'direct', headline: '', action: '', matchedText: '', unclear: null, sensitive: false, identifier: null };

const DINNER = /dinner(?:['’]s| is)?\s+ready|खाना तैयार है|ਖਾਣਾ ਤਿਆਰ ਹੈ/iu;
const DELAY = /(?:delayed?(?:\s+(?:by|for))?\s*\d*\s*(?:minutes?|hours?|mins?)?|cancell?ed|now boarding|last call|final call|gate (?:changed|has changed)[^.,]*)/iu;
const STOP = new Set(['everyone', 'all', 'those', 'who', 'are', 'is', 'the', 'a', 'an', 'for', 'at', 'in', 'on', 'of', 'to', 'and', 'please', 'kindly', 'passengers', 'patients', 'people', 'waiting', 'going']);
const EMERGENCY = /\b(fire|evacuate|evacuation|emergency)\b/i;
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function decisionFromMatch(profile, m, text, { final }) {
  const place = findPlace(text);
  const unknown = place ? null : findUnknownPlace(text, final);
  const sentence = calledSentence(m, profile);
  let action = '';
  let unclear = null;
  let placeKind = null;
  if (place) {
    action = goTo(place.kind, place.value, profile);
    placeKind = place.kind;
  } else if (unknown) {
    unclear = unclearFor(sentence, unknown.kind, profile);
    placeKind = unknown.kind;
  } else if (DINNER.test(text)) {
    action = { en: 'Dinner is ready', hi: 'खाना तैयार है', pa: 'ਖਾਣਾ ਤਿਆਰ ਹੈ' }[langOf(profile)];
  } else {
    const d = DELAY.exec(text);
    if (d) action = d[0].trim();
    else if (final && m.kind === 'direct') {
      const tail = text.replace(new RegExp(`^\\s*${reEsc(m.value)}[\\s,;:]+`, 'iu'), '').trim();
      if (tail && tail !== text.trim()) action = tail.replace(/[.!]+$/, '');
    }
  }
  const sensitive = m.sensitive || m.idKind === 'passport';
  return {
    relevant: true,
    kind: m.kind,
    headline: joinHeadline(sentence, unclear ? '' : action, profile),
    action,
    matchedText: text,
    unclear,
    sensitive,
    identifier: m.value,
    _match: m,
    _placeKind: placeKind,
  };
}

function broadDecision(profile, text, final) {
  const situation = `${profile?.situation || ''} ${(profile?.identifiers || []).filter((i) => i.kind === 'other').map((i) => i.value).join(' ')}`.toLowerCase();
  if (!situation.trim()) return null;
  const t = text;
  const place = findPlace(t);
  const unknown = place ? null : findUnknownPlace(t, final);
  const lang = langOf(profile);
  if (EMERGENCY.test(t) && /\b(everyone|all|passengers)\b/i.test(t)) {
    const action = t.replace(/^[^,.]*[,.]\s*/, '').trim() || t;
    return { relevant: true, kind: 'broad', headline: `Emergency announcement — ${action}`.slice(0, 140), action, matchedText: t, unclear: null, sensitive: false, identifier: null };
  }
  const aud = /\b(?:everyone|all|those|passengers|patients|people|anyone)\s+(?:who\s+(?:are|is)\s+)?(?:waiting\s+for|waiting\s+to|going\s+to|for|travell?ing\s+to|boarding|with)\s+(.+?)(?=[,.;:!]|\s+(?:please|kindly|should|may|must|move|proceed|go|report|come)\b|$)/i.exec(t);
  const phrase = aud ? aud[1].trim() : '';
  const blood = /blood\s+(?:sample\s+)?(?:collection|draw|test)|खून का नमूना|रक्त|ਖੂਨ ਦਾ ਨਮੂਨਾ|ਲਹੂ/iu;
  let applies = false;
  let label = phrase;
  if (blood.test(t) && blood.test(situation)) {
    applies = true;
    label = { en: 'Blood collection', hi: 'खून का नमूना', pa: 'ਖੂਨ ਦਾ ਨਮੂਨਾ' }[lang];
  } else if (phrase) {
    const words = phrase.toLowerCase().split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
    applies = words.length > 0 && words.every((w) => situation.includes(w.replace(/s$/, '')));
    label = phrase.charAt(0).toUpperCase() + phrase.slice(1);
  }
  if (!applies || (!place && !unknown)) return null;
  const action = place ? goTo(place.kind, place.value, profile) : '';
  const unclear = unknown ? unclearFor(`${label}.`, unknown.kind, profile) : null;
  return {
    relevant: true, kind: 'broad', headline: joinHeadline(label, action, profile), action, matchedText: t,
    unclear, sensitive: false, identifier: null, _placeKind: place?.kind || unknown?.kind || null,
  };
}

/**
 * interpret(profile, text, {final=true, open}) -> decision
 * open: { match, placeKind } of a recent alert with a missing detail (resent / follow-up fragments).
 */
export function interpret(profile, text, { final = true, open = null } = {}) {
  const t = String(text || '').trim();
  if (!t) return IRRELEVANT;
  const matches = findMatches(profile, t);
  if (matches.length) {
    const m = matches.find((x) => x.kind === 'identifier') || matches[0];
    return decisionFromMatch(profile, m, t, { final });
  }
  if (open?.placeKind) {
    const heard = findPlace(t);
    const bare = /^\s*(\d{1,5}[a-z]?)\s*[.!]?\s*$/i.exec(spelledToDigits(t));
    const value = heard && heard.kind === open.placeKind ? heard.value : bare ? bare[1].toLowerCase() : null;
    if (value && !addressesOtherIdentifier(profile, t)) {
      return { ...decisionFromMatch(profile, open.match, `${open.match.value} ${open.placeKind} ${value}`, { final: true }), matchedText: t };
    }
  }
  return broadDecision(profile, t, final) || IRRELEVANT;
}

// ---------------- offline setup ----------------

const NAME_STOP = new Set(['token', 'flight', 'train', 'and', 'waiting', 'here', 'at', 'going', 'flying', 'travelling', 'traveling', 'in', 'on', 'a', 'the', 'for', 'hoon', 'hun', 'hu', 'hai', 'from', 'to', 'with', 'my', 'is', 'am']);
const NAME_NOT = new Set(['waiting', 'here', 'at', 'going', 'flying', 'travelling', 'traveling', 'in', 'on', 'a', 'the', 'looking', 'trying', 'not', 'ready', 'fine', 'sorry']);

function captureName(text) {
  const re = /(?:my name is|my name's|name is|i am|i['’]m|this is|mera naam|मेरा नाम|ਮੇਰਾ ਨਾਮ|main|मैं|मै)\s+([\p{L}\p{M}][\p{L}\p{M}'-]*(?:\s+[\p{L}\p{M}][\p{L}\p{M}'-]*){0,2})/giu;
  let m;
  while ((m = re.exec(text))) {
    const words = m[1].split(/\s+/);
    if (NAME_NOT.has(words[0].toLowerCase())) continue;
    const keep = [];
    for (const w of words) {
      if (NAME_STOP.has(w.toLowerCase()) || ['है', 'हूँ', 'हूं', 'ਹੈ', 'ਹਾਂ'].includes(w)) break;
      keep.push(w);
    }
    if (keep.length) return keep.join(' ');
  }
  return null;
}

const SINGLE = new Set(['token', 'flight', 'train', 'passport', 'pnr']);
const LABEL = { token: 'Token', flight: 'Flight', train: 'Train', passport: 'Passport', pnr: 'PNR', seat: 'Seat' };
const canonEq = (a, b) => a.replace(/[\s-]/g, '').toUpperCase() === b.replace(/[\s-]/g, '').toUpperCase();

export function extractIdentifiers(text) {
  const t = asciiDigits(text);
  const out = [];
  const add = (kind, value, sensitive = false) => value && out.push({ kind, value: value.trim(), label: LABEL[kind] || kind, sensitive });
  let m;
  if ((m = /(?:token|टोकन|ਟੋਕਨ)(?:\s+(?:number|no\.?|नंबर|ਨੰਬਰ))?\s*[:#-]?\s*(?:is\s+)?(\d{1,6})(?![\p{L}\p{N}])/iu.exec(t))) add('token', m[1]);
  if ((m = /(?:train|ट्रेन|ਰੇਲ)(?:\s+(?:number|no\.?|नंबर|ਨੰਬਰ))?\s*[:#-]?\s*(?:is\s+)?(\d{4,6})(?![\p{L}\p{N}])/iu.exec(t))) add('train', m[1]);
  if ((m = /(?:passport|पासपोर्ट|ਪਾਸਪੋਰਟ)(?:\s+(?:number|no\.?|नंबर|ਨੰਬਰ))?\s*[:#-]?\s*(?:is\s+)?((?=[A-Z0-9]*\d)[A-Z0-9]{6,9})(?![\p{L}\p{N}])/iu.exec(t))) add('passport', m[1].toUpperCase(), true);
  if ((m = /\bpnr(?:\s+(?:number|no\.?))?\s*[:#-]?\s*(?:is\s+)?(\d{10})\b/iu.exec(t))) add('pnr', m[1], true);
  if ((m = /\bseat\s*(?:number|no\.?)?\s*[:#-]?\s*(\d{1,2}\s?[A-F])\b/iu.exec(t))) add('seat', m[1].replace(/\s/g, '').toUpperCase());
  let f = /(?:flight|फ़्लाइट|फ्लाइट|ਫਲਾਈਟ|उड़ान)(?:\s+(?:number|no\.?))?\s*[:#-]?\s*(?:is\s+)?((?:[A-Za-z][A-Za-z0-9]|[0-9][A-Za-z])[- ]?\d{2,4}[A-Za-z]?)(?![\p{L}\p{N}])/iu.exec(t);
  if (!f) f = /(?<![\p{L}\p{N}])((?:[A-Z][A-Z0-9]|[0-9][A-Z])[- ]?\d{2,4}[A-Z]?)(?![\p{L}\p{N}])/u.exec(t);
  if (f && !out.some((o) => o.kind === 'passport' && canonEq(o.value, f[1]))) {
    add('flight', f[1].toUpperCase().replace(/^([A-Z0-9]{2})[- ]?(\d)/, '$1 $2'));
  }
  return out;
}

const SITUATION = /waiting for|here for|blood|appointment|hospital|airport|station|boarding|queue|collection|counter|clinic|flying|travell?ing|going to|at the/i;
const HINGLISH = /\b(main|mera|meri|hoon|hun|hai|kya|nahi|mujhe|aap|abhi|ke liye|intezaar|ka|ki)\b/i;

export function offlineSetup(prev, text, { language, dictated = false, source = '', hasImage = false } = {}) {
  const base = prev || {};
  const t = String(text || '').trim();
  const profile = {
    name: base.name || null,
    aliases: [...(base.aliases || [])],
    identifiers: [...(base.identifiers || [])],
    situation: base.situation || '',
    language: language || base.language || 'en',
    languageStyle: base.languageStyle || '',
    unclear: [],
  };
  const name = captureName(t);
  if (name) profile.name = name;
  for (const id of extractIdentifiers(t)) {
    const idx = profile.identifiers.findIndex((x) => x.kind === id.kind && (SINGLE.has(id.kind) || canonEq(x.value, id.value)));
    if (idx >= 0) profile.identifiers[idx] = id; else profile.identifiers.push(id);
  }
  if (t && SITUATION.test(t) && t.length <= 300 && !profile.situation.includes(t)) {
    profile.situation = profile.situation ? `${profile.situation}; ${t}` : t;
  }
  if (!language) {
    if (/[਀-੿]/.test(t)) profile.language = 'pa';
    else if (/[ऀ-ॿ]/.test(t)) profile.language = 'hi';
  }
  if (!profile.languageStyle) {
    if (HINGLISH.test(t) && /[A-Za-z]/.test(t)) profile.languageStyle = 'Hinglish, Latin script';
    else profile.languageStyle = { en: 'English', hi: 'Hindi, Devanagari script', pa: 'Punjabi, Gurmukhi script' }[langOf(profile)] || profile.language;
  }
  const lang = langOf(profile);
  const hasFlight = profile.identifiers.some((i) => i.kind === 'flight');
  if (hasImage && !t && !hasFlight) {
    profile.unclear.push({ field: 'ticket photo', message: 'The ticket photo could not be read. Resend the flight number or take another photo.' });
  } else if (/\b(flight|boarding pass)\b|फ़्लाइट|फ्लाइट|ਫਲਾਈਟ|ਉਡਾਣ/iu.test(t) && !hasFlight) {
    profile.unclear.push({ field: 'flight number', message: setupUnclearMessage('flight number', dictated ? source : '', lang) });
  }
  return profile;
}
