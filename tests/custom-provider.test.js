import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCustomProvider, isPublicAddress, publicLookup } from '../custom-provider.mjs';
import { requestTutor } from '../ai.mjs';
import { createSessionStore } from '../session-store.mjs';
import { randomBytes } from 'node:crypto';

const custom = { baseUrl: 'https://api.provider.com/v1/', model: 'org/model-1:free' };
const options = { modelId: 'custom', custom, apiKey: 'fake-custom-key', tutorId: 'blaze', topic: 'Plants', context: 'Plants need sunlight.', messages: [{ role: 'user', content: 'Explain plants' }] };

test('custom config normalizes the base URL and preserves exact model IDs', () => {
  assert.deepEqual(validateCustomProvider(custom), { ...custom, baseUrl: 'https://api.provider.com/v1' });
  for (const baseUrl of ['http://api.provider.com/v1', 'https://localhost/v1', 'https://127.0.0.1/v1', 'https://2130706433/v1', 'https://169.254.169.254/v1', 'https://10.1.2.3/v1', 'https://[::1]/v1', 'https://[::ffff:127.0.0.1]/v1', 'https://api.provider.com:8443/v1', 'https://user:secret@api.provider.com/v1', 'https://api.provider.com/v1?key=secret', 'https://api.provider.com/v1#secret', 'https://api.provider.com/v1/chat/completions', 'https://service.internal/v1']) {
    assert.throws(() => validateCustomProvider({ ...custom, baseUrl }), undefined, baseUrl);
  }
  for (const model of ['', 'bad\nmodel', 'bad model', 'a'.repeat(161)]) assert.throws(() => validateCustomProvider({ ...custom, model }));
});

test('socket DNS rejects private, mapped, reserved, and mixed public/private answers', async () => {
  for (const address of ['127.0.0.1', '10.0.0.1', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '2001:db8::1', '192.0.2.1']) assert.equal(isPublicAddress(address), false, address);
  assert.equal(isPublicAddress('8.8.8.8'), true);
  const resolve = (addresses, all = false) => new Promise((resolve, reject) => publicLookup('api.provider.com', { all }, (err, address, family) => err ? reject(err) : resolve({ address, family }), async () => addresses));
  await assert.rejects(resolve([{ address: '8.8.8.8', family: 4 }, { address: '127.0.0.1', family: 4 }]), /public internet/);
  await assert.rejects(resolve([]), /public internet/);
  assert.deepEqual(await resolve([{ address: '8.8.8.8', family: 4 }]), { address: '8.8.8.8', family: 4 });
  assert.deepEqual((await resolve([{ address: '8.8.8.8', family: 4 }], true)).address, [{ address: '8.8.8.8', family: 4 }]);
});

test('custom adapter uses selected endpoint, model and Bearer key without leaking it into prompts', async () => {
  const reply = await requestTutor({ ...options, fetchImpl: async (url, init) => {
    assert.equal(url, 'https://api.provider.com/v1/chat/completions');
    assert.equal(init.headers.Authorization, 'Bearer fake-custom-key');
    assert.equal(init.redirect, 'error');
    const body = JSON.parse(init.body);
    assert.equal(body.model, custom.model);
    assert.equal(body.max_tokens, 1200);
    assert.match(body.messages[0].content, /Blaze/);
    assert.ok(!init.body.includes(options.apiKey));
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Custom tutor reply' } }] }) };
  } });
  assert.equal(reply, 'Custom tutor reply');
});

test('custom failures are sanitized and unsafe endpoints never send requests', async () => {
  let called = false;
  await assert.rejects(requestTutor({ ...options, custom: { ...custom, baseUrl: 'http://localhost' }, fetchImpl: async () => { called = true; } }));
  assert.equal(called, false);
  for (const status of [302, 401, 429, 500]) {
    await assert.rejects(requestTutor({ ...options, fetchImpl: async () => ({ ok: false, status, json: async () => { throw new Error(options.apiKey); } }) }), error => !error.message.includes(options.apiKey));
  }
  await assert.rejects(requestTutor({ ...options, fetchImpl: async () => ({ ok: true, json: async () => { throw new Error(options.apiKey); } }) }), /unreadable response/);
  await assert.rejects(requestTutor({ ...options, fetchImpl: async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: {} } }] }) }) }), /no text/);
});

test('custom credentials and config survive encrypted serverless sessions', () => {
  const env = { VERCEL: '1', SESSION_ENCRYPTION_KEY: randomBytes(32).toString('base64url') };
  const first = createSessionStore({ env });
  const second = createSessionStore({ env });
  let cookie;
  first.save({ headers: {} }, { cookie: (name, value) => { cookie = `${name}=${value}`; } }, { custom: options.apiKey }, custom);
  const { session } = second.read({ headers: { cookie } });
  assert.equal(session.keys.custom, options.apiKey);
  assert.equal(session.custom.model, custom.model);
  assert.equal(session.custom.baseUrl, 'https://api.provider.com/v1');
  assert.ok(!cookie.includes(options.apiKey));
});

test('custom format and authentication choices are validated and remain backward compatible', () => {
  assert.equal(validateCustomProvider(custom).format, undefined);
  for (const format of ['openai', 'anthropic', 'gemini']) {
    for (const authType of ['api-key', 'bearer-token']) {
      const normalized = validateCustomProvider({ ...custom, format, authType });
      assert.equal(normalized.format, format);
      assert.equal(normalized.authType, authType);
    }
  }
  for (const format of ['unknown', {}, '__proto__']) assert.throws(() => validateCustomProvider({ ...custom, format }));
  assert.throws(() => validateCustomProvider({ ...custom, authType: 'basic' }));
});

for (const format of ['anthropic', 'gemini']) {
  for (const authType of ['api-key', 'bearer-token']) {
    test(`custom ${format} uses its own request and response schema with ${authType}`, async () => {
      const reply = await requestTutor({ ...options, custom: { ...custom, format, authType }, fetchImpl: async (url, init) => {
        const body = JSON.parse(init.body);
        assert.ok(!init.body.includes(options.apiKey));
        if (authType === 'bearer-token') {
          assert.equal(init.headers.Authorization, `Bearer ${options.apiKey}`);
          assert.equal(init.headers['x-api-key'], undefined);
          assert.equal(init.headers['x-goog-api-key'], undefined);
        } else {
          assert.equal(init.headers.Authorization, undefined);
          assert.equal(init.headers[format === 'anthropic' ? 'x-api-key' : 'x-goog-api-key'], options.apiKey);
        }
        assert.equal(init.redirect, 'error');
        if (format === 'anthropic') {
          assert.equal(url, 'https://api.provider.com/v1/messages');
          assert.equal(body.model, custom.model);
          assert.equal(body.max_tokens, 1200);
          assert.match(body.system, /Blaze/);
          assert.equal(init.headers['anthropic-version'], '2023-06-01');
          return { ok: true, json: async () => ({ content: [{ type: 'text', text: 'Messages answer' }] }) };
        }
        assert.equal(url, 'https://api.provider.com/v1/models/org%2Fmodel-1%3Afree:generateContent');
        assert.match(body.systemInstruction.parts[0].text, /Blaze/);
        assert.equal(body.contents[0].role, 'user');
        assert.equal(body.generationConfig.maxOutputTokens, 1200);
        assert.equal(body.generationConfig.thinkingConfig, undefined);
        assert.equal(body.messages, undefined);
        return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ thought: true, text: 'hidden' }, { text: 'GenerateContent answer' }] } }] }) };
      } });
      assert.equal(reply, format === 'anthropic' ? 'Messages answer' : 'GenerateContent answer');
    });
  }
}
