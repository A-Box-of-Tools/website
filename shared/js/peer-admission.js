const STORE = 'abox.pairing-admissions.v1';
const MAX_RECEIPTS = 64;
const MAX_GRANTS = 256;

export function validAdmissionToken(value) {
  return typeof value === 'string' && (/^[a-f0-9]{64}$/.test(value)
    || /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value));
}

/** Only the live host knows these grants; an invitation is never an admission. */
export class AdmissionGrants {
  constructor({ random = globalThis.crypto, limit = MAX_GRANTS } = {}) {
    this.random = random;
    this.limit = limit;
    this.tokens = new Set();
  }
  has(token) { return validAdmissionToken(token) && this.tokens.has(token); }
  issue(previous) {
    if (this.has(previous)) return previous;
    // Never evict an earlier approval or silently approve without remembering.
    if (this.tokens.size >= this.limit) return null;
    try {
      const token = Array.from(this.random.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
      this.tokens.add(token);
      return token;
    } catch { return null; }
  }
  revoke(token) { this.tokens.delete(token); }
  clear() { this.tokens.clear(); }
}

/** Remember recent approvals across tabs, with a page-local fallback if storage is blocked. */
export function createAdmissionCache({ storage = () => globalThis.localStorage, limit = MAX_RECEIPTS } = {}) {
  const memory = new Map();
  const key = (tool, code, route) => JSON.stringify([tool, code, route]);
  const stored = () => {
    try {
      const rows = JSON.parse(storage()?.getItem(STORE) || '[]');
      return new Map(Array.isArray(rows) ? rows.slice(-limit).filter(row => Array.isArray(row)
        && row.length === 2 && typeof row[0] === 'string' && row[0].length <= 256 && validAdmissionToken(row[1])) : []);
    } catch { return new Map(); }
  };
  return {
    read(tool, code, route) {
      const scope = key(tool, code, route);
      return stored().get(scope) ?? memory.get(scope) ?? null;
    },
    save(tool, code, route, token) {
      if (!validAdmissionToken(token)) return;
      const scope = key(tool, code, route), rows = stored();
      memory.delete(scope); memory.set(scope, token);
      while (memory.size > limit) memory.delete(memory.keys().next().value);
      rows.delete(scope); rows.set(scope, token);
      while (rows.size > limit) rows.delete(rows.keys().next().value);
      try { storage()?.setItem(STORE, JSON.stringify([...rows])); } catch {}
    },
  };
}

const MIN_PHRASE = 4;
const MAX_WRONG = 10;
const PROOF = /^[A-Za-z0-9_-]{43}$/;

/** One spelling for a phrase people say aloud: its case and spacing do not count. */
export const cleanPhrase = (value) => String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
export const validPhrase = (value) => [...cleanPhrase(value)].length >= MIN_PHRASE;
export const validProof = (value) => typeof value === 'string' && PROOF.test(value);

/**
 * What a joining device sends in place of the passphrase. It is bound to one
 * tool and one room, so a proof seen by one host opens no other, and it is
 * slow to compute so that a short phrase is not guessed cheaply from it.
 */
export async function phraseProof(tool, code, value) {
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey('raw', encoder.encode(cleanPhrase(value)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 200000,
    salt: encoder.encode(`abox-admission:${tool}:${code}`) }, material, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Whether the host lets a device in without being asked. `ask` never does,
 * `all` always does, and `phrase` does for a device that proves the phrase.
 * A device that is not let in here is not refused: the host is asked.
 *
 * Guessing is what a phrase invites, and every guess is a full connection, so
 * after ten wrong ones the phrase opens nothing until it is set again.
 */
export class AdmissionPolicy {
  constructor({ onPause = () => {} } = {}) {
    this.onPause = onPause;
    this.revision = 0;
    this.close();
  }
  close() {
    this.revision += 1;
    this.mode = 'ask';
    this.expected = null;
    this.wrong = 0;
  }
  async open({ tool, code, mode, phrase }) {
    this.close();
    if (mode === 'all') { this.mode = 'all'; return; }
    if (mode !== 'phrase' || !validPhrase(phrase)) return;
    const revision = this.revision;
    const expected = await phraseProof(tool, code, phrase);
    if (revision !== this.revision) return;
    this.mode = 'phrase';
    this.expected = expected;
  }
  admits(proof) {
    if (this.mode === 'all') return true;
    if (this.mode !== 'phrase' || !validProof(proof) || this.wrong >= MAX_WRONG) return false;
    if (proof === this.expected) return true;
    this.wrong += 1;
    if (this.wrong === MAX_WRONG) this.onPause();
    return false;
  }
}
