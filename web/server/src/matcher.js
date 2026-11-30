// Code matcher: normalises transcripts (spelled numbers, native digits) and matches
// profile names/aliases/identifiers. No LLM involved.

const DIGIT_ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66];

export function asciiDigits(s) {
  let out = '';
  for (const ch of String(s ?? '').normalize('NFKC')) {
    const cp = ch.codePointAt(0);
    const z = DIGIT_ZEROS.find((zero) => cp >= zero && cp < zero + 10);
    out += z !== undefined ? String(cp - z) : ch;
  }
  return out;
}

const EN_UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const EN_TEENS = {
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

const HI_DEV = (
  'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ' +
  'ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस ' +
  'इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस ' +
  'इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस ' +
  'इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास ' +
  'इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ ' +
  'इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर ' +
  'इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी ' +
  'इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे ' +
  'इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे सौ'
).split(' ');

const HI_ROMAN = (
  'shunya ek do teen char paanch chhe saat aath nau das gyarah barah terah chaudah pandrah solah satrah atharah unnis bees'
).split(' ');
const HI_ROMAN_EXTRA = {
  tees: 30, chalis: 40, chaalis: 40, pachas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90, sau: 100,
  panch: 5, paanch: 5, chhah: 6, chhe: 6, chheh: 6, shoonya: 0,
};

const HI = new Map();
HI_DEV.forEach((w, i) => HI.set(w, i));
HI_ROMAN.forEach((w, i) => HI.set(w, i));
for (const [w, v] of Object.entries(HI_ROMAN_EXTRA)) HI.set(w, v);
// Alternate spellings
HI.set('पांच', 5); HI.set('छः', 6); HI.set('छे', 6); HI.set('शुन्य', 0); HI.set('ज़ीरो', 0); HI.set('जीरो', 0);

const SEP_OK = /^[\s-]+$/;

function enKind(w) {
  if (w in EN_UNITS) return 'unit';
  if (w in EN_TEENS) return 'teen';
  if (w in EN_TENS) return 'tens';
  if (w === 'hundred') return 'hundred';
  if (w === 'double' || w === 'triple') return 'mult';
  return null;
}

// Parse a run of English number words into a digit string.
function parseEnRun(words) {
  const parts = [];
  let cur = null;
  let mult = 1;
  const flush = () => {
    if (cur !== null) parts.push(String(cur));
    cur = null;
  };
  const pushDigit = (n) => {
    // apply double/triple
    parts.push(String(n).repeat(mult));
    mult = 1;
  };
  for (const w of words) {
    if (w === 'and') continue;
    const k = enKind(w);
    if (k === 'mult') { flush(); mult = w === 'double' ? 2 : 3; continue; }
    if (k === 'unit') {
      const n = EN_UNITS[w];
      if (n === 0) { flush(); parts.push('0'.repeat(mult)); mult = 1; }
      else if (cur !== null && n > 0 && (cur % 100 === 0 || (cur % 100 >= 20 && cur % 10 === 0)) && mult === 1) cur += n;
      else { flush(); if (mult > 1) pushDigit(n); else cur = n; }
    } else if (k === 'teen') {
      if (cur !== null && cur % 100 === 0 && cur > 0) cur += EN_TEENS[w];
      else { flush(); cur = EN_TEENS[w]; }
    } else if (k === 'tens') {
      if (cur !== null && cur % 100 === 0 && cur > 0) cur += EN_TENS[w];
      else { flush(); cur = EN_TENS[w]; }
    } else if (k === 'hundred') {
      cur = cur !== null && cur > 0 && cur < 10 ? cur * 100 : 100;
    }
  }
  flush();
  return parts.join('');
}

function parseHiRun(words) {
  const vals = words.map((w) => HI.get(w));
  const out = [];
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i];
    if (v >= 1 && v <= 9 && vals[i + 1] === 100) {
      let n = v * 100;
      i++;
      if (vals[i + 1] !== undefined && vals[i + 1] < 100 && vals[i + 1] > 0) { n += vals[i + 1]; i++; }
      out.push(String(n));
    } else out.push(String(v));
  }
  // all single digits spoken one by one -> concatenate; otherwise values are whole numbers
  return out.join('');
}

