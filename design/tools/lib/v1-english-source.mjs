// mothership:dev-only
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// The phone study's ef4c2ee4 and the board study's 94a49ce0 contain identical English source.
export const V1_COPY_COMMIT = 'ef4c2ee449f6b0a5991814e18acf7ab42e73ef02';
export const V1_ENGLISH_SOURCE = `docs/design/v1-phone-source/${V1_COPY_COMMIT}/en.ts`;
const SHA256 = '69c21ed805e04bd481f8c5ca5e08d61df36c961d63c669ed586478b744ff402d';

export async function readV1EnglishSource(root) {
  const bytes = await readFile(resolve(root, V1_ENGLISH_SOURCE));
  if (createHash('sha256').update(bytes).digest('hex') !== SHA256) {
    throw new Error('the V1 English copy differs from its recorded refresh commit');
  }
  return bytes.toString('utf8');
}
