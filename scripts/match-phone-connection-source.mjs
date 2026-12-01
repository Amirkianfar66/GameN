// Exact hosted component registrations. Integration reviews these bytes separately from the visual gate.
import {createHash} from 'node:crypto';
import {lstatSync, readFileSync} from 'node:fs';
import {posix, resolve} from 'node:path';

export const STEP1_MATCH_PHONE_CONNECTION_SOURCE = 'docs/integration/match-phone-screens-source-2026-12-01.json';
const STEP1_MATCH_PHONE_CONNECTION_SHA256 = '972e2152e98252b5209eb5b8e87aaeae0cbabd575d0fa72170560852bb9b38ac';
export const MATCH_PHONE_CONNECTION_SOURCE = 'docs/integration/match-review-with-travel-source-2026-12-01.json';
const MATCH_PHONE_CONNECTION_SHA256 = '74f9e627dfc0f14fc44340c859bcd9fad366772e2c2361a5f01a95b664e717a5';
const verified = new WeakSet();
const sha = value => createHash('sha256').update(value).digest('hex');
const check = (ok, message) => {if (!ok) throw Error(`Food consumer source: ${message}`);};
function read(root, path) {
  check(typeof path === 'string' && path.length > 0 && !path.startsWith('/') && !path.includes('\\') &&
    posix.normalize(path) === path && path !== '.' && !path.startsWith('../'), 'invalid source path');
  let current = resolve(root);
  const parts = path.split('/');
  for (const [index, part] of parts.entries()) {
    current = resolve(current, part);
    const stat = lstatSync(current);
    check(!stat.isSymbolicLink() && (index === parts.length - 1 ? stat.isFile() : stat.isDirectory()),
      `regular file required: ${path}`);
  }
  return readFileSync(current);
}
function pin(root, path, entry, mismatch = 'content differs') {
  check(entry && /^[a-f0-9]{64}$/.test(entry.sha256) && Number.isSafeInteger(entry.bytes) && entry.bytes > 0,
    `invalid identity: ${path}`);
  const bytes = read(root, path);
  check(bytes.length === entry.bytes && sha(bytes) === entry.sha256, `${mismatch}: ${path}`);
  return bytes;
}
function freeze(value) {
  if (value && typeof value === 'object') {for (const child of Object.values(value)) freeze(child); Object.freeze(value);}
  return value;
}

function exists(root, path) {
  try { lstatSync(resolve(root, path)); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

export function readMatchPhoneConnectionSource(root) {
  const successor = exists(root, MATCH_PHONE_CONNECTION_SOURCE);
  const registration = successor ? MATCH_PHONE_CONNECTION_SOURCE : STEP1_MATCH_PHONE_CONNECTION_SOURCE;
  if (!exists(root, registration)) return null;
  const bytes = read(root, registration);
  const expected = successor ? MATCH_PHONE_CONNECTION_SHA256 : STEP1_MATCH_PHONE_CONNECTION_SHA256;
  check(sha(bytes) === expected, 'match phone registration hash differs');
  const record = JSON.parse(bytes);
  check(record.schema === 'mothership.match-phone-connection-source/1' && record.status === 'technical-source-registration',
    'invalid match phone registration');
  if (successor) {
    const parent = record.parentRegistration;
    check(parent?.path === STEP1_MATCH_PHONE_CONNECTION_SOURCE && parent.sha256 === STEP1_MATCH_PHONE_CONNECTION_SHA256,
      'match phone registration parent differs');
    pin(root, parent.path, parent);
  }
  for (const [path, entry] of Object.entries(record.files)) {
    pin(root, path, entry);
    for (const prior of [entry.previous, ...entry.earlier]) {
      check(prior.path === `docs/integration/match-phone-predecessors/${prior.sha256}` ||
        ['candidate', 'historical'].some(kind => prior.path === `design/releases/${kind}-blobs/${prior.sha256}`),
        `invalid match phone predecessor: ${path}`);
      pin(root, prior.path, prior, 'previous content differs');
    }
  }
  for (const group of [record.inputs, record.evidence]) {
    for (const [path, entry] of Object.entries(group)) pin(root, path, entry);
  }
  freeze(record); verified.add(record); return record;
}

export function acceptsMatchPhoneConnectionSource(record, path, expected, actual) {
  if (!record || !verified.has(record) || !Object.hasOwn(record.files, path)) return false;
  const entry = record.files[path];
  return actual === entry.sha256 && (entry.previous.sha256 === expected || entry.earlier.some(prior => prior.sha256 === expected));
}
