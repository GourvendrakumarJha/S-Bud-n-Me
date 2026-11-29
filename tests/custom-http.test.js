import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';

// Real API, encrypted cookie, adapter, and HTTPS transport; only network I/O is mocked.
const networkMock = `
import https from 'node:https';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
https.request = (url, init, callback) => {
  const req = new EventEmitter();
  req.end = body => {
    const parsed = JSON.parse(body);
    if (url !== 'https://api.provider.com/v1/chat/completions' || parsed.model !== 'org/model-1' || init.headers.Authorization !== 'Bearer fake-custom-http-key' || body.includes('fake-custom-http-key') || typeof init.lookup !== 'function' || init.agent !== false) {
      queueMicrotask(() => req.emit('error', new Error('Invalid custom request'))); return;
    }
    queueMicrotask(() => {
      const res = new PassThrough(); res.statusCode = 200; callback(res);
      res.end(JSON.stringify({ choices: [{ message: { content: 'Custom HTTP reply.' } }] }));
    });
  };
  return req;
};
globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: 'Native reply.' } }] }), { status: 200 });
`;

test('custom HTTP connect, native reconnect, chat, invalid URL and disconnect', async t => {
  const child = spawn(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(networkMock)}`, 'server.mjs'], {
    env: { ...process.env, NODE_ENV: 'production', PORT: '3109', SESSION_ENCRYPTION_KEY: randomBytes(32).toString('base64url'), OPENAI_API_KEY: '', ANTHROPIC_API_KEY: '', GEMINI_API_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(() => child.kill('SIGTERM'));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('API did not start')), 10000);
    child.stdout.on('data', data => { if (data.toString().includes('S-Bud is ready')) { clearTimeout(timer); resolve(); } });
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('exit', code => { if (code) { clearTimeout(timer); reject(new Error(`API exited: ${code}`)); } });
  });
  const root = 'http://127.0.0.1:3109';
  let cookie = '';
  async function connect(data) {
    const res = await fetch(`${root}/api/connections`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-sbud-client': 'web', Cookie: cookie }, body: JSON.stringify(data) });
    if (res.headers.get('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0];
    return res;
  }
  const invalid = await connect({ provider: 'custom', apiKey: 'fake-custom-http-key', baseUrl: 'https://127.0.0.1/v1', model: 'org/model-1' });
  assert.equal(invalid.status, 400);
  const connected = await connect({ provider: 'custom', apiKey: 'fake-custom-http-key', baseUrl: 'https://api.provider.com/v1', model: 'org/model-1' });
  assert.equal(connected.status, 200);
  assert.equal(connected.headers.get('cache-control'), 'no-store');
  const data = await connected.json();
  assert.equal(data.models.find(m => m.id === 'custom').name, 'org/model-1');
  assert.ok(!JSON.stringify(data).includes('fake-custom-http-key'));
  assert.ok(!cookie.includes('fake-custom-http-key'));
  const native = await connect({ provider: 'openai', apiKey: 'fake-native-http-key' });
  assert.equal(native.status, 200);
  const tokenConnection = await connect({ provider: 'custom', authType: 'bearer-token', accessToken: 'Bearer fake-custom-http-key', baseUrl: 'https://api.provider.com/v1', model: 'org/model-1' });
  assert.equal(tokenConnection.status, 200);
  assert.ok(!JSON.stringify(await tokenConnection.json()).includes('fake-custom-http-key'));
  assert.ok(!cookie.includes('fake-custom-http-key'));
  const invalidToken = await connect({ provider: 'custom', authType: 'bearer-token', accessToken: 'bad\r\ntoken', baseUrl: 'https://api.provider.com/v1', model: 'org/model-1' });
  assert.equal(invalidToken.status, 400);
  const status = await (await fetch(`${root}/api/status`, { headers: { Cookie: cookie } })).json();
  assert.equal(status.models.find(m => m.id === 'custom').available, true);
  const chat = await fetch(`${root}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ modelId: 'custom', context: 'Plants need sunlight.', messages: [{ role: 'user', content: 'Explain.' }], custom: { baseUrl: 'https://attacker.com', model: 'ignored' } }) });
  assert.equal(chat.status, 200);
  assert.equal((await chat.json()).reply, 'Custom HTTP reply.');
  const disconnect = await fetch(`${root}/api/connections`, { method: 'DELETE', headers: { 'x-sbud-client': 'web', Cookie: cookie } });
  assert.equal((await disconnect.json()).aiAvailable, false);
  assert.match(disconnect.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
});
