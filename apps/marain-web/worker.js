// build.mjs prepends cacheName, mediaCacheName, assets, and videoRange.
// App shell is precached; heavy /media/* clips and screenshots cache on demand across deploys.

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(assets.map(path => new Request(path, { cache: 'reload' })))))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('marain-') && key !== cacheName && key !== mediaCacheName) {
        await caches.delete(key)
      }
    }
    await self.clients.claim()
  })())
})

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

async function serveMedia(request, pathname) {
  const cache = await caches.open(mediaCacheName)
  let cached = await cache.match(pathname)
  if (!cached) {
    // Fetch full media object once (without Range) so future Range seeks work offline.
    try {
      const full = await fetch(new Request(pathname, { credentials: 'same-origin' }))
      if (full.ok && full.status === 200) {
        await cache.put(pathname, full.clone())
        cached = full
      } else {
        return full
      }
    } catch {
      return Response.error()
    }
  }
  if (pathname.endsWith('.mp4') && request.headers.has('Range')) {
    const file = await cached.blob()
    const range = videoRange(request.headers.get('Range'), file.size)
    if (range) return new Response(range.status === 206 ? file.slice(range.start, range.end + 1) : null, range)
  }
  return cached
}

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return

  if (url.pathname.startsWith('/media/')) {
    event.respondWith(serveMedia(event.request, url.pathname))
    return
  }

  if (assets.includes(url.pathname)) {
    event.respondWith(caches.open(cacheName).then(async cache => {
      const cached = await cache.match(url.pathname)
      return cached ?? fetch(event.request)
    }))
    return
  }

  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(event.request)
      } catch {
        const cache = await caches.open(cacheName)
        // Offline lesson paths (/learn/u/c) render from cached app shell + curriculum.json.
        if (/^\/learn\/\d+\/\d+$/.test(url.pathname)) {
          return (await cache.match('/')) ?? Response.error()
        }
        return (await cache.match('/404')) ?? (await cache.match('/')) ?? Response.error()
      }
    })())
  }
})