/** Replace spelled English/Hindi numbers by digits, convert native digits. Lowercases. */
export function spelledToDigits(text) {
  const t = asciiDigits(text).toLowerCase();
  const parts = t.split(/([^\p{L}\p{M}\p{N}]+)/u); // word, sep, word, ...
  const out = [];
  let i = 0;
  while (i < parts.length) {
    const w = parts[i];
    if (i % 2 === 1 || !w) { out.push(w); i++; continue; }
    const kind = enKind(w) ? 'en' : HI.has(w) ? 'hi' : null;
    if (!kind) { out.push(w); i++; continue; }
    const run = [w];
    let j = i + 2;
    while (j < parts.length && SEP_OK.test(parts[j - 1] ?? '')) {
      const nw = parts[j];
      if (kind === 'en') {
        if (nw && enKind(nw)) { run.push(nw); j += 2; continue; }
        if (nw === 'and' && parts[j + 2] && enKind(parts[j + 2]) && SEP_OK.test(parts[j + 1] ?? '') && run.includes('hundred')) {
          run.push('and'); j += 2; continue;
        }
      } else if (nw && HI.has(nw)) { run.push(nw); j += 2; continue; }
      break;
    }
    const ambiguous = run.length === 1 && (w === 'do' || w === 'double' || w === 'triple');
    const onlyMods = kind === 'en' && run.every((x) => x === 'double' || x === 'triple' || x === 'and');
    if (ambiguous || onlyMods) { out.push(w); i++; continue; }
    out.push(kind === 'en' ? parseEnRun(run) : parseHiRun(run));
    i += 2 * run.length - 1;
  }
  return out.join('');
}

