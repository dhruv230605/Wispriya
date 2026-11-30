// Smoke test: drives the three demo scenarios (+ passport masking + status) over /ws via `inject`.
// Usage: node scripts/smoke.mjs            (server must be running; WISPRIYA_URL / WISPRIYA_PIN optional)
//        node scripts/smoke.mjs audio token46_hi   (streams scripts/fixtures/<name>.wav in real time; prints messages)
import WebSocket from 'ws';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.WISPRIYA_URL || 'http://127.0.0.1:8080').replace(/^http/, 'ws');
const PIN = process.env.WISPRIYA_PIN || '';
const TIMEOUT = Number(process.env.SMOKE_TIMEOUT_MS || 15000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); if (!ok) failures.push(label); };

async function open(profile) {
  const ws = new WebSocket(`${BASE}/ws${PIN ? `?pin=${encodeURIComponent(PIN)}` : ''}`);
  const msgs = [];
  const alerts = new Map(); // merged state by id
  const t0 = () => Date.now();
  ws.on('message', (d) => {
    const m = JSON.parse(d.toString());
    m._t = t0();
    msgs.push(m);
    if (m.alert && (m.type === 'alert' || m.type === 'alert_update' || m.type === 'status')) alerts.set(m.alert.id, m.alert);
  });
  await new Promise((res, rej) => { ws.once('open', res); ws.once('error', rej); });
  ws.send(JSON.stringify({ type: 'start', profile, language: profile.language || 'en' }));
  const s = {
    ws, msgs, alerts,
    of: (type) => msgs.filter((m) => m.type === type),
    send: (o) => ws.send(JSON.stringify(o)),
    async waitFor(pred, ms = TIMEOUT) {
      const end = Date.now() + ms;
      while (Date.now() < end) { const hit = pred(); if (hit) return hit; await sleep(15); }
      return null;
    },
    close: () => ws.close(),
  };
  const ready = await s.waitFor(() => s.of('ready')[0], 5000);
  if (!ready) throw new Error('no ready message');
  s.ready = ready;
  return s;
}

const P = (x) => ({ name: null, aliases: [], identifiers: [], situation: '', language: 'en', languageStyle: 'English', unclear: [], ...x });
const tok = (v) => ({ kind: 'token', value: v, label: 'Token', sensitive: false });

async function direct() {
  console.log('\n== Direct call');
  const s = await open(P({ name: 'Rahul' }));
  const t = Date.now();
  s.send({ type: 'inject', text: 'Rahul, din', final: false });
  const first = await s.waitFor(() => s.of('alert')[0]);
  check(Boolean(first), 'alert after partial "Rahul, din"');
  if (first) console.log(`      first alert after ${first._t - t} ms (stage ${first.alert.stage})`);
  s.send({ type: 'inject', text: "Rahul, dinner's ready", final: true });
  await sleep(1500);
  const alerts = s.of('alert');
  check(alerts.length === 1, `exactly one buzz (got ${alerts.length})`);
  check(alerts[0]?.alert.kind === 'direct', `kind direct (got ${alerts[0]?.alert.kind})`);
  s.close();
}

async function broad() {
  console.log('\n== Broad announcement');
  const s = await open(P({ situation: 'waiting for blood collection at the hospital' }));
  const t = Date.now();
  s.send({ type: 'inject', text: 'Everyone waiting for blood collection, please move to counter 3', final: true });
  const hit = await s.waitFor(() => [...s.alerts.values()].find((a) => /counter 3/i.test(a.action)));
  check(Boolean(hit), 'alert with action mentioning counter 3');
  if (hit) console.log(`      "${hit.headline}" | ${Date.now() - t} ms`);
  check(s.of('alert').length === 1, `one buzz (got ${s.of('alert').length})`);
  s.close();
}

