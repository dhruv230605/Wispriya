const WORKLET = `
class Down extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(1600); this.n = 0; this.pos = 0; this.acc = 0; this.cnt = 0; this.ratio = sampleRate / 16000 }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0]
    if (!ch) return true
    for (let i = 0; i < ch.length; i++) {
      this.acc += ch[i]; this.cnt++; this.pos += 1
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio
        this.buf[this.n++] = this.acc / this.cnt; this.acc = 0; this.cnt = 0
        if (this.n === 1600) {
          const o = new Int16Array(1600)
          for (let k = 0; k < 1600; k++) { const v = Math.max(-1, Math.min(1, this.buf[k])); o[k] = v < 0 ? v * 32768 : v * 32767 }
          this.port.postMessage(o.buffer, [o.buffer]); this.n = 0
        }
      }
    }
    return true
  }
}
registerProcessor('down', Down)
`

export type Mic = { stop: () => void }

type Capture = { ctx: AudioContext; close: () => void }

/** One capture pipeline: mic stream -> AudioWorklet (16 kHz PCM16) -> onPcm. */
async function openCapture(onPcm: (pcm: ArrayBuffer) => void): Promise<Capture> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true },
  })
  const AC = window.AudioContext || window.webkitAudioContext!
  const ctx = new AC()
  try {
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }))
    await ctx.audioWorklet.addModule(url)
    URL.revokeObjectURL(url)
    const src = ctx.createMediaStreamSource(stream)
    const node = new AudioWorkletNode(ctx, 'down')
    node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => onPcm(e.data)
    const mute = ctx.createGain(); mute.gain.value = 0
    src.connect(node); node.connect(mute); mute.connect(ctx.destination)
    if (ctx.state !== 'running') await ctx.resume().catch(() => {})
    return {
      ctx,
      close() {
        try { node.port.onmessage = null; node.disconnect(); src.disconnect() } catch { /* ignore */ }
        stream.getTracks().forEach(t => t.stop())
        void ctx.close().catch(() => {})
      },
    }
  } catch (e) {
    stream.getTracks().forEach(t => t.stop())
    void ctx.close().catch(() => {})
    throw e
  }
}

declare global { interface Window { __wispriyaMic?: { state: string; idleMs: number; restarts: number; ctx: AudioContext } } }

/**
 * Starts mic capture; onFrame gets 8-byte Float64LE epoch ms + PCM16LE, ready to send.
 * Self-healing: in some Android WebView starts the pipeline delivers no audio at all even though the
 * mic is open. Frames arrive every 100 ms even in silence, so a gap means capture is stuck: first try
 * resuming the AudioContext, then rebuild the whole pipeline.
 */
export async function startMic(onFrame: (buf: ArrayBuffer) => void): Promise<Mic> {
  let last = Date.now()
  let stopped = false
  let restarting = false
  let restarts = 0
  const onPcm = (pcm: ArrayBuffer) => {
    if (stopped) return
    last = Date.now()
    // loudness for the orb animation (0..1)
    const s = new Int16Array(pcm); let sum = 0
    for (let i = 0; i < s.length; i += 4) sum += s[i] * s[i]
    const rms = Math.sqrt(sum / (s.length / 4)) / 32768
    window.dispatchEvent(new CustomEvent('wispriya-level', { detail: Math.min(1, rms * 6) }))
    const out = new ArrayBuffer(8 + pcm.byteLength)
    // frame just completed; its first sample was ~100 ms ago
    new DataView(out).setFloat64(0, Date.now() - (pcm.byteLength / 2 / 16000) * 1000, true)
    new Uint8Array(out, 8).set(new Uint8Array(pcm))
    onFrame(out)
  }
  let cur = await openCapture(onPcm)
  last = Date.now()
  const watchdog = window.setInterval(async () => {
    if (stopped || restarting) return
    const idle = Date.now() - last
    window.__wispriyaMic = { state: cur.ctx.state, idleMs: idle, restarts, ctx: cur.ctx }
    if (idle > 1200 && cur.ctx.state !== 'running') void cur.ctx.resume().catch(() => {})
    if (idle < 2500) return
    restarting = true
    console.warn(`[mic] no audio for ${idle} ms (context ${cur.ctx.state}); restarting capture`)
    cur.close()
    try {
      const next = await openCapture(onPcm)
      if (stopped) next.close(); else { cur = next; restarts++ }
    } catch (e) {
      console.warn('[mic] restart failed', e)
    }
    last = Date.now()
    restarting = false
  }, 1000)
  return {
    stop() {
      stopped = true
      window.clearInterval(watchdog)
      window.dispatchEvent(new CustomEvent('wispriya-level', { detail: 0 }))
      cur.close()
    },
  }
}
