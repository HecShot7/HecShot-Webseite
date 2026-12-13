/* SIDEQUEST service worker – generated at build time */
const VERSION = '__VERSION__'
const CACHE = 'sidequest-' + VERSION
const ASSETS = __ASSETS__

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sidequest-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // never cache foreign hosts (Supabase API, tiles, geocoder) – private data and live state stay online-only
  if (url.origin !== self.location.origin) return
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('./index.html', copy))
          return res
        })
        .catch(() => caches.match('./index.html')),
    )
    return
  }
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        }),
    ),
  )
})

// ---------------------------------------------------------------- Web Push
// Payload (encrypted to this device by the Web Push protocol): { title, body, url, tag }
self.addEventListener('push', (e) => {
  let data = {}
  try { data = e.data ? e.data.json() : {} } catch { data = { body: e.data ? e.data.text() : '' } }
  const title = data.title || 'SIDEQUEST'
  e.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      tag: data.tag || 'sidequest',
      renotify: !!data.tag && data.tag.startsWith('chat-'),
      icon: './icons/icon-192.png',
      badge: './icons/badge-96.png',
      data: { url: typeof data.url === 'string' && data.url.startsWith('#/') ? data.url : '#/' },
    }),
  )
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const target = new URL('./' + (e.notification.data?.url || '#/'), self.registration.scope).href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => w.url.startsWith(self.registration.scope))
      if (win) return win.focus().then((w) => w.navigate ? w.navigate(target) : w)
      return self.clients.openWindow(target)
    }),
  )
})

// the browser rotated the subscription: tell the open app to register the new one
self.addEventListener('pushsubscriptionchange', (e) => {
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((wins) => wins.forEach((w) => w.postMessage({ type: 'push-resubscribe' }))),
  )
})
