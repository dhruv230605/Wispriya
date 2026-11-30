import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interpret, offlineSetup } from '../src/offline.js';
import { transcribeBatch } from '../src/setup.js';

const prof = (extra = {}) => ({
  name: 'Rahul', aliases: [], identifiers: [{ kind: 'token', value: '46', label: 'Token', sensitive: false }],
  situation: 'waiting for blood collection at the hospital', language: 'en', languageStyle: '', unclear: [], ...extra,
});

test('direct call', () => {
  const d = interpret(prof(), "Rahul, dinner's ready");
  assert.equal(d.relevant, true);
  assert.equal(d.kind, 'direct');
  assert.match(d.action, /dinner is ready/i);
});

test('broad blood collection', () => {
  const d = interpret(prof(), 'Everyone waiting for blood collection, please move to counter 3');
  assert.equal(d.kind, 'broad');
  assert.match(d.action, /counter 3/);
});

test('broad does not apply to someone else', () => {
  const d = interpret(prof({ situation: 'at the airport' }), 'Everyone waiting for blood collection, please move to counter 3');
  assert.equal(d.relevant, false);
});

test('unclear bay then follow-up', () => {
  const d = interpret(prof(), 'Token number 46 please go to bay ... [inaudible]');
  assert.equal(d.relevant, true);
  assert.equal(d.unclear.field, 'bay number');
  assert.equal(d.unclear.message, 'Token 46 was called. The bay number was unclear. Resend the bay number or the full announcement.');
  const f = interpret(prof(), 'Bay 7', { open: { match: d._match, placeKind: d._placeKind } });
  assert.equal(f.unclear, null);
  assert.match(f.action, /bay 7/);
});

test('other tokens are ignored', () => {
  assert.equal(interpret(prof(), 'Token 47 please go to bay 3').relevant, false);
});

test('Hindi templates', () => {
  const d = interpret(prof({ language: 'hi' }), 'Token 46, please go to counter 3');
  assert.match(d.headline, /टोकन 46/);
  assert.match(d.action, /काउंटर 3/);
});

test('passport call is sensitive and masked', () => {
  const p = prof({ identifiers: [{ kind: 'passport', value: 'K1234567', label: 'Passport', sensitive: true }] });
  const d = interpret(p, 'Passport number K1234567 please come to counter 5');
  assert.equal(d.sensitive, true);
  assert.ok(!d.headline.includes('K1234567'));
});

test('offline setup: name, token, flight, passport, train', () => {
  const p = offlineSetup(null, "Hi, I'm Priya. Token number 46, flight AI 202, train 12951, passport number K1234567. Waiting for blood collection.");
  assert.equal(p.name, 'Priya');
  const by = Object.fromEntries(p.identifiers.map((i) => [i.kind, i]));
  assert.equal(by.token.value, '46');
  assert.equal(by.flight.value, 'AI 202');
  assert.equal(by.train.value, '12951');
  assert.equal(by.passport.value, 'K1234567');
  assert.equal(by.passport.sensitive, true);
  assert.match(p.situation, /blood collection/);
  assert.equal(p.unclear.length, 0);
});

test('offline setup: Hinglish name, merge and unclear flight', () => {
  const prev = offlineSetup(null, 'main Rahul hoon, token 46');
  assert.equal(prev.name, 'Rahul');
  assert.equal(prev.languageStyle, 'Hinglish, Latin script');
  const p = offlineSetup(prev, 'my flight is tomorrow', { dictated: true, source: 'Wispr Flow' });
  assert.equal(p.name, 'Rahul');
  assert.equal(p.unclear[0].field, 'flight number');
  assert.match(p.unclear[0].message, /flight number from Wispr Flow was unclear/);
});

test('transcribeBatch without any key throws', async () => {
  await assert.rejects(() => transcribeBatch({}, 'AAAA', 'audio/webm'));
});
