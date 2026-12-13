// build.mjs supplies cacheName and assets. Activate only after old tabs close.
import { videoRange } from './js/range.js'

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(assets.map(path => new Request(path, { cache: 'reload' })))))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('marain-') && key !== cacheName) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !assets.includes(url.pathname)) return
  event.respondWith(caches.open(cacheName).then(async cache => {
    const cached = await cache.match(url.pathname)
    if (!cached) return fetch(event.request)
    if (url.pathname.endsWith('.mp4') && event.request.headers.has('Range')) {
      const file = await cached.blob()
      const range = videoRange(event.request.headers.get('Range'), file.size)
      if (range) return new Response(range.status === 206 ? file.slice(range.start, range.end + 1) : null, range)
    }
    return cached
  }))
})
