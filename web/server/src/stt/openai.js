import WebSocket from 'ws';
import { resample, toBase64 } from './resample.js';

// Session-config shapes are UNVERIFIED; try them in order if the server rejects one.
function sessionVariants(model) {
  const input = { format: { type: 'audio/pcm', rate: 24000 }, transcription: { model }, turn_detection: { type: 'server_vad' } };
  return [
    { type: 'session.update', session: { type: 'transcription', audio: { input } } },
    { type: 'session.update', session: { audio: { input } } },
    { type: 'transcription_session.update', session: { input_audio_format: 'pcm16', input_audio_transcription: { model }, turn_detection: { type: 'server_vad' } } },
  ];
}

const KNOWN = new Set([
  'session.created', 'session.updated', 'transcription_session.created', 'transcription_session.updated',
  'input_audio_buffer.speech_started', 'input_audio_buffer.speech_stopped', 'input_audio_buffer.committed',
  'conversation.item.created', 'conversation.item.added', 'conversation.item.done',
  'conversation.item.input_audio_transcription.delta', 'conversation.item.input_audio_transcription.completed',
  'conversation.item.input_audio_transcription.segment', 'rate_limits.updated',
]);

export function createOpenAiStt({ apiKey, model, onTranscript, onError }) {
  const ws = new WebSocket('wss://api.openai.com/v1/realtime?intent=transcription', { headers: { Authorization: `Bearer ${apiKey}` } });
  const variants = sessionVariants(model);
  let variant = 0;
  let open = false;
  let closed = false;
  let configured = false; // saw session.updated or a transcript
  let configSentAt = 0;
  const queue = [];
  const acc = new Map();
  const unknown = new Set();

  const sendConfig = () => {
    configSentAt = Date.now();
    console.log(`[openai-stt] sending session config variant ${variant + 1}/${variants.length}`);
    ws.send(JSON.stringify(variants[variant]));
  };
  const sendAudio = (b64) => ws.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: b64 }));

  ws.on('open', () => {
    open = true;
    sendConfig();
    for (const b of queue.splice(0)) sendAudio(b);
  });
  ws.on('message', (raw) => {
    let ev;
    try { ev = JSON.parse(raw.toString()); } catch { return; }
    const t = ev.type;
    if (t === 'conversation.item.input_audio_transcription.delta') {
      configured = true;
      const id = ev.item_id || 'item';
      const text = (acc.get(id) || '') + (ev.delta ?? ev.text ?? '');
      acc.set(id, text);
      if (text.trim()) onTranscript(id, text, false);
    } else if (t === 'conversation.item.input_audio_transcription.completed') {
      configured = true;
      const id = ev.item_id || 'item';
      const text = String(ev.transcript ?? acc.get(id) ?? '').trim();
      acc.delete(id);
      if (text) onTranscript(id, text, true);
    } else if (t === 'session.updated' || t === 'transcription_session.updated') {
      configured = true;
    } else if (t === 'error') {
      const e = ev.error || ev;
      console.error(`[openai-stt] ERROR event: type=${e.type} code=${e.code} param=${e.param} message=${e.message}`);
      if (!configured && Date.now() - configSentAt < 5000 && variant + 1 < variants.length) {
        variant++;
        console.warn('[openai-stt] session config rejected; trying next variant');
        sendConfig();
      } else {
        onError(new Error(`OpenAI realtime error: ${e.message || JSON.stringify(e).slice(0, 200)}`));
      }
    } else if (t && !KNOWN.has(t) && !unknown.has(t)) {
      unknown.add(t);
      console.log('[openai-stt] unknown event type:', t);
    }
  });
  ws.on('unexpected-response', (_req, res) => onError(new Error(`OpenAI realtime HTTP ${res.statusCode} (check key / model access)`)));
  ws.on('error', (e) => { if (!closed) onError(new Error(`OpenAI socket error: ${e.message}`)); });
  ws.on('close', (code) => { if (!closed) onError(new Error(`OpenAI realtime closed (${code})`)); });

  return {
    name: 'openai',
    pushPcm16k(int16) {
      if (closed) return;
      const b64 = toBase64(resample(int16, 16000, 24000));
      if (open) sendAudio(b64);
      else { queue.push(b64); if (queue.length > 60) queue.shift(); }
    },
    close() {
      closed = true;
      try { ws.close(1000); } catch { /* ignore */ }
    },
  };
}
