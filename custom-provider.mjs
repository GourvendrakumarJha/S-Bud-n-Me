import https from 'node:https';
import { lookup } from 'node:dns/promises';
import ipaddr from 'ipaddr.js';

export function isPublicAddress(address) {
  try {
    const ip = ipaddr.process(address);
    return ip.range() === 'unicast';
  } catch { return false; }
}

export function validateCustomProvider(config) {
  if (!config || typeof config.baseUrl !== 'string' || config.baseUrl.length > 300 || typeof config.model !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:/@+-]{0,159}$/.test(config.model.trim())) {
    throw new Error('Enter an HTTPS API base URL and a valid model ID (up to 160 characters).');
  }
  if (config.format !== undefined && !['openai', 'anthropic', 'gemini'].includes(config.format)) throw new Error('Choose Chat Completions, Anthropic Messages, or Gemini GenerateContent as the API format.');
  if (config.authType !== undefined && !['api-key', 'bearer-token'].includes(config.authType)) throw new Error('Choose API key or Access / Bearer token authentication.');
  let url;
  try { url = new URL(config.baseUrl.trim()); } catch { throw new Error('Enter a valid HTTPS API base URL.'); }
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (url.protocol !== 'https:' || (url.port && url.port !== '443') || url.username || url.password || url.search || url.hash || !host.includes('.') || /(?:^|\.)(localhost|local|internal|test|invalid|example)$/.test(host) || (ipaddr.isValid(host) && !isPublicAddress(host))) {
    throw new Error('Use a public HTTPS API base URL on port 443, without credentials, query parameters, or fragments. Private and local endpoints are not supported.');
  }
  url.pathname = url.pathname.replace(/\/+$/, '');
  if (url.pathname.endsWith('/chat/completions')) throw new Error('Enter the API base URL, not the full /chat/completions endpoint.');
  if (url.pathname.endsWith('/messages') || url.pathname.endsWith(':generateContent')) throw new Error('Enter the API base URL, not the full messages or generateContent endpoint.');
  return { baseUrl: url.toString().replace(/\/$/, ''), model: config.model.trim(),
    ...(config.format !== undefined ? { format: config.format } : {}),
    ...(config.authType !== undefined ? { authType: config.authType } : {}) };

}

// Resolve at socket connection time and pin the validated result to that socket.
// No second DNS resolution, redirects, proxy environment, or shared connection pool.
export async function publicLookup(hostname, options, callback, resolve = lookup) {
  try {
    const addresses = await resolve(hostname, { all: true, verbatim: true });
    if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) throw new Error('Non-public endpoint');
    const chosen = addresses.find(a => !options.family || a.family === options.family);
    if (!chosen) throw new Error('No usable address');
    callback(null, options.all ? [chosen] : chosen.address, chosen.family);
  } catch { callback(new Error('Custom endpoint must resolve only to public internet addresses.')); }
}

export function customProviderFetch(url, init) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, {
      method: 'POST', headers: init.headers, signal: init.signal,
      lookup: publicLookup, agent: false,
    }, res => {
      // Never follow redirects: credentials may only reach the configured host.
      if (res.statusCode < 200 || res.statusCode >= 300) {
        res.resume();
        resolve({ ok: false, status: res.statusCode });
        return;
      }
      const chunks = [];
      let size = 0;
      res.on('data', chunk => {
        size += chunk.length;
        if (size > 2 * 1024 * 1024) {
          req.destroy(); res.destroy(); reject(new Error('Response too large')); return;
        }
        chunks.push(chunk);
      });
      res.on('error', reject);
      res.on('end', () => resolve({ ok: true, status: res.statusCode, json: async () => JSON.parse(Buffer.concat(chunks).toString('utf8')) }));
    });
    req.on('error', reject);
    req.end(init.body);
  });
}
