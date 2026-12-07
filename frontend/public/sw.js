// Service worker: keeps thumbnails and previews on disk so a reload does not
// download them again.
//
// Their URLs are presigned, so the query string differs on every page load
// and the HTTP cache of the browser never hits. This cache is keyed by the
// path alone, which is unique per photo and whose content never changes.

// also deleted by name from the page on logout (src/lib/photoCache.ts)
const CACHE = 'photos'

// path of a thumbnail or preview in the bucket, whatever the bucket is
const DERIVATIVE = /\/photos\/[^/]+\/(thumb|preview)\.webp$/

// take over as soon as installed, without waiting for old tabs to close
self.addEventListener('install', () => self.skipWaiting())
// and handle the page that installed it, not only the next ones
self.addEventListener('activate', (event) =>
  event.waitUntil(self.clients.claim()),
)

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  // anything else goes to the network untouched
  if (event.request.method !== 'GET' || !DERIVATIVE.test(url.pathname)) return
  event.respondWith(serve(url))
})

async function serve(url) {
  const cache = await caches.open(CACHE)
  // the signature is left out of the key
  const key = url.origin + url.pathname
  const stored = await cache.match(key)
  if (stored) return stored

  // cors mode: an <img> asks in no-cors mode, whose opaque responses are
  // charged megabytes of padding each against the storage quota
  const response = await fetch(url, { mode: 'cors' })
  if (response.ok) await cache.put(key, response.clone())
  return response
}
