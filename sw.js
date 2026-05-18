const SW_VERSION = 'fit-crm-sw-v1';

self.addEventListener('install', event => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(key => key.startsWith('fit-crm-') && key !== SW_VERSION)
        .map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  if (url.origin === 'https://fit-crm.onrender.com') {
    return;
  }

  if (event.request.method !== 'GET') {
    return;
  }

  return;
});
