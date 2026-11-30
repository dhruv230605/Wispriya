// One live listening session per WebSocket: transcripts -> matcher -> alerts, one LLM call per decision.
import { findMatches, canon, CANDIDATE_CUE, findPlace, spelledToDigits } from './matcher.js';
import { interpret } from './offline.js';
import { normalizeProfile } from './profile.js';
import { fastHeadline, goTo, joinHeadline } from './templates.js';
import { llmLiveDecision, llmClarify, normalizeDecision, lockScreenFor } from './agent.js';
import { matchingSources, fetchStatus } from './status.js';
import { chatJson } from './llm.js';
import { createStt as defaultCreateStt } from './stt/index.js';
import { transcribeBatch } from './setup.js';

export const DEDUPE_MS = 120_000;
const SPEECH_RMS = 400; // int16 RMS above this counts as speech
const RATE = 16000;
const RING_SECONDS = 30; // recent audio kept in memory only, for the second pass
const PREROLL = 0.6 * RATE; // audio before the previous line ended, so a quiet first word is included
const MAX_SLICE = 15 * RATE;

/** 16 kHz mono PCM16 -> WAV bytes */
function wavBytes(int16) {
  const pcm = Buffer.from(int16.buffer, int16.byteOffset, int16.byteLength);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export class Deduper {
  constructor(ttl = DEDUPE_MS, now = () => Date.now()) { this.ttl = ttl; this.now = now; this.map = new Map(); }
  static norm(s) { return canon(String(s ?? '')); }
  static key(kind, identifier, action) { return `${kind}|${Deduper.norm(identifier)}|${Deduper.norm(action)}`; }
  has(key) { const t = this.map.get(key); return t !== undefined && this.now() - t < this.ttl; }
  record(key) { this.map.set(key, this.now()); if (this.map.size > 500) for (const [k, t] of this.map) if (this.now() - t >= this.ttl) this.map.delete(k); }
  /** true = duplicate (suppress); false = fresh (and recorded). */
  seen(key) { if (this.has(key)) return true; this.record(key); return false; }
}

/** Token bucket: excess calls are skipped, never queued. */
export class RateLimiter {
  constructor(perSec = 3, now = () => Date.now()) { this.cap = perSec; this.rate = perSec; this.tokens = perSec; this.last = now(); this.now = now; }
  take() {
    const t = this.now();
    this.tokens = Math.min(this.cap, this.tokens + ((t - this.last) / 1000) * this.rate);
    this.last = t;
    if (this.tokens >= 1) { this.tokens -= 1; return true; }
    return false;
  }
}

const baseLang = (p) => String(p?.language || 'en').toLowerCase().split(/[-_]/)[0];

export class LiveSession {
  /** deps: { createStt, llmLive, llmClarifyFn, fetchStatusFn, now } overridable for tests */
  constructor({ cfg, send, deps = {} }) {
    this.cfg = cfg;
    this.sendRaw = send;
    this.deps = deps;
    this.llm = cfg.llmEnabled;
    this.profile = normalizeProfile({});
    this.stt = null;
    this.segs = new Map();
    this.alerts = new Map(); // id -> {alert, segKey, meta}
    this.dedupe = new Deduper();
    this.recentIds = new Map(); // segKey -> ts
    this.limiter = new RateLimiter(3);
    this.lastSpeechEnd = 0;
    this.nAlert = 0;
    this.injectSeg = null;
    this.nInject = 0;
    this.statusTimer = null;
    this.statusSeen = new Set();
    this.listening = false;
    // recent audio for the second pass (never stored, dropped after RING_SECONDS)
    this.ring = [];
    this.ringSamples = 0;
    this.clock = 0; // total samples received
    this.lastFinalAt = 0; // sample clock when the previous streamed line ended
  }

  send(obj) { try { this.sendRaw(obj); } catch { /* socket gone */ } }

  // ---------- lifecycle ----------
  start(profile) {
    this.stopStt();
    this.profile = normalizeProfile(profile);
    this.listening = true;
    let stt;
    try {
      stt = (this.deps.createStt || defaultCreateStt)({
        provider: this.cfg.sttProvider,
        config: this.cfg,
        onTranscript: (id, text, final, meta) => this.handleTranscript(`${id}`, text, final, null, meta),
        onError: (e) => { console.error('[stt]', e.message); this.send({ type: 'error', message: e.message }); },
      });
    } catch (e) {
      this.send({ type: 'error', message: `STT failed to start: ${e.message}` });
      stt = (this.deps.createStt || defaultCreateStt)({ provider: 'mock', config: this.cfg, onTranscript() {}, onError() {} });
    }
    this.stt = stt;
    this.send({ type: 'ready', stt: stt.name, llm: this.llm ? this.cfg.llmModel : 'offline' });
    this.startStatus();
  }

  setProfile(profile) {
    this.profile = normalizeProfile(profile);
    if (this.listening) this.startStatus();
  }

  stopStt() {
    if (this.stt) { try { this.stt.close(); } catch { /* ignore */ } this.stt = null; }
    clearInterval(this.statusTimer);
    this.statusTimer = null;
    this.listening = false;
  }

  stop() { this.stopStt(); }
  close() { this.stopStt(); }

  // ---------- audio ----------
  onAudio(buf) {
    if (!this.listening || !buf || buf.length < 12) return;
    const ts = buf.readDoubleLE(0);
    const n = (buf.length - 8) >> 1;
    const samples = new Int16Array(buf.buffer.slice(buf.byteOffset + 8, buf.byteOffset + 8 + n * 2));
    let sum = 0;
    for (let i = 0; i < n; i++) sum += samples[i] * samples[i];
    if (n && Math.sqrt(sum / n) > SPEECH_RMS && Number.isFinite(ts)) this.lastSpeechEnd = ts + n / 16;
    this.ring.push({ at: this.clock, pcm: samples });
    this.clock += n;
    this.ringSamples += n;
    while (this.ringSamples > RING_SECONDS * RATE && this.ring.length > 1) this.ringSamples -= this.ring.shift().pcm.length;
    this.stt?.pushPcm16k(samples);
  }

  // ---------- transcripts ----------
  inject({ text, final = true, spokenAt, segmentId }) {
    const t = String(text ?? '');
    if (!t.trim()) return;
    let id = segmentId ? String(segmentId) : this.injectSeg;
    if (!id) id = `i${++this.nInject}`;
    this.injectSeg = final ? null : id;
    this.handleTranscript(id, t, final !== false, Number.isFinite(spokenAt) ? spokenAt : null, { injected: true });
  }

  handleTranscript(segId, text, final, spokenAtOverride, meta = {}) {
    this.send({ type: 'transcript', segmentId: segId, text, final: Boolean(final) });
    let seg = this.segs.get(segId);
    if (!seg) {
      seg = { id: segId, text: '', final: false, calledText: null, calledLen: 0, inflight: false, dirty: false, alerts: new Map(), suppressed: new Set(), spokenAt: null };
      this.segs.set(segId, seg);
      if (this.segs.size > 40) this.segs.delete(this.segs.keys().next().value);
    }
    seg.text = text;
    seg.final = Boolean(final);
    seg.spokenAt = meta.injected ? spokenAtOverride : (this.lastSpeechEnd || null);
    if (spokenAtOverride != null) seg.spokenAt = spokenAtOverride;

    if (!this.llm) {
      const d = interpret(this.profile, text, { final: seg.final, open: this.openForOffline() });
      if (d.relevant) this.applyDecision(seg, d, 'fast');
      this.maybeSecondPass(seg, findMatches(this.profile, text), meta);
      return;
    }
    const matches = findMatches(this.profile, text);
    for (const m of matches) this.fastAlert(seg, m);
    this.maybeCallLlm(seg, matches);
    this.maybeSecondPass(seg, matches, meta);
  }

  /** Audio from `from` (sample clock) to now, as one Int16Array. */
  audioSince(from) {
    const start = Math.max(from, this.clock - MAX_SLICE, this.ring[0]?.at ?? 0);
    const parts = [];
    for (const c of this.ring) {
      const end = c.at + c.pcm.length;
      if (end <= start) continue;
      parts.push(c.pcm.subarray(Math.max(0, start - c.at)));
    }
    const out = new Int16Array(parts.reduce((t, x) => t + x.length, 0));
    let o = 0;
    for (const x of parts) { out.set(x, o); o += x.length; }
    return out;
  }

  /**
   * Streaming STT can drop a quiet first word ("Rahul, dinner's ready" -> "Dinner's ready"), and a
   * lost name is exactly what matters. When a streamed line names nothing we listen for, re-transcribe
   * that stretch of audio (plus a little before it) with the batch model; if it finds the name or a
   * number, handle it as the same line. One extra call per line, only when something could be missed.
   */
  maybeSecondPass(seg, matches, meta) {
    const from = this.lastFinalAt;
    if (seg.final && !meta.injected && !meta.secondPass) this.lastFinalAt = this.clock;
    if (!seg.final || meta.injected || meta.secondPass || matches.length) return;
    if (this.stt?.name !== 'sarvam' || !this.cfg.sarvamKey) return;
    const p = this.profile;
    if (!p.name && !p.aliases.length && !p.identifiers.length) return;
    const pcm = this.audioSince(from - PREROLL);
    if (pcm.length < RATE / 2) return;
    const streamed = seg.text;
    const spokenAt = seg.spokenAt;
    const t0 = Date.now();
    (this.deps.batchTranscribe || ((b64) => transcribeBatch(this.cfg, b64, 'audio/wav')))(wavBytes(pcm).toString('base64'))
      .then((r) => {
        const text = String(r?.text ?? '').trim();
        if (!this.listening || !text || seg.text !== streamed) return;
        if (!findMatches(this.profile, text).length) return;
        console.log(`[live] second pass recovered a match in ${Date.now() - t0}ms`);
        this.handleTranscript(seg.id, text, true, spokenAt, { secondPass: true });
      })
      .catch((e) => console.warn('[live] second pass failed:', e.message.slice(0, 160)));
  }

  fastAlert(seg, m) {
    const d = {
      relevant: true, kind: m.kind, headline: fastHeadline(m, this.profile), action: '', matchedText: seg.text,
      unclear: null, sensitive: m.sensitive || m.idKind === 'passport', identifier: m.value, _match: m,
    };
    this.applyDecision(seg, d, 'fast');
  }

  maybeCallLlm(seg, matches) {
    const text = seg.text;
    const candidate = seg.final || matches.length > 0 || CANDIDATE_CUE.test(text);
    if (!candidate) return;
    const grown = seg.final ? text !== seg.calledText : text.length > seg.calledLen;
    if (!grown) return;
    if (seg.inflight) { seg.dirty = true; return; }
    if (!this.limiter.take()) return; // skipped, not queued
    this.runLlm(seg);
  }

  async runLlm(seg) {
    const text = seg.text;
    seg.inflight = true;
    seg.calledText = text;
    seg.calledLen = text.length;
    const matches = findMatches(this.profile, text);
    const t0 = Date.now();
    try {
      const recent = [...this.segs.values()].filter((x) => x !== seg && x.final && x.text).slice(-3).map((x) => x.text);
      const raw = await (this.deps.llmLive || llmLiveDecision)(this.cfg, this.profile, text, this.openForLlm(), recent);
      const d = normalizeDecision(raw, this.profile, text, matches);
      console.log(`[live] llm ${Date.now() - t0}ms relevant=${Boolean(d?.relevant)}`);
      if (d?.relevant) this.applyDecision(seg, d, 'llm');
    } catch (e) {
      console.warn(`[live] llm failed (${e.message.slice(0, 160)}); offline fallback`);
      const d = interpret(this.profile, text, { final: seg.final, open: this.openForOffline() });
      if (d.relevant) this.applyDecision(seg, d, 'fast');
    } finally {
      seg.inflight = false;
      const regrown = seg.text !== text || seg.dirty;
      seg.dirty = false;
      if (regrown && this.listening) this.maybeCallLlm(seg, findMatches(this.profile, seg.text));
    }
  }

  // ---------- alerts ----------
  openRec() {
    const now = Date.now();
    const recs = [...this.alerts.values()].reverse();
    return recs.find((r) => r.alert.unclear && now - r.alert.createdAt < DEDUPE_MS) || null;
  }
  openForLlm() {
    const r = this.openRec();
    return r ? { identifier: r.alert.identifier, unclear: r.alert.unclear, transcript: r.alert.transcript } : null;
  }
  openForOffline() {
    const r = this.openRec();
    return r?.meta.placeKind && r.meta.match ? { match: r.meta.match, placeKind: r.meta.placeKind } : null;
  }

  applyDecision(seg, d, stage) {
    const segKey = d.kind === 'broad' ? 'broad' : `${d.kind}|${canon(d.identifier)}`;
    let rec = seg.alerts.get(segKey);
    if (!rec) {
      const now = Date.now();
      rec = [...this.alerts.values()].reverse().find((r) => r.segKey === segKey && r.alert.unclear && now - r.alert.createdAt < DEDUPE_MS) || null;
      if (rec) seg.alerts.set(segKey, rec);
    }
    if (rec) {
      if (stage === 'fast' && rec.alert.stage !== 'fast' && !d.unclear && !d.action) return; // never downgrade
      this.updateAlert(rec, d, stage, seg);
      return;
    }
    const exact = Deduper.key(d.kind, d.identifier, d.action);
    const recent = this.recentIds.get(segKey);
    const recentFresh = recent !== undefined && Date.now() - recent < DEDUPE_MS;
    if (this.dedupe.has(exact) || (!d.action && !d.unclear && recentFresh)) {
      seg.suppressed.add(segKey);
      return;
    }
    const alert = this.buildAlert(d, stage, seg);
    rec = { alert, segKey, meta: { match: d._match || null, placeKind: d._placeKind || null } };
    this.alerts.set(alert.id, rec);
    seg.alerts.set(segKey, rec);
    this.dedupe.record(exact);
    this.recentIds.set(segKey, Date.now());
    this.send({ type: 'alert', alert });
  }

  buildAlert(d, stage, seg) {
    const sensitive = Boolean(d.sensitive);
    return {
      id: `a${++this.nAlert}`,
      kind: d.kind,
      headline: d.headline,
      action: d.action || '',
      matchedText: d.matchedText || seg.text,
      transcript: seg.text,
      unclear: d.unclear || null,
      sensitive,
      lockScreenText: sensitive ? (d.lockScreenText || lockScreenFor(d, this.profile)) : d.headline,
      identifier: d.kind === 'broad' ? null : (d.identifier ?? null),
      stage,
      spokenAt: seg.spokenAt ?? null,
      createdAt: Date.now(),
      language: this.profile.language,
    };
  }

  updateAlert(rec, d, stage, seg, force = false) {
    const a = rec.alert;
    const next = {
      headline: d.headline || a.headline,
      action: d.action !== undefined && (d.action || !a.action) ? d.action : a.action,
      unclear: d.unclear === undefined ? a.unclear : d.unclear,
    };
    const changed = next.headline !== a.headline || next.action !== a.action || JSON.stringify(next.unclear) !== JSON.stringify(a.unclear);
    if (!changed && !force) return;
    a.headline = next.headline;
    a.action = next.action || '';
    a.unclear = next.unclear || null;
    a.sensitive = a.sensitive || Boolean(d.sensitive);
    a.lockScreenText = a.sensitive ? (d.lockScreenText || lockScreenFor({ ...d, sensitive: true, headline: a.headline, _match: d._match || rec.meta.match }, this.profile)) : a.headline;
    if (d.matchedText) a.matchedText = d.matchedText;
    if (stage !== 'fast' || a.stage === 'fast') a.stage = stage;
    a.transcript = seg?.text || a.transcript;
    if (a.spokenAt == null && seg?.spokenAt != null) a.spokenAt = seg.spokenAt;
    if (d._match) rec.meta.match = d._match;
    rec.meta.placeKind = a.unclear ? (d._placeKind || rec.meta.placeKind) : null;
    this.dedupe.record(Deduper.key(a.kind, a.identifier, a.action));
    this.recentIds.set(rec.segKey, Date.now());
    this.send({ type: 'alert_update', alert: { ...a } });
  }

  // ---------- clarify ----------
  async clarify({ alertId, text }) {
    const rec = this.alerts.get(alertId);
    const t = String(text ?? '').trim();
    if (!rec || !t) { this.send({ type: 'error', message: rec ? 'Empty clarification' : `Unknown alert ${alertId}` }); return; }
    const a = rec.alert;
    const seg = { text: a.transcript, spokenAt: a.spokenAt };
    if (this.llm) {
      try {
        const raw = await (this.deps.llmClarifyFn || llmClarify)(this.cfg, this.profile, a, t);
        const d = normalizeDecision({ ...raw, relevant: true, kind: a.kind, identifier: a.identifier }, this.profile, a.transcript, rec.meta.match ? [rec.meta.match] : []);
        if (d?.relevant) {
          d.unclear = d.unclear || null;
          d.matchedText = a.matchedText;
          d.sensitive = d.sensitive || a.sensitive;
          this.updateAlert(rec, d, 'clarified', seg, true);
          return;
        }
      } catch (e) {
        console.warn(`[clarify] llm failed (${e.message.slice(0, 120)}); offline`);
      }
    }
    this.clarifyOffline(rec, t, seg);
  }

  clarifyOffline(rec, text, seg) {
    const a = rec.alert;
    const pk = rec.meta.placeKind;
    let d = null;
    if (pk && rec.meta.match) {
      const r = interpret(this.profile, text, { final: true, open: { match: rec.meta.match, placeKind: pk } });
      if (r.relevant && r.identifier === rec.meta.match.value) d = r;
    }
    if (!d && pk && a.kind === 'broad') {
      const heard = findPlace(text);
      const bare = /^\s*(\d{1,5}[a-z]?)\s*[.!]?\s*$/i.exec(spelledToDigits(text));
      const value = heard?.kind === pk ? heard.value : bare ? bare[1].toLowerCase() : null;
      if (value) {
        const label = a.headline.split(/ — |\. /)[0];
        const action = goTo(pk, value, this.profile);
        d = { headline: joinHeadline(label, action, this.profile), action, unclear: null };
      }
    }
    if (!d) {
      // full announcement resent for the same call?
      const r = interpret(this.profile, text, { final: true });
      if (r.relevant && r.kind === a.kind && (a.kind === 'broad' || canon(r.identifier) === canon(a.identifier))) d = r;
    }
    if (!d) {
      const field = a.unclear?.field || 'detail';
      d = { headline: a.headline, action: a.action, unclear: a.unclear ? { field, message: a.unclear.message } : null };
    }
    d.matchedText = a.matchedText;
    this.updateAlert(rec, { ...d, unclear: d.unclear ?? null }, 'clarified', seg, true);
  }

  // ---------- status agent ----------
  startStatus() {
    clearInterval(this.statusTimer);
    this.statusTimer = null;
    const sources = matchingSources(this.cfg, this.profile);
    if (!sources.length) return;
    const poll = () => { for (const src of sources) this.pollOne(src); };
    poll();
    this.statusTimer = setInterval(poll, 30_000);
  }

  async pollOne(src) {
    const res = await (this.deps.fetchStatusFn || fetchStatus)(this.cfg, src, this.profile);
    if (!res || !this.listening) return;
    const key = `${src.kind}|${canon(src.identifier)}|${canon(res.message)}`;
    if (this.statusSeen.has(key)) return;
    this.statusSeen.add(key);
    let { message, action } = res;
    if (this.llm && baseLang(this.profile) !== 'en') {
      try {
        const tr = await chatJson(this.cfg, [
          { role: 'system', content: 'Translate to the requested language and style. Return JSON {"message":string,"action":string}. Keep numbers and codes unchanged.' },
          { role: 'user', content: JSON.stringify({ language: this.profile.language, languageStyle: this.profile.languageStyle, message, action }) },
        ], { timeoutMs: 6000 });
        if (tr.message) message = String(tr.message);
        if (tr.action !== undefined) action = String(tr.action);
      } catch { /* keep source language */ }
    }
    const alert = {
      id: `a${++this.nAlert}`, kind: 'status', headline: action ? `${message} — ${action}` : message, action,
      matchedText: res.message, transcript: res.message, unclear: null, sensitive: false,
      lockScreenText: message, identifier: src.identifier, stage: 'status', spokenAt: null, createdAt: Date.now(),
      language: this.profile.language,
    };
    this.alerts.set(alert.id, { alert, segKey: `status|${canon(src.identifier)}`, meta: { match: null, placeKind: null } });
    this.send({ type: 'status', alert });
  }
}
