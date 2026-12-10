// Retire the older protected app's service worker on the same hosting origin.
// This file is served only for existing registrations; the exhibition registers none.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(key=>key.startsWith('mdcc-static-')).map(key=>caches.delete(key)));
 await self.registration.unregister();
})()));
