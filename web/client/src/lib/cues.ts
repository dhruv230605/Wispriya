import type { Alert, Settings } from './types'

let ctx: AudioContext | null = null
export function beep() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = ctx || new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.value = 880; g.gain.value = 0.15
    o.connect(g); g.connect(ctx.destination)
    o.start(); o.stop(ctx.currentTime + 0.18)
  } catch { /* ignore */ }
}

const LANG_TAG: Record<string, string> = { en: 'en-IN', hi: 'hi-IN', pa: 'pa-IN', hinglish: 'en-IN', ta: 'ta-IN', bn: 'bn-IN', mr: 'mr-IN' }

export function speak(text: string, lang: string) {
  try {
    if (!('speechSynthesis' in window)) return
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = LANG_TAG[lang] || lang || 'en-IN'
    speechSynthesis.speak(u)
  } catch { /* ignore */ }
}

export function requestNotifyPermission() {
  try { if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission() } catch { /* ignore */ }
}

/** Fired synchronously on alert/status. No awaits before the cues. */
export function deliverAlert(a: Alert, s: Settings) {
  if (s.vibrate) { try { navigator.vibrate?.([300, 100, 300]) } catch { /* ignore */ } }
  beep()
  const bridge = window.WispriyaAndroid
  if (bridge?.alert) {
    try { bridge.alert(JSON.stringify(a)) } catch { /* ignore */ }
  } else if (document.hidden) {
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Wispriya', { body: a.lockScreenText, tag: a.id, requireInteraction: true })
      }
    } catch { /* ignore */ }
  }
  if (s.speak) speak(a.headline, a.language)
}

export function updateAlertNative(a: Alert) {
  try { window.WispriyaAndroid?.update?.(JSON.stringify(a)) } catch { /* ignore */ }
}
