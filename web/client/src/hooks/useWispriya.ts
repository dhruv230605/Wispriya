import { useCallback, useEffect, useRef, useState } from 'react'
import {
  type Alert, type AlertRecord, type Profile, type Segment, type Settings, type Unclear,
  defaultSettings, emptyProfile,
} from '../lib/types'
import { loadList, loadObject, save } from '../lib/storage'
import { getHealth, postSetup, wsUrl, type SetupBody } from '../lib/api'
import { deliverAlert, requestNotifyPermission, speak, updateAlertNative } from '../lib/cues'
import { startMic, type Mic } from '../lib/mic'

export type DemoKind = 'direct' | 'broad' | 'noisy'

const LANG_NAMES: Record<string, string> = { en: 'English', hi: 'Hindi', pa: 'Punjabi', ta: 'Tamil', bn: 'Bengali', mr: 'Marathi' }

const DEMOS: Record<DemoKind, { profile: Partial<Profile>; steps: { text: string; final: boolean }[] }> = {
  direct: {
    profile: { name: 'Rahul', aliases: [], identifiers: [], situation: '' },
    steps: [{ text: 'Rahul, din', final: false }, { text: "Rahul, dinner's ready, come down", final: true }],
  },
  broad: {
    profile: { name: null, aliases: [], identifiers: [], situation: 'waiting for blood collection at the hospital' },
    steps: [{ text: 'Everyone waiting for blood collection, please move to counter 3.', final: true }],
  },
  noisy: {
    profile: {
      name: null, aliases: [], situation: '',
      identifiers: [{ kind: 'token', value: '46', label: 'Token', sensitive: false }],
    },
    steps: [{ text: 'Token number 46 please go to bay ... [inaudible]', final: true }],
  },
}

