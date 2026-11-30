import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createSessionStore, SESSION_AGE } from '../session-store.mjs';

function fixture() {
  let token;
  return {
    req: { headers: {} },
    res: { cookie(name, value, options) { token = `${name}=${value}`; this.options = options; }, clearCookie() { token = ''; } },
    get request() { return { headers: { cookie: token } }; },
    get token() { return token; },
  };
}

test('encrypted sessions survive independent instances without exposing plaintext', () => {
  const env = { VERCEL: '1', SESSION_ENCRYPTION_KEY: randomBytes(32).toString('base64url') };
  const first = createSessionStore({ env });
  const second = createSessionStore({ env });
  const f = fixture();
  first.save(f.req, f.res, { openai: 'fake-private-test-key', google: 'fake-google-test-key' });
  assert.equal(second.read(f.request).session.keys.openai, 'fake-private-test-key');
  assert.equal(second.read(f.request).session.keys.google, 'fake-google-test-key');
  assert.ok(!f.token.includes('fake-private'));
  assert.deepEqual([f.res.options.httpOnly, f.res.options.secure, f.res.options.sameSite, f.res.options.path], [true, true, 'strict', '/api']);
  const secondCookie = fixture();
  first.save(secondCookie.req, secondCookie.res, { openai: 'fake-private-test-key', google: 'fake-google-test-key' });
  assert.notEqual(f.token, secondCookie.token);
  second.clear(f.request, f.res);
  assert.equal(f.token, '');
});

test('tampering, wrong secrets, expired and oversized sessions fail closed', () => {
  let now = 1000;
  const env = { VERCEL: '1', SESSION_ENCRYPTION_KEY: randomBytes(32).toString('base64url') };
  const store = createSessionStore({ env, now: () => now });
  const f = fixture();
  store.save(f.req, f.res, { openai: 'fake-private-test-key' });
  const token = f.token;
  const tampered = token.slice(0, -10) + (token.at(-10) === 'A' ? 'B' : 'A') + token.slice(-9);
  assert.equal(store.read({ headers: { cookie: tampered } }).session, null);
  const other = createSessionStore({ env: { ...env, SESSION_ENCRYPTION_KEY: randomBytes(32).toString('base64url') } });
  assert.equal(other.read(f.request).session, null);
  assert.equal(store.read({ headers: { cookie: `sbud_session=${'a'.repeat(4000)}` } }).session, null);
  now += SESSION_AGE;
  assert.equal(store.read(f.request).session, null);
});

test('Vercel requires a valid shared encryption secret; local mode still works', () => {
  const blocked = createSessionStore({ env: { VERCEL: '1' } });
  assert.equal(blocked.available, false);
  const f = fixture();
  assert.throws(() => blocked.save(f.req, f.res, { openai: 'test' }), /SESSION_ENCRYPTION_KEY/);
  assert.throws(() => createSessionStore({ env: { SESSION_ENCRYPTION_KEY: 'short' } }), /32 random bytes/);
  const local = createSessionStore({ env: {} });
  local.save(f.req, f.res, { openai: 'test' });
  assert.equal(local.read(f.request).session.keys.openai, 'test');
  local.clear(f.request, f.res);
  assert.equal(local.read(f.request).session, null);
});
