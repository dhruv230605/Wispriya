import WebSocket from 'ws';
import { toBase64 } from './resample.js';

export function createSarvamStt({ apiKey, language = 'unknown', url, onTranscript, onError, onEvent }) {
  const base = url || 'wss://api.sarvam.ai/speech-to-text/ws';
  const q = `model=saaras%3Av4&language-code=${encodeURIComponent(language)}&sample_rate=16000&input_audio_codec=pcm_s16le&vad_signals=true`;
  const ws = new WebSocket(`${base}${base.includes('?') ? '&' : '?'}${q}`, { headers: { 'api-subscription-key': apiKey } });
  let open = false;
  let closed = false;
  let seg = 0;
  const queue = [];
  const unknown = new Set();

  ws.on('open', () => {
    open = true;
    for (const m of queue.splice(0)) ws.send(m);
  });
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    const type = msg.type || msg.event;
    if (type === 'data') {
      // Sarvam sends final segments only (no partials): new segmentId per message.
      const text = String(msg.data?.transcript ?? '').trim();
      if (text) onTranscript(`sv${++seg}`, text, true, { language: msg.data?.language_code });
    } else if (type === 'events') {
      onEvent?.(msg.data?.signal_type);
    } else if (type === 'transcript.partial' || type === 'transcript.final') {
      // native-app gateway shape, tolerated
      const text = String(msg.text ?? '').trim();
      const fin = type === 'transcript.final';
      if (text) onTranscript(fin ? `sv${++seg}` : `sv${seg + 1}`, text, fin, { language: msg.language });
    } else if (type === 'error') {
      onError(new Error(`Sarvam error: ${JSON.stringify(msg.data ?? msg).slice(0, 300)}`));
    } else if (type && !['session.begin', 'session.end'].includes(type) && !unknown.has(type)) {
      unknown.add(type);
      console.log('[sarvam] unknown event type:', type);
    }
  });
  ws.on('unexpected-response', (_req, res) => onError(new Error(`Sarvam HTTP ${res.statusCode} (check SARVAM_API_KEY)`)));
  ws.on('error', (e) => { if (!closed) onError(new Error(`Sarvam socket error: ${e.message}`)); });
  ws.on('close', (code) => { if (!closed) onError(new Error(`Sarvam closed the connection (${code})`)); });

  return {
    name: 'sarvam',
    pushPcm16k(int16) {
      if (closed) return;
      const msg = JSON.stringify({ audio: { data: toBase64(int16), sample_rate: '16000', encoding: 'audio/wav' } });
      if (open) ws.send(msg);
      else { queue.push(msg); if (queue.length > 60) queue.shift(); }
    },
    close() {
      closed = true;
      try { ws.close(1000); } catch { /* ignore */ }
    },
  };
}
