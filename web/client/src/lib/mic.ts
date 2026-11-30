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

/** Starts mic capture; onFrame gets 8-byte Float64LE epoch ms + PCM16LE, ready to send. */
export async function startMic(onFrame: (buf: ArrayBuffer) => void): Promise<Mic> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true },
  })
  const AC = window.AudioContext || window.webkitAudioContext!
  const ctx = new AC()
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }))
  await ctx.audioWorklet.addModule(url)
  URL.revokeObjectURL(url)
  const src = ctx.createMediaStreamSource(stream)
  const node = new AudioWorkletNode(ctx, 'down')
  node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
    const pcm = e.data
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
  const mute = ctx.createGain(); mute.gain.value = 0
  src.connect(node); node.connect(mute); mute.connect(ctx.destination)
  if (ctx.state === 'suspended') await ctx.resume()
  return {
    stop() {
      window.dispatchEvent(new CustomEvent('wispriya-level', { detail: 0 }))
      try { node.disconnect(); src.disconnect() } catch { /* ignore */ }
      stream.getTracks().forEach(t => t.stop())
      void ctx.close()
    },
  }
}
