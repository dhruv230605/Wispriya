import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LiveSession, Deduper, RateLimiter } from '../src/session.js';
import { runSetup } from '../src/setup.js';
import { mergeProfile } from '../src/profile.js';

const cfg = (extra = {}) => ({ llmEnabled: false, llmModel: 'x', sttProvider: 'mock', statusSources: [], demoPin: '', ...extra });
const mk = (extra, deps) => {
  const out = [];
  const s = new LiveSession({ cfg: cfg(extra), send: (m) => out.push(m), deps: { createStt: () => ({ name: 'mock', pushPcm16k() {}, close() {} }), ...deps } });
  return { s, out, of: (t) => out.filter((m) => m.type === t) };
};
const P = (x = {}) => ({ name: 'Rahul', aliases: [], identifiers: [], situation: '', language: 'en', languageStyle: '', unclear: [], ...x });

test('Deduper: same key within ttl is suppressed, after ttl it is not', () => {
  let t = 0;
  const d = new Deduper(1000, () => t);
  const k = Deduper.key('identifier', 'Token 46', 'Go to bay 7.');
  assert.equal(d.seen(k), false);
  t = 500; assert.equal(d.seen(k), true);
  assert.equal(Deduper.key('identifier', 'token46', 'go to bay 7'), k);
  t = 2000; assert.equal(d.seen(k), false);
});

test('RateLimiter skips excess', () => {
  let t = 0;
  const r = new RateLimiter(3, () => t);
  assert.deepEqual([r.take(), r.take(), r.take(), r.take()], [true, true, true, false]);
  t = 400; assert.equal(r.take(), true);
});

test('partial then final of a direct call: one alert, then silent update', () => {
  const { s, of } = mk();
  s.start(P());
  s.inject({ text: 'Rahul, din', final: false });
  s.inject({ text: "Rahul, dinner's ready", final: true });
  assert.equal(of('alert').length, 1);
  assert.equal(of('alert')[0].alert.kind, 'direct');
  assert.equal(of('alert_update').length, 1);
});

test('repeat announcement within 120 s does not buzz twice', () => {
  const { s, of } = mk();
  s.start(P());
  s.inject({ text: "Rahul, dinner's ready", final: true });
  s.inject({ text: "Rahul, dinner's ready", final: true });
  assert.equal(of('alert').length, 1);
});

test('noisy token then clarify', async () => {
  const { s, of } = mk();
  s.start(P({ name: null, identifiers: [{ kind: 'token', value: '46', label: 'Token', sensitive: false }] }));
  s.inject({ text: 'Token number 46 please go to bay ... [inaudible]', final: true });
  const a = of('alert')[0].alert;
  assert.equal(a.unclear.field, 'bay number');
  await s.clarify({ alertId: a.id, text: '7' });
  const u = of('alert_update').at(-1).alert;
  assert.equal(u.id, a.id);
  assert.equal(u.unclear, null);
  assert.equal(u.stage, 'clarified');
  assert.match(u.action, /7/);
});

test('passport call: lockScreenText has no number', () => {
  const { s, of } = mk();
  s.start(P({ name: null, identifiers: [{ kind: 'passport', value: 'K1234567', label: 'Passport', sensitive: true }] }));
  s.inject({ text: 'Passenger with passport number K1234567, please come to counter 5', final: true });
  const a = of('alert')[0].alert;
  assert.equal(a.sensitive, true);
  assert.ok(!a.lockScreenText.includes('1234567'));
  assert.ok(!a.headline.includes('1234567'));
});

test('LLM mode: fast alert first, LLM result updates silently, one call per final', async () => {
  let calls = 0;
  const llmLive = async () => {
    calls++;
    return { relevant: true, kind: 'identifier', headline: 'Token 46 called - go to bay 7', action: 'Go to bay 7', matchedText: 'Token 46', unclear: null, sensitive: false, identifier: '46' };
  };
  const { s, of } = mk({ llmEnabled: true }, { llmLive });
  s.start(P({ name: null, identifiers: [{ kind: 'token', value: '46', label: 'Token', sensitive: false }] }));
  s.inject({ text: 'Token 46 go to bay 7', final: true });
  assert.equal(of('alert').length, 1);
  assert.equal(of('alert')[0].alert.stage, 'fast');
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(calls, 1);
  assert.equal(of('alert').length, 1);
  assert.equal(of('alert_update')[0].alert.action, 'Go to bay 7');
  assert.equal(of('alert_update')[0].alert.stage, 'llm');
});

test('LLM mode: hallucinated identifier is dropped', async () => {
  const llmLive = async () => ({ relevant: true, kind: 'identifier', headline: 'x', action: '', identifier: '99' });
  const { s, of } = mk({ llmEnabled: true }, { llmLive });
  s.start(P({ identifiers: [{ kind: 'token', value: '46', label: 'Token', sensitive: false }] }));
  s.inject({ text: 'Token 99 please go to bay 7', final: true });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(of('alert').length, 0);
});

