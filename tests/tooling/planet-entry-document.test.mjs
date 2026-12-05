import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {ENTRY_CONNECTION_MARKUP} from '../../design/phone-ui/components/entry-connection/entry-connection.mjs';
import {planetEntryDocumentPlugin, assertPlanetEntryDocument} from '../../scripts/planet-entry-document.mjs';
import {createHostedPreviewCsp, planetEntryGuardHash} from '../../scripts/hosted-preview-policy.mjs';

const path = fileURLToPath(new URL('../../apps/game/hosted/planet/index.html', import.meta.url));
const template = readFileSync(path, 'utf8');
const plugin = planetEntryDocumentPlugin().transformIndexHtml;
const project = 'gamen-mothership-staging';
const policy = createHostedPreviewCsp(project, undefined, {planetEntry: true});

test('the first served Planet document contains the canonical screen before entry code runs', () => {
  const html = plugin.handler(template, {filename: path});
  assert.ok(html.includes('<div id="planet-root">' + ENTRY_CONNECTION_MARKUP + '</div>'));
  assert.ok(html.indexOf('<script data-entry-guard>') < html.indexOf('<script type="module"'));
  assert.doesNotMatch(html, /Connecting to Planet|Preview state/);
  assertPlanetEntryDocument(html, policy);
  assert.throws(() => assertPlanetEntryDocument(html.replace(ENTRY_CONNECTION_MARKUP, ''), policy), /first paint/);
  assert.equal(plugin.handler(template, {filename: '/other/index.html'}), undefined);
});

test('only the exact early retry handler is admitted by the Planet document policy', () => {
  const previous = createHostedPreviewCsp(project);
  const allow = ` 'sha256-${planetEntryGuardHash}'`;
  assert.ok(policy.includes(allow));
  assert.equal(policy.replace(allow, ''), previous);
  const html = plugin.handler(template, {filename: path});
  assert.throws(() => assertPlanetEntryDocument(html, previous), /exact first-paint/);
});
