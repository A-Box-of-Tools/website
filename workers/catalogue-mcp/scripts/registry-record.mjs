// Write the Official MCP Registry record for the catalogue that is live now.
//
//     node scripts/registry-record.mjs
//
// The record is made from production's own server card rather than from this
// checkout. A registry entry cannot be edited once published, so it should
// describe the service a client will reach, not a build that may never ship,
// and there is then no second copy of the name, description or address to keep.
// This only writes the ignored generated/server.json. Publishing it is a
// separate step that needs the domain's signing key; the README has both.

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CARD = 'https://mcp.abox.tools/mcp/server-card';
const ENDPOINT = 'https://mcp.abox.tools/mcp';
const SCHEMA = 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json';

export function registryRecord(card) {
  // The registry grants tools.abox/* to whoever proves control of abox.tools,
  // and that namespace is the whole reason for this record.
  if (!/^tools\.abox\/[a-zA-Z0-9._-]+$/.test(card.name)) {
    throw new Error('The card must be named under tools.abox/, the namespace abox.tools can prove');
  }
  // The commit identifies a deployment; the registry orders releases. A dirty
  // build has no release to name, so it is refused along with anything unknown.
  const version = /^(\d+\.\d+\.\d+)\+sha\.[0-9a-f]{12}$/.exec(card.version)?.[1];
  if (!version) throw new Error(`The live service is not a clean release build: ${card.version}`);
  for (const field of ['title', 'description']) {
    if (typeof card[field] !== 'string' || !card[field] || card[field].length > 100) {
      throw new Error(`The registry needs a ${field} of 1 to 100 characters`);
    }
  }
  if (card.remotes?.length !== 1 || card.remotes[0].type !== 'streamable-http'
      || card.remotes[0].url !== ENDPOINT) {
    throw new Error(`The card must name ${ENDPOINT} as its only address`);
  }
  const { name, title, description, websiteUrl, icons, repository, remotes } = card;
  return { $schema: SCHEMA, name, title, description, version, websiteUrl, icons, repository, remotes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const response = await fetch(CARD);
  if (!response.ok) throw new Error(`${CARD} answered ${response.status}`);
  const record = registryRecord(await response.json());
  const out = fileURLToPath(new URL('../generated/server.json', import.meta.url));
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(record, null, 2) + '\n');
  console.log(`${record.name} ${record.version} -> ${out}`);
}
