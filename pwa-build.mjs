import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

export function studyPwa() {
  return {
    name: "sbud-offline-app",
    apply: "build",
    async closeBundle() {
      const dist = path.resolve("dist");
      async function walk(dir) {
        const entries = await readdir(dir, { withFileTypes: true });
        return (
          await Promise.all(
            entries.map((e) =>
              e.isDirectory()
                ? walk(path.join(dir, e.name))
                : [path.join(dir, e.name)],
            ),
          )
        ).flat();
      }
      const files = (await walk(dist)).filter(
        (f) => !f.endsWith("sw.js") && !f.endsWith(".map"),
      );
      const urls = files.map(
        (f) => "/" + path.relative(dist, f).replaceAll("\\", "/"),
      );
      const hash = createHash("sha256");
      for (const f of files) hash.update(await readFile(f));
      const version = hash.digest("hex").slice(0, 14);
      const source = `/* Generated app-shell cache. Never caches API requests, keys, or chat. */
const CACHE='sbud-app-${version}';
const ASSETS=${JSON.stringify(urls)};
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));});
// Wait for old windows to close before activating, avoiding mixed-version assets.
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sbud-app-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
 if(event.request.mode==='navigate'){
  event.respondWith(fetch(event.request).catch(()=>caches.open(CACHE).then(cache=>cache.match('/index.html'))));return;
 }
 if(ASSETS.includes(url.pathname))event.respondWith(caches.open(CACHE).then(cache=>cache.match(url.pathname)).then(hit=>hit||fetch(event.request)));
});
`;
      await writeFile(path.join(dist, "sw.js"), source);
    },
  };
}
