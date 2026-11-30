// Fast-path templates (en, hi, pa; fallback en).

export function langOf(profile) {
  const l = String(profile?.language || 'en').toLowerCase().split(/[-_]/)[0];
  return ['en', 'hi', 'pa'].includes(l) ? l : 'en';
}

const PLACE = {
  en: {},
  hi: { bay: 'बे', gate: 'गेट', platform: 'प्लेटफॉर्म', counter: 'काउंटर', room: 'कमरा', desk: 'डेस्क', window: 'विंडो' },
  pa: { bay: 'ਬੇ', gate: 'ਗੇਟ', platform: 'ਪਲੇਟਫਾਰਮ', counter: 'ਕਾਊਂਟਰ', room: 'ਕਮਰਾ', desk: 'ਡੈਸਕ', window: 'ਵਿੰਡੋ' },
};
export const placeLabel = (kind, lang) => PLACE[lang]?.[kind] || kind;

/** "Token 46 was called." style sentence for a match. */
export function calledSentence(match, profile) {
  const l = langOf(profile);
  const v = match.value;
  const k = match.idKind;
  const T = {
    en: {
      name: `Someone called ${v}.`, token: `Token ${v} was called.`, flight: `Flight ${v} was announced.`,
      train: `Train ${v} was announced.`, passport: 'Your passport number was called.', pnr: 'Your PNR was called.',
      seat: `Seat ${v} was called.`, gate: `Gate ${v} was called.`, platform: `Platform ${v} was called.`,
      counter: `Counter ${v} was called.`, other: `${match.label || 'Identifier'} ${v} was called.`,
    },
    hi: {
      name: `किसी ने ${v} को पुकारा।`, token: `टोकन ${v} पुकारा गया।`, flight: `उड़ान ${v} के लिए घोषणा।`,
      train: `ट्रेन ${v} के लिए घोषणा।`, passport: 'आपका पासपोर्ट नंबर पुकारा गया।', pnr: 'आपका PNR पुकारा गया।',
      seat: `सीट ${v} पुकारी गई।`, gate: `गेट ${v} पुकारा गया।`, platform: `प्लेटफॉर्म ${v} के लिए घोषणा।`,
      counter: `काउंटर ${v} पुकारा गया।`, other: `${v} पुकारा गया।`,
    },
    pa: {
      name: `ਕਿਸੇ ਨੇ ${v} ਨੂੰ ਬੁਲਾਇਆ।`, token: `ਟੋਕਨ ${v} ਬੁਲਾਇਆ ਗਿਆ।`, flight: `ਫਲਾਈਟ ${v} ਲਈ ਐਲਾਨ।`,
      train: `ਰੇਲ ${v} ਲਈ ਐਲਾਨ।`, passport: 'ਤੁਹਾਡਾ ਪਾਸਪੋਰਟ ਨੰਬਰ ਬੁਲਾਇਆ ਗਿਆ।', pnr: 'ਤੁਹਾਡਾ PNR ਬੁਲਾਇਆ ਗਿਆ।',
      seat: `ਸੀਟ ${v} ਬੁਲਾਈ ਗਈ।`, gate: `ਗੇਟ ${v} ਬੁਲਾਇਆ ਗਿਆ।`, platform: `ਪਲੇਟਫਾਰਮ ${v} ਲਈ ਐਲਾਨ।`,
      counter: `ਕਾਊਂਟਰ ${v} ਬੁਲਾਇਆ ਗਿਆ।`, other: `${v} ਬੁਲਾਇਆ ਗਿਆ।`,
    },
  }[l];
  return T[k] || T.other;
}

const strip = (s) => s.replace(/[.।]$/, '');

/** One-line headline for the fast alert. */
export function fastHeadline(match, profile) {
  return strip(calledSentence(match, profile));
}

/** Lock-screen-safe text. */
export function lockText(headline, match, profile, sensitive) {
  if (!sensitive) return headline;
  const l = langOf(profile);
  const k = match?.idKind;
  if (k === 'passport') return strip(calledSentence({ idKind: 'passport', value: '' }, profile));
  const generic = {
    en: `Your ${(match?.label || 'ID').toLowerCase()} was called`,
    hi: `आपका ${match?.label || 'ID'} पुकारा गया`,
    pa: `ਤੁਹਾਡਾ ${match?.label || 'ID'} ਬੁਲਾਇਆ ਗਿਆ`,
  };
  return generic[l];
}

export function goTo(kind, value, profile) {
  const l = langOf(profile);
  const label = placeLabel(kind, l);
  if (l === 'hi') return `${label} ${value} पर जाएँ`;
  if (l === 'pa') return `${label} ${value} ਤੇ ਜਾਓ`;
  return `Go to ${kind} ${value}`;
}

/** Unclear field + message ("Token 46 was called. The bay number was unclear. Resend ..."). */
export function unclearFor(sentence, kind, profile) {
  const l = langOf(profile);
  const label = placeLabel(kind, l);
  let field;
  let message;
  if (l === 'hi') {
    field = `${label} नंबर`;
    message = `${sentence} ${field} स्पष्ट नहीं था। ${field} या पूरी घोषणा फिर भेजें।`;
  } else if (l === 'pa') {
    field = `${label} ਨੰਬਰ`;
    message = `${sentence} ${field} ਸਾਫ਼ ਨਹੀਂ ਸੀ। ${field} ਜਾਂ ਪੂਰਾ ਐਲਾਨ ਦੁਬਾਰਾ ਭੇਜੋ।`;
  } else {
    field = `${kind} number`;
    message = `${sentence} The ${field} was unclear. Resend the ${field} or the full announcement.`;
  }
  return { field, message };
}

export function joinHeadline(sentence, action, profile) {
  const s = strip(sentence);
  if (!action) return s;
  const l = langOf(profile);
  const a = l === 'en' ? action.charAt(0).toLowerCase() + action.slice(1) : action;
  return `${s} — ${strip(a)}`;
}

export function setupUnclearMessage(field, source, lang) {
  const src = source || '';
  if (lang === 'hi') return `${field}${src ? ` (${src})` : ''} स्पष्ट नहीं था। सिर्फ़ ${field} या पूरा संदेश फिर भेजें।`;
  if (lang === 'pa') return `${field}${src ? ` (${src})` : ''} ਸਾਫ਼ ਨਹੀਂ ਸੀ। ਸਿਰਫ਼ ${field} ਜਾਂ ਪੂਰਾ ਸੁਨੇਹਾ ਦੁਬਾਰਾ ਭੇਜੋ।`;
  return `The ${field}${src ? ` from ${src}` : ''} was unclear. Resend just the ${field} or send the whole message again.`;
}