export function useWispriya() {
  const [settings, setSettings] = useState<Settings>(() => loadObject('settings', defaultSettings))
  const [profile, setProfileState] = useState<Profile>(() => {
    // the Android app opens with ?fresh=1 on a cold start: start with an empty "listening for" list
    const u = new URL(window.location.href)
    if (u.searchParams.get('fresh') === '1') {
      u.searchParams.delete('fresh')
      window.history.replaceState(null, '', u.pathname + u.search + u.hash)
      return emptyProfile()
    }
    return loadObject('profile', emptyProfile())
  })
  const [records, setRecords] = useState<AlertRecord[]>(() => loadList<AlertRecord>('history'))
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [segments, setSegments] = useState<Segment[]>([])
  const [listening, setListening] = useState(false)
  const [connected, setConnected] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [setupUnclear, setSetupUnclear] = useState<Unclear[]>([])
  const [pinRequired, setPinRequired] = useState(false)
  const [serverInfo, setServerInfo] = useState('')

  const settingsRef = useRef(settings); settingsRef.current = settings
  const profileRef = useRef(profile); profileRef.current = profile
  const wsRef = useRef<WebSocket | null>(null)
  const wantRef = useRef(false)
  const micRef = useRef<Mic | null>(null)
  const retryRef = useRef(0)
  const timerRef = useRef<number | undefined>(undefined)
  const sentProfileRef = useRef('')

  // persistence + theming
  useEffect(() => { save('settings', settings) }, [settings])
  useEffect(() => { save('profile', profile) }, [profile])
  useEffect(() => { save('history', records.slice(0, 100)) }, [records])
  useEffect(() => {
    const h = document.documentElement
    h.dataset.theme = settings.theme
    h.dataset.contrast = settings.highContrast ? 'high' : 'normal'
    h.style.setProperty('--font-scale', settings.largeText ? '1.3' : '1')
  }, [settings.theme, settings.highContrast, settings.largeText])
  useEffect(() => { void getHealth().then(h => { if (h) setPinRequired(!!h.pinRequired) }) }, [])

  const effectiveProfile = useCallback((): Profile => {
    const p = profileRef.current
    const l = settingsRef.current.language
    if (l === 'auto') return p
    // an explicit choice wins over whatever style was inferred from speech
    if (l === 'hinglish') return { ...p, language: 'hi', languageStyle: 'Hinglish: Hindi mixed with English, written in Latin script' }
    const name = LANG_NAMES[l] || l
    return { ...p, language: l, languageStyle: `${name} in its native script` }
  }, [])
  const effectiveLang = () => effectiveProfile().language || 'en'

  const send = (o: object) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) { ws.send(JSON.stringify(o)); return true }
    return false
  }
  const sendStart = () => {
    const p = effectiveProfile()
    sentProfileRef.current = JSON.stringify(p)
    send({ type: 'start', profile: p, language: effectiveLang() })
  }

  const handleMessage = useCallback((ev: MessageEvent) => {
    if (typeof ev.data !== 'string') return
    let m: { type: string; [k: string]: unknown }
    try { m = JSON.parse(ev.data) } catch { return }
    if (m.type === 'alert' || m.type === 'status') {
      const a = m.alert as Alert
      deliverAlert(a, settingsRef.current) // first, synchronously: zero added delay
      const latency = a.spokenAt ? Math.max(0, Date.now() - a.spokenAt) : null
      setRecords(r => [{ alert: a, latency, receivedAt: Date.now() }, ...r.filter(x => x.alert.id !== a.id)])
      setCurrentId(a.id)
    } else if (m.type === 'alert_update') {
      const a = m.alert as Alert
      updateAlertNative(a)
      setRecords(r => r.some(x => x.alert.id === a.id)
        ? r.map(x => (x.alert.id === a.id ? { ...x, alert: a } : x))
        : [{ alert: a, latency: null, receivedAt: Date.now() }, ...r])
    } else if (m.type === 'transcript') {
      const id = String(m.segmentId), text = String(m.text), final = !!m.final
      setSegments(s => {
        const i = s.findIndex(x => x.id === id)
        const n = i >= 0 ? s.map((x, j) => (j === i ? { id, text, final } : x)) : [...s, { id, text, final }]
        return n.slice(-30)
      })
    } else if (m.type === 'ready') {
      setServerInfo(`stt ${m.stt} / llm ${m.llm}`)
    } else if (m.type === 'error') {
      setError(String(m.message))
    }
  }, [])

  const pendingAudio = useRef<ArrayBuffer[]>([]).current
  const connect = useCallback((): Promise<WebSocket> => {
    const cur = wsRef.current
    if (cur && cur.readyState === WebSocket.OPEN) return Promise.resolve(cur)
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl(settingsRef.current.pin))
      ws.binaryType = 'arraybuffer'
      wsRef.current = ws
      ws.onopen = () => {
        retryRef.current = 0
        setConnected(true)
        sendStart() // on (re)connect, always resend start with current profile
        resolve(ws)
      }
      ws.onmessage = handleMessage
      ws.onerror = () => { /* close follows */ }
      ws.onclose = () => {
        if (wsRef.current === ws) { wsRef.current = null; setConnected(false) }
        reject(new Error('socket closed'))
        if (wantRef.current) {
          const delay = Math.min(10000, 500 * 2 ** retryRef.current++)
          timerRef.current = window.setTimeout(() => { if (wantRef.current) connect().catch(() => {}) }, delay)
        }
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleMessage])

  // push profile edits to a live session
  useEffect(() => {
    const p = effectiveProfile()
    const s = JSON.stringify(p)
    if (s !== sentProfileRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
      sentProfileRef.current = s
      send({ type: 'profile', profile: p })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, settings.language])

  const startListening = useCallback(async () => {
    if (wantRef.current || micRef.current) return // already starting or listening
    setError(null)
    requestNotifyPermission()
    wantRef.current = true
    connect().catch(() => {}) // open the socket while the mic starts
    try {
      micRef.current = await startMic(buf => {
        const ws = wsRef.current
        if (ws && ws.readyState === WebSocket.OPEN) {
          // flush audio captured while the socket was still connecting (startup only, capped at 3 s)
          for (const b of pendingAudio.splice(0)) ws.send(b)
          ws.send(buf)
        } else if (pendingAudio.length < 30) pendingAudio.push(buf)
      })
    } catch (e) {
      wantRef.current = false
      setError('Microphone unavailable: ' + (e instanceof Error ? e.message : String(e)))
      return
    }
    setListening(true)
    try { window.WispriyaAndroid?.startListening?.() } catch { /* ignore */ }
  }, [connect])

  const stopListening = useCallback(() => {
    wantRef.current = false
    window.clearTimeout(timerRef.current)
    micRef.current?.stop(); micRef.current = null
    send({ type: 'stop' })
    wsRef.current?.close()
    setListening(false)
    try { window.WispriyaAndroid?.stopListening?.() } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => () => { wantRef.current = false; micRef.current?.stop(); wsRef.current?.close() }, [])

  const setProfile = (p: Profile) => { profileRef.current = p; setProfileState(p) }

  const runDemo = useCallback(async (kind: DemoKind) => {
    setError(null)
    const d = DEMOS[kind]
    const p: Profile = { ...emptyProfile(), language: 'en', languageStyle: 'English', ...d.profile }
    setProfile(p)
    setSetupUnclear([])
    try {
      const ws = await connect()
      sendStart() // ensure the demo profile is the session profile even if socket was already open
      for (const s of d.steps) {
        ws.send(JSON.stringify({ type: 'inject', text: s.text, final: s.final, spokenAt: Date.now() }))
      }
    } catch {
      setError('Server not reachable on /ws')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connect])

  const setup = useCallback(async (body: SetupBody) => {
    setBusy(true); setError(null)
    try {
      const lang = settingsRef.current.language
      const res = await postSetup(
        { ...body, profile: profileRef.current, ...(lang !== 'auto' ? { language: lang } : {}) },
        settingsRef.current.pin,
      )
      setProfile(res.profile)
      setSetupUnclear(res.unclear?.length ? res.unclear : res.profile.unclear || [])
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setBusy(false) }
  }, [])

  const clarify = useCallback((alertId: string, text: string) => {
    if (!send({ type: 'clarify', alertId, text })) setError('Not connected. Start listening or run a demo first.')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const dismiss = () => setCurrentId(null)
  const replay = (id: string) => {
    const r = records.find(x => x.alert.id === id)
    if (!r) return
    setCurrentId(id)
    if (settings.speak) speak(r.alert.headline, r.alert.language)
  }

  const patchSettings = (p: Partial<Settings>) => setSettings(s => ({ ...s, ...p }))
  const current = records.find(r => r.alert.id === currentId) || null

  return {
    settings, patchSettings, profile, setProfile, records, current, segments, listening, connected,
    busy, error, setError, setupUnclear, setSetupUnclear, pinRequired, serverInfo,
    startListening, stopListening, runDemo, setup, clarify, replay, dismiss,
  }
}
export type App = ReturnType<typeof useWispriya>
