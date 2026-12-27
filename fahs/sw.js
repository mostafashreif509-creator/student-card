// بيخلي البرنامج يتثبت، ولو النت مقطوع بيعرض رسالة. مبيحفظش أي بيانات طلبة على الجهاز.
self.addEventListener("install", (e) => e.waitUntil(caches.open("fahs-2").then((c) => c.add("offline.html")).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate" && !e.request.url.includes("student.html")) e.respondWith(fetch(e.request.url, { cache: "no-store" }).catch(() => caches.match("offline.html")));
});
