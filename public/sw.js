importScripts('https://storage.googleapis.com/workbox-cdn/releases/7.1.0/workbox-sw.js');
if (self.workbox) {
  workbox.core.skipWaiting();
  workbox.core.clientsClaim();
  workbox.precaching.precacheAndRoute([{url:'/',revision:'phase-zero-1'},{url:'/manifest.webmanifest',revision:'phase-zero-1'}]);
  workbox.routing.registerRoute(({request}) => request.destination === 'document', new workbox.strategies.NetworkFirst({cacheName:'khaneh-pages'}));
  // Supabase requests are deliberately never cached.
}
