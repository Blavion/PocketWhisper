const APP_CACHE = 'pocket-whisper-app-v2'
const MODEL_CACHE = 'pocket-whisper-models-v2'
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/favicon.ico', '/icon.svg', '/maskable-icon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP_CACHE).then((cache) => cache.addAll(APP_SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== APP_CACHE && key !== MODEL_CACHE) {
            return caches.delete(key)
          }

          return Promise.resolve(false)
        }),
      ),
    ),
  )

  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return

  const requestUrl = new URL(event.request.url)

  if (event.request.mode === 'navigate') {
    event.respondWith(handleNavigationRequest(event.request))
    return
  }

  if (
    requestUrl.origin === self.location.origin &&
    (requestUrl.pathname.endsWith('.js') ||
      requestUrl.pathname.endsWith('.css') ||
      requestUrl.pathname.endsWith('.html') ||
      requestUrl.pathname.endsWith('.svg') ||
      requestUrl.pathname.endsWith('.ico') ||
      requestUrl.pathname.endsWith('.webmanifest') ||
      requestUrl.pathname.endsWith('.wasm'))
  ) {
    event.respondWith(staleWhileRevalidate(event.request, APP_CACHE))
    return
  }

  if (
    requestUrl.origin === 'https://huggingface.co' ||
    requestUrl.hostname.endsWith('.huggingface.co')
  ) {
    event.respondWith(cacheFirst(event.request, MODEL_CACHE))
  }
})

async function handleNavigationRequest(request) {
  try {
    const response = await fetch(request)
    const cache = await caches.open(APP_CACHE)
    cache.put('/index.html', response.clone())
    return response
  } catch {
    const cachedIndex = await caches.match('/index.html')
    return cachedIndex || Response.error()
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)

  const networkFetch = fetch(request)
    .then((response) => {
      if (response.ok) {
        cache.put(request, response.clone())
      }

      return response
    })
    .catch(() => cached)

  return cached || networkFetch
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)

  if (cached) {
    return cached
  }

  const response = await fetch(request)

  if (response.ok || response.type === 'opaque') {
    cache.put(request, response.clone())
  }

  return response
}
