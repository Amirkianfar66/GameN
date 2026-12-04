import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { hashPlanetJson, randomPlanetId, randomPlanetRecoveryCode, randomPlanetSamples } from '../dist/planet-platform.js';

test('portable Planet hashing keeps the exact historical persisted key bytes', () => {
  for (const value of [
    ['uid-1', 'request-1'],
    ['match-1', 'phase-1', 'deadline-1'],
    ['planet-bot', [0, 0.125, 0.999999999], 1, 23],
    { operation: 'requestAdmission', displayName: 'Héloïse 🚀 / 宇宙' },
    ['a lone surrogate', '\ud800'],
    null,
  ]) {
    assert.equal(hashPlanetJson(value), createHash('sha256').update(JSON.stringify(value)).digest('hex'));
  }
});

test('portable randomness keeps the canonical identifier and sample domains', () => {
  assert.match(randomPlanetId(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.match(randomPlanetRecoveryCode(), /^[A-Za-z0-9_-]{32}$/);
  const samples = randomPlanetSamples();
  assert.equal(samples.length, 64);
  for (const value of samples) {
    assert.ok(value >= 0 && value < 1);
    assert.ok(Number.isInteger(value * 0x1_0000_0000));
  }
});
