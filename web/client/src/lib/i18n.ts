import { createContext, useContext } from 'react'
import type { Profile } from './types'
import { TRANSLATIONS } from './translations'

/** Every visible UI string. `{n}` is replaced at runtime. */
export const en = {
  idle: 'Idle', live: 'Live', connecting: 'Connecting', ok: 'OK',
  tabListen: 'Listen', tabHistory: 'History', tabSettings: 'Settings',

  hello: 'Hello', headlineA: "I'll catch anything", headlineB: 'meant for you.',
  orbIdle: 'Tap the orb to listen', orbLive: 'Listening for you',
  orbIdleSub: 'Works in the background, even on a call.', orbLiveSub: "Your phone buzzes the moment it's about you.",
  orbConnecting: 'Connecting…', startListening: 'Start listening', stopListening: 'Stop listening',

  tellTitle: "What should I listen for?", optional: 'Optional', understanding: 'Understanding…',
  tellPlaceholder: "Your name, token or flight no.", speakingNow: 'Listening… tap to finish',
  snapTicket: 'Snap a ticket or boarding pass', speakInstead: 'Speak instead of typing', finishSpeaking: 'Finish speaking', save: 'Save',

  forTitle: "I'll listen for", thingOne: '1 thing', thingMany: '{n} things',
  forEmpty: 'Your name, and anything meant for everyone nearby. Add a token, flight or place above to catch more.',
  chipName: 'Name', chipAlso: 'Also', chipAt: 'At', remove: 'Stop listening for',
  kind_token: 'Token', kind_flight: 'Flight', kind_train: 'Train', kind_pnr: 'PNR', kind_passport: 'Passport',
  kind_seat: 'Seat', kind_gate: 'Gate', kind_platform: 'Platform', kind_counter: 'Counter', kind_other: 'Detail',

  heardTitle: 'Heard around you', neverStored: 'Audio is never stored',
  heardEmpty: "Announcements and voices will show here as they're heard.",

  demoTitle: 'Try a demo', noMic: 'No mic needed',
  demoDirect: 'Someone calls my name', demoDirectSub: '“Rahul, dinner’s ready”',
  demoBroad: 'Announcement for a group', demoBroadSub: 'Blood collection queue',
  demoNoisy: 'Noisy call, one detail lost', demoNoisySub: 'Token 46, bay unclear',

  alertDirect: 'Someone is calling you', alertIdentifier: 'Your number was called', alertBroad: 'This applies to you',
  alertStatus: 'Travel update', alertUnclear: 'One detail was unclear',
  showNumber: 'Show number', hideNumber: 'Hide number', typeMissing: 'Type the missing detail…',
  dismissAlert: 'Dismiss alert', send: 'Send', resendPlaceholder: 'Resend just that detail…',

  histKicker: 'Everything that buzzed', histTitle: 'History', histEmpty: 'Nothing yet',
  histEmptySub: 'Alerts land here so you can replay them later.', replay: 'Replay alert',

  setKicker: 'Make it yours', setTitle: 'Settings', grpAlerts: 'Alerts',
  alertLang: 'Language', alertLangSub: 'Auto follows the language you speak to me in', auto: 'Auto',
  vibration: 'Vibration', vibrationSub: "Buzz the moment it's about you",
  spoken: 'Spoken alerts', spokenSub: 'Reads alerts into your earbuds',
  speed: 'Show speed', speedSub: 'Time from words spoken to buzz',
  grpDisplay: 'Display', dark: 'Dark mode', contrast: 'High contrast', contrastSub: 'Bold black, white and yellow',
  large: 'Large text', grpAccess: 'Access', pin: 'Access PIN',
  connected: 'Connected', notConnected: 'Not connected', connectHint: 'Starts when you listen or try a demo',
}
export type Strings = typeof en
export type Key = keyof Strings
export type UiLang = 'en' | 'hi' | 'pa' | 'hinglish' | 'ta' | 'bn' | 'mr'

/** Language names in their own script, for the picker. */
export const NATIVE: [string, string][] = [
  ['auto', 'Auto'], ['en', 'English'], ['hi', 'हिन्दी'], ['pa', 'ਪੰਜਾਬੀ'], ['hinglish', 'Hinglish'],
  ['ta', 'தமிழ்'], ['bn', 'বাংলা'], ['mr', 'मराठी'],
]

/** UI language: an explicit choice, else the language the user spoke or wrote to the app in. */
export function uiLang(setting: string, profile: Profile): UiLang {
  if (setting && setting !== 'auto') return (setting in TRANSLATIONS || setting === 'en' ? setting : 'en') as UiLang
  const l = (profile.language || 'en').toLowerCase().slice(0, 2)
  if (l === 'hi' && /hinglish|latin|roman/i.test(profile.languageStyle || '')) return 'hinglish'
  return (l in TRANSLATIONS ? l : 'en') as UiLang
}

export const LangContext = createContext<UiLang>('en')

export function translate(lang: UiLang, key: Key, n?: number): string {
  const table = (TRANSLATIONS as Record<string, Partial<Strings>>)[lang]
  const s = table?.[key] ?? en[key]
  return n == null ? s : s.replace('{n}', String(n))
}

export function useT() {
  const lang = useContext(LangContext)
  return (key: Key, n?: number) => translate(lang, key, n)
}

/** BCP-47 tag for <html lang> and speech. */
export const HTML_LANG: Record<UiLang, string> = { en: 'en', hi: 'hi', pa: 'pa', hinglish: 'hi-Latn', ta: 'ta', bn: 'bn', mr: 'mr' }
