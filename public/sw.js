// Rummage service worker. Hand-written to avoid a build plugin.
// - Pages: network first, falling back to the cached shell, so updates arrive on the next load.
// - Built assets (hashed names, never change): cache first.
// - Internet Archive: never touched. Audio uses range requests and can be hundreds of MB,
//   and thumbnails are opaque responses that cost a lot of quota.
const SHELL = 'rummage-shell-v3'
const ASSETS = 'rummage-assets-v3'
const MAX_ASSETS = 80

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(['./', './manifest.webmanifest', './favicon.svg', './icons/icon-192.png']))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function trim(cache) {
  const keys = await cache.keys()
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) await cache.delete(k)
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(SHELL).then((c) => c.put('./', copy))
          }
          return res
        })
        .catch(() => caches.match('./', { cacheName: SHELL }).then((r) => r ?? Response.error())),
    )
    return
  }

  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.open(ASSETS).then(async (cache) => {
        const hit = await cache.match(req)
        if (hit) return hit
        const res = await fetch(req)
        if (res.ok) {
          await cache.put(req, res.clone())
          trim(cache)
        }
        return res
      }),
    )
    return
  }

  // Icons, manifest and the rest of public/: cached copy, refreshed in the background.
  event.respondWith(
    caches.open(SHELL).then(async (cache) => {
      const hit = await cache.match(req)
      const fresh = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone())
          return res
        })
        .catch(() => hit ?? Response.error())
      return hit ?? fresh
    }),
  )
})
