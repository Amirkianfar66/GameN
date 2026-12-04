import assert from 'node:assert/strict';
import test from 'node:test';
import {stagingEntryDestination} from '../../apps/game/hosted/staging-entry.mjs';

const root = 'https://gamen-mothership-staging.web.app/';
function target(path, saved, pending) {
  const values = {'mothership:connected-resume': saved, 'mothership:unsettled-requests': pending};
  return stagingEntryDestination(new URL(path, root), key => JSON.stringify(values[key]));
}

test('all fresh regular staging entry points open the live Planet match client', () => {
  for (const path of ['/', '/?as=host', '/?as=player', '/?as=display',
    'https://gamen-mothership-staging.firebaseapp.com/']) {
    assert.equal(target(path), root + 'planet/');
  }
  assert.equal(target('http://localhost:5000/?as=host'), null);
});

test('existing V1 tabs recover on their own surface and unsettled requests keep their original path', () => {
  for (const device of ['host', 'player', 'display']) {
    const saved = {device, matchId: 'old-match'};
    assert.equal(target('/?as=' + device, saved), null);
    assert.equal(target('/', saved), '/?as=' + device);
  }
  assert.equal(target('/?as=host', {device: 'player', matchId: 'old-match'}), root + 'planet/');
  assert.equal(target('/?as=host', null, {create: {requestId: 'previous-request'}}), null);
  assert.equal(target('/?as=player', null, {join: {requestId: 'previous-request'}}), null);
});
