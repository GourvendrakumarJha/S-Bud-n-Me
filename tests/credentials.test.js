import test from 'node:test';
import assert from 'node:assert/strict';
import { connectionCredential } from '../credentials.mjs';
import { createSessionStore } from '../session-store.mjs';
import { randomBytes } from 'node:crypto';

test('custom access tokens accept raw and prefixed Bearer values without double-prefixing', () => {
  for (const accessToken of ['fake.token/value+ok==', 'Bearer fake.token/value+ok==', '  bearer fake.token/value+ok==  ']) {
    assert.equal(connectionCredential({ provider: 'custom', authType: 'bearer-token', accessToken }), 'fake.token/value+ok==');
  }
  assert.equal(connectionCredential({ provider: 'custom', apiKey: 'fake-api-key' }), 'fake-api-key');
  assert.equal(connectionCredential({ provider: 'openai', apiKey: 'fake-native-api-key' }), 'fake-native-api-key');
});

test('invalid, ambiguous, unsupported, oversized and header-injection credentials fail closed', () => {
  const base = { provider: 'custom', authType: 'bearer-token' };
  for (const accessToken of ['', 'Bearer ', 'Basic secret', 'Bearer Bearer secret', 'two words', 'token\r\nx-header: secret', 'token\u0000', 'a'.repeat(2001), {}, null]) {
    assert.throws(() => connectionCredential({ ...base, accessToken }));
  }
  assert.throws(() => connectionCredential({ ...base, accessToken: 'fake', apiKey: 'also-fake' }));
  assert.throws(() => connectionCredential({ ...base, provider: 'anthropic', accessToken: 'fake' }));
  assert.throws(() => connectionCredential({ ...base, authType: 'basic', accessToken: 'fake' }));
  assert.throws(() => connectionCredential({ provider: '__proto__', apiKey: 'fake-valid-length-key' }));
});

test('long JWT-like custom tokens survive encrypted session round trips', () => {
  const env = { VERCEL: '1', SESSION_ENCRYPTION_KEY: randomBytes(32).toString('base64url') };
  const first = createSessionStore({ env });
  const second = createSessionStore({ env });
  const token = `fake.${'a'.repeat(1500)}.signature`;
  let cookie;
  first.save({ headers: {} }, { cookie: (name, value) => { cookie = `${name}=${value}`; } }, { custom: token }, { baseUrl: 'https://api.provider.com/v1', model: 'org/model' });
  assert.equal(second.read({ headers: { cookie } }).session.keys.custom, token);
  assert.ok(!cookie.includes(token));
});
