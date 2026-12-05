import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {ENTRY_CONNECTION_MARKUP} from '../design/phone-ui/components/entry-connection/entry-connection.mjs';
import {planetEntryGuardHash} from './hosted-preview-policy.mjs';

const planetHtml = fileURLToPath(new URL('../apps/game/hosted/planet/index.html', import.meta.url));
const stylesheet = new URL('../design/phone-ui/components/entry-connection/entry-connection.css', import.meta.url);
const guardFile = new URL('./planet-entry-guard.js', import.meta.url);

function fillSlot(html, slot, content) {
  const marker = `<!-- ${slot} -->`;
  if (html.split(marker).length !== 2) throw Error(`The Planet document needs exactly one ${slot} slot.`);
  return html.replace(marker, () => content);
}

function entryHead() {
  const guard = readFileSync(guardFile, 'utf8');
  if (createHash('sha256').update(guard).digest('base64') !== planetEntryGuardHash) {
    throw Error('The entry error handler differs from its reviewed CSP hash.');
  }
  const css = readFileSync(stylesheet, 'utf8');
  return `<style data-entry-critical>${css}</style>\n<script data-entry-guard>${guard}</script>`;
}

export function assertPlanetEntryDocument(html, csp) {
  if (!html.includes(ENTRY_CONNECTION_MARKUP) || !html.includes(entryHead())) {
    throw Error('Planet first paint must contain the released entry screen and early retry handler.');
  }
  const scripts = csp?.split('; ').find(directive => directive.startsWith('script-src '))?.split(' ') ?? [];
  if (!scripts.includes(`'sha256-${planetEntryGuardHash}'`)) {
    throw Error('The Planet route must permit the exact first-paint retry handler.');
  }
}

/** Render the same component the entry adapter adopts, including when its JS bundle is slow. */
export function planetEntryDocumentPlugin() {
  return {
    name: 'planet-entry-document',
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        if (context.filename !== planetHtml) return;
        return fillSlot(fillSlot(html, 'planet-entry-head', entryHead()), 'planet-entry-screen', ENTRY_CONNECTION_MARKUP);
      },
    },
  };
}