/** Normalised text for matching: digits, lowercase, punctuation to single spaces. */
export function normalizeText(text) {
  return spelledToDigits(text)
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

/** Compact canonical form of an identifier value: lowercase alnum only. */
export function canon(value) {
  return asciiDigits(String(value ?? '')).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const LABELS = {
  token: ['token', 'tokens', 'number', 'no', 'टोकन', 'ਟੋਕਨ', 'नंबर', 'नम्बर', 'ਨੰਬਰ'],
  seat: ['seat', 'सीट', 'ਸੀਟ'],
  gate: ['gate', 'गेट', 'ਗੇਟ'],
  platform: ['platform', 'प्लेटफॉर्म', 'प्लेटफार्म', 'ਪਲੇਟਫਾਰਮ'],
  counter: ['counter', 'काउंटर', 'काउण्टर', 'ਕਾਊਂਟਰ'],
};
const LABEL_FILLER = '(?:number|no|नंबर|नम्बर|ਨੰਬਰ|is)';

const BOUND_L = '(?<![\\p{L}\\p{M}\\p{N}])';
const BOUND_R = '(?![\\p{L}\\p{M}\\p{N}])';

function valueRegex(value, spaced) {
  const norm = normalizeText(value);
  if (!norm) return null;
  const words = norm.split(' ');
  const body = spaced
    ? [...words.join('')].map(esc).join('\\s*')
    : words.map(esc).join('\\s+');
  return body;
}

function hasLabelBefore(norm, startIdx, kind) {
  const labels = LABELS[kind];
  if (!labels) return true;
  const before = norm.slice(0, startIdx).trimEnd();
  if (before === '' && kind === 'token') return true; // "46, please come to counter"
  const re = new RegExp(`(?:${labels.map(esc).join('|')})(?:\\s+${LABEL_FILLER})?$`, 'u');
  return re.test(before);
}

/**
 * Find profile name/alias/identifier hits in text.
 * Returns [{ kind: 'direct'|'identifier', idKind, value, label, sensitive, index }]
 */
export function findMatches(profile, text) {
  const norm = normalizeText(text).replace(/(\p{L})(\d)/gu, '$1 $2').replace(/(\d)(\p{L})/gu, '$1 $2');
  if (!norm) return [];
  const hits = [];
  const seen = new Set();
  const push = (h) => {
    const k = `${h.kind}|${canon(h.value)}`;
    if (seen.has(k)) return;
    seen.add(k);
    hits.push(h);
  };
  const names = [];
  if (profile?.name) names.push(profile.name);
  for (const a of profile?.aliases || []) if (a) names.push(a);
  for (const n of names) {
    const body = valueRegex(n, false);
    if (!body) continue;
    const m = new RegExp(`${BOUND_L}${body}${BOUND_R}`, 'iu').exec(norm);
    if (m) push({ kind: 'direct', idKind: 'name', value: profile.name || n, label: 'Name', sensitive: false, index: m.index });
  }
  for (const id of profile?.identifiers || []) {
    if (!id || !id.value) continue;
    const isDigits = /^\d+$/.test(canon(id.value));
    const body = valueRegex(id.value, !isDigits);
    if (!body) continue;
    const re = new RegExp(`${BOUND_L}${body}${BOUND_R}`, 'giu');
    let m;
    while ((m = re.exec(norm))) {
      if (isDigits && LABELS[id.kind] && !hasLabelBefore(norm, m.index, id.kind)) continue;
      // bare digits for other numeric kinds need a label or be long enough to be unique
      if (isDigits && !LABELS[id.kind] && canon(id.value).length < 3 && id.kind === 'other') continue;
      push({ kind: 'identifier', idKind: id.kind, value: id.value, label: id.label || id.kind, sensitive: Boolean(id.sensitive), index: m.index });
      break;
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}

/** Places (bay/gate/counter...) in text. Returns {kind,value}|null. */
const PLACE_WORDS =
  'bay|gate|platform|counter|desk|room|window|काउंटर|काउण्टर|प्लेटफॉर्म|प्लेटफार्म|गेट|बे|ਕਾਊਂਟਰ|ਪਲੇਟਫਾਰਮ|ਗੇਟ|ਬੇ';
const PLACE_RE = new RegExp(
  `${BOUND_L}(${PLACE_WORDS})(?:\\s+(?:number|no|ਨੰਬਰ|नंबर))?\\s*[:#-]?\\s*(\\d{1,5}[a-z]?)${BOUND_R}`,
  'iu',
);
const UNKNOWN_PLACE_RE = new RegExp(
  `${BOUND_L}(${PLACE_WORDS})(?=\\s*(?:number\\s*)?(?:[\\[(?.…]|\\*|<|$))`,
  'iu',
);

export function placeKind(word) {
  const w = word.toLowerCase();
  if (['काउंटर', 'काउण्टर', 'ਕਾਊਂਟਰ'].includes(w)) return 'counter';
  if (['प्लेटफॉर्म', 'प्लेटफार्म', 'ਪਲੇਟਫਾਰਮ'].includes(w)) return 'platform';
  if (['गेट', 'ਗੇਟ'].includes(w)) return 'gate';
  if (['बे', 'ਬੇ'].includes(w)) return 'bay';
  return w;
}

export function findPlace(text) {
  const m = PLACE_RE.exec(spelledToDigits(text));
  return m ? { kind: placeKind(m[1]), value: m[2].toLowerCase() } : null;
}

/** A place word with its number missing/garbled, e.g. "bay ... [inaudible]". endIsUnknown: treat trailing word as unknown (final only). */
export function findUnknownPlace(text, endIsUnknown = true) {
  let t = spelledToDigits(text);
  if (!endIsUnknown) t = t.replace(/\s*$/, ' x'); // trailing place word is just an unfinished partial
  const m = UNKNOWN_PLACE_RE.exec(t);
  if (!m) return null;
  // a place word followed by a number elsewhere is not unknown
  if (PLACE_RE.test(t) && findPlace(t)?.kind === placeKind(m[1])) return null;
  return { kind: placeKind(m[1]) };
}

/** Does the text address a different identifier of a kind the profile has? (e.g. "Token 47" when ours is 46). */
export function addressesOtherIdentifier(profile, text) {
  const t = spelledToDigits(text);
  const checks = [
    ['token', /(?:token|टोकन|ਟੋਕਨ)(?:\s+(?:number|no|नंबर|ਨੰਬਰ))?\s*[:#-]?\s*(\d{1,9})/giu],
    ['train', /(?:train|ट्रेन|ਰੇਲ)(?:\s+(?:number|no|नंबर|ਨੰਬਰ))?\s*[:#-]?\s*(\d{3,6})/giu],
  ];
  for (const [kind, re] of checks) {
    const mine = (profile?.identifiers || []).filter((i) => i.kind === kind).map((i) => canon(i.value));
    let m;
    let saw = false;
    let ok = false;
    while ((m = re.exec(t))) {
      saw = true;
      if (mine.includes(canon(m[1]))) ok = true;
    }
    if (saw && !ok) return true;
  }
  return false;
}

export const CANDIDATE_CUE =
  /\b(passengers?|please|counter|gate|platform|token|everyone|attention|announcement|kindly|boarding|flight|train|calling|called)\b|कृपया|यात्री|ਕਿਰਪਾ|ਯਾਤਰੀ|टोकन|ਟੋਕਨ|ध्यान|ਧਿਆਨ/iu;
