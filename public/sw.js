// Minimal service worker: makes the site installable ("Add to Home Screen")
// without caching anything, so tickets, admin and API data are always fresh.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
