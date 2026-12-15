import assert from 'node:assert/strict';
import test from 'node:test';

import { discoveryResponse } from '../src/discovery.mjs';
import { registryRecord } from '../scripts/registry-record.mjs';

async function card(origin = 'https://mcp.abox.tools', version = '2.1.0+sha.4565b92a06d6') {
  const request = new Request(`${origin}/mcp/server-card`);
  return discoveryResponse(request, { build: { version } }, origin).json();
}

test('the registry record is the production card under its release number', async () => {
  const live = await card();
  const record = registryRecord(live);
  assert.equal(record.name, 'tools.abox/catalogue');
  assert.equal(record.version, '2.1.0');
  assert.deepEqual(record.remotes, [{ type: 'streamable-http', url: 'https://mcp.abox.tools/mcp' }]);
  for (const field of ['title', 'description', 'websiteUrl', 'icons', 'repository']) {
    assert.deepEqual(record[field], live[field], field);
  }
  assert.match(record.$schema, /\/server\.schema\.json$/);
});

test('a development, unreleased or renamed service is not offered to the registry', async () => {
  const live = await card();
  assert.throws(() => registryRecord({ ...live, name: 'io.github.someone/catalogue' }), /tools\.abox/);
  assert.throws(() => registryRecord({ ...live, description: 'x'.repeat(101) }), /description/);
  assert.throws(() => registryRecord({ ...live, remotes: [] }), /only address/);
  const dev = await card('https://mcp-dev.abox.tools');
  assert.throws(() => registryRecord(dev), /only address/);
  const dirty = await card('https://mcp.abox.tools', '2.1.0+sha.4565b92a06d6.dirty');
  assert.throws(() => registryRecord(dirty), /clean release build/);
});
