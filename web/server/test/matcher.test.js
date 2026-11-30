import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spelledToDigits, normalizeText, findMatches, findPlace, findUnknownPlace, canon } from '../src/matcher.js';

const profile = {
  name: 'Rahul', aliases: ['Rahul bhai'],
  identifiers: [
    { kind: 'token', value: '46', label: 'Token', sensitive: false },
    { kind: 'flight', value: 'AI 202', label: 'Flight', sensitive: false },
    { kind: 'passport', value: 'K1234567', label: 'Passport', sensitive: true },
  ],
};

test('spelled English numbers', () => {
  assert.equal(spelledToDigits('forty six'), '46');
  assert.equal(spelledToDigits('forty-six'), '46');
  assert.equal(spelledToDigits('two zero two'), '202');
  assert.equal(spelledToDigits('one hundred and five'), '105');
  assert.equal(spelledToDigits('twenty one'), '21');
  assert.equal(spelledToDigits('double zero seven'), '007');
  assert.equal(spelledToDigits('please do it'), 'please do it');
  assert.equal(spelledToDigits('Token number seven'), 'token number 7');
});

test('Hindi number words and native digits', () => {
  assert.equal(spelledToDigits('छियालीस'), '46');
  assert.equal(spelledToDigits('टोकन चालीस'), 'टोकन 40');
  assert.equal(spelledToDigits('एक सौ छह'), '106');
  assert.equal(spelledToDigits('टोकन ४६'), 'टोकन 46');
  assert.equal(spelledToDigits('ਟੋਕਨ ੪੬'), 'ਟੋਕਨ 46');
  assert.equal(spelledToDigits('ek do teen'), '123');
});

test('name match is case/punctuation insensitive and whole-word', () => {
  assert.equal(findMatches(profile, "RAHUL, dinner's ready")[0].kind, 'direct');
  assert.equal(findMatches(profile, 'Rahul-bhai please come')[0].kind, 'direct');
  assert.equal(findMatches(profile, 'Rahulji come here').length, 0);
});

test('identifier match with spelled numbers', () => {
  assert.equal(findMatches(profile, 'Token forty six, go to bay 3')[0].value, '46');
  assert.equal(findMatches(profile, 'token number 46').length, 1);
  assert.equal(findMatches(profile, 'Token 146').length, 0);
  assert.equal(findMatches(profile, 'Token 47').length, 0);
  assert.equal(findMatches(profile, 'go to bay 46').length, 0, 'bare 46 without token framing is not a call');
  assert.equal(findMatches(profile, 'टोकन छियालीस')[0].value, '46');
});

test('flight and passport variants', () => {
  assert.equal(findMatches(profile, 'Flight AI-202 is delayed')[0].value, 'AI 202');
  assert.equal(findMatches(profile, 'ai202 boarding')[0].value, 'AI 202');
  assert.equal(findMatches(profile, 'flight A I two zero two')[0].value, 'AI 202');
  assert.equal(findMatches(profile, 'AI 2020').length, 0);
  const p = findMatches(profile, 'passport number K one two three four five six seven')[0];
  assert.equal(p.value, 'K1234567');
  assert.equal(p.sensitive, true);
});

test('places', () => {
  assert.deepEqual(findPlace('please go to counter three'), { kind: 'counter', value: '3' });
  assert.deepEqual(findPlace('gate नंबर 12'), { kind: 'gate', value: '12' });
  assert.deepEqual(findUnknownPlace('go to bay ... [inaudible]'), { kind: 'bay' });
  assert.equal(findUnknownPlace('go to bay 7'), null);
  assert.equal(findUnknownPlace('go to bay', false), null);
});

test('canon / normalizeText', () => {
  assert.equal(canon('AI-202'), 'ai202');
  assert.equal(normalizeText('Token, forty six!'), 'token 46');
});
