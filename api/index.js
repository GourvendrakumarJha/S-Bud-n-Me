import app from '../app.mjs';

// Explicit path forwarding works whether Vercel preserves the original request
// URL or supplies the rewritten function URL. Keep API routing same-origin.
export default function handler(req, res) {
  const url = new URL(req.url, 'https://sbud.internal');
  const forwarded = url.searchParams.get('__sbud_path');
  if (forwarded !== null) {
    url.searchParams.delete('__sbud_path');
    req.url = `/api/${forwarded}${url.search}`;
  }
  return app(req, res);
}
