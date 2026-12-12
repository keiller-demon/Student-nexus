// Network only, with a friendly offline page. Private data is never cached.
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () => new Response("<meta name=viewport content='width=device-width'><p style='font-family:sans-serif;padding:2rem'>You're offline. Reconnect and reload.</p>", { headers: { "Content-Type": "text/html; charset=utf-8" } }),
    ),
  );
});
