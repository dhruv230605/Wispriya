export type Identifier = {
  kind: string; value: string; label: string; sensitive: boolean
}
export type Unclear = { field: string; message: string }
export type Profile = {
  name: string | null
  aliases: string[]
  identifiers: Identifier[]
  situation: string
  language: string
  languageStyle: string
  /** the user's own words, newest last; read by the live agent */
  notes?: string[]
  /** setup agent's fuller picture of the user's situation */
  context?: string
  unclear: Unclear[]
}
export type Alert = {
  id: string
  kind: 'direct' | 'identifier' | 'broad' | 'status'
  headline: string
  action: string
  matchedText: string
  transcript: string
  unclear: Unclear | null
  sensitive: boolean
  lockScreenText: string
  identifier: string | null
  stage: 'fast' | 'llm' | 'clarified' | 'status'
  spokenAt: number | null
  createdAt: number
  language: string
}
export type AlertRecord = { alert: Alert; latency: number | null; receivedAt: number }
export type Segment = { id: string; text: string; final: boolean }

export type Settings = {
  theme: 'dark' | 'light'
  highContrast: boolean
  largeText: boolean
  vibrate: boolean
  speak: boolean
  showSpeed: boolean
  language: string
  pin: string
}

export const emptyProfile = (): Profile => ({
  name: null, aliases: [], identifiers: [], situation: '', language: '', languageStyle: '', notes: [], context: '', unclear: [],
})

export const defaultSettings: Settings = {
  theme: 'light', highContrast: false, largeText: false, vibrate: true, speak: false,
  showSpeed: false, language: 'auto', pin: '',
}

export const LANGUAGES: [string, string][] = [
  ['auto', 'Auto (language I speak to the app)'], ['en', 'English'], ['hi', 'Hindi'],
  ['pa', 'Punjabi'], ['hinglish', 'Hinglish'], ['ta', 'Tamil'], ['bn', 'Bengali'], ['mr', 'Marathi'],
]

declare global {
  interface Window {
    WispriyaAndroid?: {
      alert?: (json: string) => void
      update?: (json: string) => void
      startListening?: () => void
      stopListening?: () => void
    }
    webkitAudioContext?: typeof AudioContext
  }
}