test('status alert from source', async () => {
  const fetchStatusFn = async () => ({ identifier: 'AI 202', message: 'Gate changed to 12', action: 'Go to gate 12' });
  const { s, of } = mk({ statusSources: [{ kind: 'flight', identifier: 'AI 202', url: 'http://x' }] }, { fetchStatusFn });
  s.start(P({ identifiers: [{ kind: 'flight', value: 'AI 202', label: 'Flight', sensitive: false }] }));
  await new Promise((r) => setTimeout(r, 20));
  s.close();
  assert.equal(of('status').length, 1);
  assert.equal(of('status')[0].alert.kind, 'status');
});

test('audio frames set spokenAt from RMS', () => {
  const { s, of } = mk();
  s.start(P());
  const frame = (ts, amp) => {
    const b = Buffer.alloc(8 + 3200);
    b.writeDoubleLE(ts, 0);
    for (let i = 0; i < 1600; i++) b.writeInt16LE(i % 2 ? amp : -amp, 8 + i * 2);
    return b;
  };
  s.onAudio(frame(1000, 5000));
  s.onAudio(frame(1100, 3));
  s.inject({ text: 'Rahul please come', final: true });
  assert.equal(of('alert')[0].alert.spokenAt, null, 'inject without spokenAt is null');
  s.handleTranscript('s9', 'Rahul come now', true, null);
  assert.equal(of('alert')[0].alert.spokenAt, null);
  assert.equal(s.lastSpeechEnd, 1000 + 100);
  s.close();
});

test('setup: offline merge keeps earlier details', async () => {
  const r1 = await runSetup(cfg(), { text: "I'm Priya, token 46", language: 'en' });
  const r2 = await runSetup(cfg(), { text: 'flight AI 202', profile: r1.profile });
  assert.equal(r2.profile.name, 'Priya');
  assert.equal(r2.profile.identifiers.length, 2);
});

test('setup: LLM path merges JSON and sends image as data URL', async () => {
  let seen;
  const llmCall = async (_c, messages) => {
    seen = messages;
    return { name: null, identifiers: [{ kind: 'flight', value: 'AI 202' }], situation: 'At airport', language: 'en', languageStyle: 'English', unclear: [] };
  };
  const r = await runSetup(cfg({ llmEnabled: true }), { imageBase64: 'QUJD', imageMime: 'image/png', profile: P() }, { llmCall });
  assert.ok(seen[1].content[1].image_url.url.startsWith('data:image/png;base64,'));
  assert.equal(r.profile.name, 'Rahul');
  assert.equal(r.profile.identifiers[0].value, 'AI 202');
});

test('mergeProfile drops resolved unclear', () => {
  const prev = P({ unclear: [{ field: 'flight number', message: 'm' }] });
  const m = mergeProfile(prev, { identifiers: [{ kind: 'flight', value: 'AI 202' }] });
  assert.equal(m.unclear.length, 0);
});

test('second pass: a name the stream dropped is recovered from the batch transcript', async () => {
  const sent = [];
  const { s, of } = mk({ sarvamKey: 'k' }, {
    createStt: () => ({ name: 'sarvam', pushPcm16k() {}, close() {} }),
    batchTranscribe: async (b64) => { sent.push(Buffer.from(b64, 'base64').length); return { text: "Rahul, dinner's ready, come downstairs." }; },
  });
  s.start(P());
  const frame = (ts, amp) => { const b = Buffer.alloc(8 + 3200); b.writeDoubleLE(ts, 0); for (let i = 0; i < 1600; i++) b.writeInt16LE(i % 2 ? amp : -amp, 8 + i * 2); return b; };
  for (let i = 0; i < 20; i++) s.onAudio(frame(1000 + i * 100, i > 5 ? 3000 : 5));
  s.handleTranscript('sv1', "Dinner's ready, come downstairs.", true, null, {});
  assert.equal(of('alert').length, 0, 'streamed text names nobody');
  await new Promise((r) => setImmediate(r));
  assert.equal(sent.length, 1);
  assert.ok(sent[0] > 44 + 2 * 16000, 'sends the line audio as a wav');
  assert.equal(of('alert').length, 1);
  assert.equal(of('alert')[0].alert.kind, 'direct');
  assert.equal(of('transcript').at(-1).text, "Rahul, dinner's ready, come downstairs.");
});

test('second pass: skipped when the stream already matched or nothing to listen for', async () => {
  let calls = 0;
  const { s } = mk({ sarvamKey: 'k' }, {
    createStt: () => ({ name: 'sarvam', pushPcm16k() {}, close() {} }),
    batchTranscribe: async () => { calls++; return { text: '' }; },
  });
  s.start(P());
  const b = Buffer.alloc(8 + 32000); b.writeDoubleLE(1, 0); s.onAudio(b);
  s.handleTranscript('sv1', "Rahul, dinner's ready", true, null, {});
  s.start(P({ name: null }));
  s.onAudio(b);
  s.handleTranscript('sv2', 'Please mind the gap', true, null, {});
  await new Promise((r) => setImmediate(r));
  assert.equal(calls, 0);
});
