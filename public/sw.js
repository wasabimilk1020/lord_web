/* Cache only the offline notice. Never cache account data, commands, or tokens. */
const CACHE = 'lord-offline-v1'
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(['/offline.html','/offline.css'])).then(() => self.skipWaiting()))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => (key.startsWith('lord-offline-') || key === 'lin2m-offline-v2') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  if (event.request.method === 'GET' && new URL(event.request.url).origin === self.location.origin && new URL(event.request.url).pathname === '/offline.css') {
    event.respondWith(caches.match('/offline.css').then(response => response || fetch(event.request)))
    return
  }
  if (event.request.method === 'GET' && event.request.mode === 'navigate' && new URL(event.request.url).origin === self.location.origin) {
    event.respondWith(fetch(event.request).catch(() => caches.match('/offline.html')))
  }
})

self.addEventListener('push', event => {
  let data = {}
  try { data = event.data?.json() || {} } catch { /* Always show a visible notification. */ }
  const title = typeof data.title === 'string' ? data.title : 'LORDNINE · 오류 알림'
  const options = {
    body: typeof data.body === 'string' ? data.body : '웹 앱에서 상태를 확인해 주세요.',
    icon: '/icon-192.png',
    ...(data.silent === true ? {silent: true} : {}),
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(async clients => {
    const client = clients.find(item => new URL(item.url).origin === self.location.origin)
    if (client) return client.focus()
    return self.clients.openWindow(self.registration.scope)
  }))
})
