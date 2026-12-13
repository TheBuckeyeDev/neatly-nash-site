// Keeps the phone installable. API calls always go to the network.
// Fonts can be reused when the driveway signal drops mid-quote.
// Icons are fetched fresh so a pin shows the current home screen mark, and the last copy stays for the driveway.

const CACHE = "neatly-os-static-v5";
const SHELL = "sortlight-shell-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key !== SHELL).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function isIcon(pathname) {
  return pathname.startsWith("/icon") || pathname.startsWith("/apple-icon") || pathname === "/apple-touch-icon.png" || pathname === "/favicon-32.png" || pathname === "/neatly-os-icon.svg";
}

async function reuse(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  const fresh = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || fresh;
}

async function currentIcon(request) {
  const cache = await caches.open(CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    return new Response("", { status: 504 });
  }
}

async function shell(request) {
  const cache = await caches.open(SHELL);
  try {
    const fresh = await fetch(request);
    if (fresh.ok) cache.put(request.mode === "navigate" ? "/" : request, fresh.clone());
    return fresh;
  } catch {
    const cached = (await cache.match(request)) || (await cache.match("/"));
    if (cached) return cached;
    return new Response("Offline. Open Neatly OS once while you have a signal, and it will open here next time.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate" || url.pathname.startsWith("/_next/static/")) {
    event.respondWith(shell(request));
    return;
  }
  if (url.pathname.startsWith("/fonts/") || url.pathname === "/opening.js") {
    event.respondWith(reuse(request));
    return;
  }
  if (isIcon(url.pathname)) {
    event.respondWith(currentIcon(request));
  }
});
