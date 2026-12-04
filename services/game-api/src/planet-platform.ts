import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

/** Keep the existing JSON/UTF-8/SHA-256 key bytes in both runtimes. */
export function hashPlanetJson(value: unknown): string {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) throw new TypeError('Expected JSON to hash');
  return bytesToHex(sha256(utf8ToBytes(serialized)));
}

export const randomPlanetId = () => crypto.randomUUID();

export function randomPlanetSamples(): number[] {
  return Array.from(crypto.getRandomValues(new Uint32Array(64)), value => value / 0x1_0000_0000);
}

export function randomPlanetRecoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_');
}
