// Service worker minimal SIRENKU: tanpa cache, sehingga pembaruan langsung tampil.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