async function noisy() {
  console.log('\n== Noisy announcement + clarify');
  const s = await open(P({ identifiers: [tok('46')] }));
  const t = Date.now();
  s.send({ type: 'inject', text: 'Token number 46 please go to bay ... [inaudible]', final: true });
  const first = await s.waitFor(() => s.of('alert')[0]);
  check(Boolean(first), 'buzz for token 46');
  const hit = await s.waitFor(() => [...s.alerts.values()].find((a) => a.unclear && /bay/i.test(a.unclear.field)));
  check(Boolean(hit), `unclear.field mentions bay (${hit?.unclear?.field})`);
  if (hit) console.log(`      ${hit.unclear.message} | ${Date.now() - t} ms`);
  const id = first?.alert.id;
  const nBuzz = s.of('alert').length;
  s.send({ type: 'clarify', alertId: id, text: '7' });
  const upd = await s.waitFor(() => s.of('alert_update').reverse().find((m) => m.alert.id === id && m.alert.unclear === null && m.alert.stage === 'clarified'));
  check(Boolean(upd), 'alert_update with unclear:null after clarify');
  check(/7/.test(upd?.alert.action || ''), `action contains 7 (${upd?.alert.action})`);
  check(s.of('alert').length === nBuzz, 'clarify did not buzz again');
  s.close();
}

async function passport() {
  console.log('\n== Passport masking');
  const s = await open(P({ identifiers: [{ kind: 'passport', value: 'K1234567', label: 'Passport', sensitive: true }] }));
  s.send({ type: 'inject', text: 'Passenger with passport number K1234567, please come to counter 5', final: true });
  const hit = await s.waitFor(() => s.of('alert')[0]);
  check(Boolean(hit), 'alert for passport');
  await sleep(hit && s.ready.llm !== 'offline' ? 4000 : 300);
  const a = s.alerts.get(hit?.alert.id) || {};
  check(a.sensitive === true, 'sensitive true');
  check(Boolean(a.lockScreenText) && !a.lockScreenText.includes('1234567'), `lockScreenText has no number ("${a.lockScreenText}")`);
  check(!(a.headline || '').includes('1234567') && !(a.action || '').includes('1234567'), 'headline/action have no number');
  s.close();
}

async function status() {
  console.log('\n== Status agent');
  const s = await open(P({ identifiers: [{ kind: 'flight', value: 'AI 202', label: 'Flight', sensitive: false }] }));
  const hit = await s.waitFor(() => s.of('status')[0], 8000);
  check(Boolean(hit) && hit.alert.kind === 'status', 'status alert for flight AI 202');
  if (hit) console.log(`      ${hit.alert.headline}`);
  s.close();
}

async function audioMode(name) {
  const f = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', `${name}.wav`);
  const wav = fs.readFileSync(f);
  const pcm = new Int16Array(wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + 44 + ((wav.length - 44) & ~1)));
  const s = await open(P({ name: 'Rahul', identifiers: [tok('46')], situation: 'waiting for blood collection; flight AI 202' }));
  console.log(`streaming ${name} (${(pcm.length / 16000).toFixed(1)} s)...`);
  const t0 = Date.now();
  for (let i = 0; i * 1600 < pcm.length + 16000 * 3; i++) {
    const chunk = pcm.subarray(i * 1600, (i + 1) * 1600);
    const b = Buffer.alloc(8 + 3200);
    b.writeDoubleLE(Date.now(), 0);
    for (let j = 0; j < chunk.length; j++) b.writeInt16LE(chunk[j], 8 + j * 2);
    s.ws.send(b);
    await sleep(100);
  }
  for (const m of s.msgs) if (['transcript', 'alert', 'alert_update', 'error'].includes(m.type)) console.log(`+${m._t - t0}ms`, m.type, JSON.stringify(m.alert ? { headline: m.alert.headline, stage: m.alert.stage, spokenAt: m.alert.spokenAt } : m.text ?? m.message));
  s.close();
}

(async () => {
  if (process.argv[2] === 'audio') { await audioMode(process.argv[3] || 'token46_hi'); return; }
  const health = await fetch(`${BASE.replace(/^ws/, 'http')}/api/health`).then((r) => r.json());
  console.log('health:', JSON.stringify(health));
  await direct();
  await broad();
  await noisy();
  await passport();
  await status();
  console.log(failures.length ? `\n${failures.length} FAILED` : '\nALL SMOKE CHECKS PASSED');
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error('smoke crashed:', e); process.exit(2); });
