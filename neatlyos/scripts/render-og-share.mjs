#!/usr/bin/env node
// Build-only. Renders scripts/og-share.html to assets/og-share-v4.png (1200×630).
// Also copies to v2, assets/og-share.png, and og.png for stale scrapers.
// Not run on Netlify. Needs system Chrome and ffmpeg.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL("..", import.meta.url)));
const htmlPath = "/scripts/og-share.html";
const outShare = join(root, "assets", "og-share-v4.png");
const outV3 = join(root, "assets", "og-share-v3.png");
const outV2 = join(root, "assets", "og-share-v2.png");
const outPrior = join(root, "assets", "og-share.png");
const outLegacy = join(root, "og.png");
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const types = {
  ".html": "text/html; charset=utf-8",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

function serve() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const reqUrl = new URL(req.url, "http://127.0.0.1");
      const file = join(root, decodeURIComponent(reqUrl.pathname.replace(/^\//, "")));
      if (!file.startsWith(root)) {
        res.writeHead(403);
        res.end();
        return;
      }
      try {
        const body = readFileSync(file);
        res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
        res.end(body);
      } catch {
        res.writeHead(404);
        res.end();
      }
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHttp(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      /* Chrome is still booting */
    }
    await wait(100);
  }
  throw new Error(`No DevTools at ${url}`);
}

function cdp(ws) {
  let nextId = 1;
  const pending = new Map();
  const eventWaiters = new Map();
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method && eventWaiters.has(msg.method)) {
      const waiters = eventWaiters.get(msg.method);
      eventWaiters.delete(msg.method);
      for (const resolve of waiters) resolve(msg.params);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  send.wait = (method) =>
    new Promise((resolve) => {
      const list = eventWaiters.get(method) || [];
      list.push(resolve);
      eventWaiters.set(method, list);
    });
  return send;
}

const server = await serve();
const port = server.address().port;
const pageUrl = `http://127.0.0.1:${port}${htmlPath}`;
const dbgPort = 9333;
const userData = mkdtempSync(join(tmpdir(), "og-chrome-"));
const chromeProc = spawn(chrome, [
  "--headless=new",
  `--remote-debugging-port=${dbgPort}`,
  `--user-data-dir=${userData}`,
  "--disable-gpu",
  "--no-sandbox",
  "--hide-scrollbars",
  "--force-device-scale-factor=2",
  "--window-size=1200,630",
  "about:blank",
], { stdio: ["ignore", "pipe", "pipe"] });

try {
  await waitForHttp(`http://127.0.0.1:${dbgPort}/json/version`);
  const target = await fetch(`http://127.0.0.1:${dbgPort}/json/new?${pageUrl}`, { method: "PUT" }).then((r) => r.json());
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  const send = cdp(ws);
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1200,
    height: 630,
    deviceScaleFactor: 2,
    mobile: false,
  });
  const loaded = send.wait("Page.loadEventFired");
  await send("Page.navigate", { url: pageUrl });
  await Promise.race([loaded, wait(4000)]);
  await send("Runtime.evaluate", {
    expression: `Promise.all([
      document.fonts.ready,
      new Promise((resolve) => {
        const img = document.querySelector("img");
        if (!img) resolve();
        else if (img.complete && img.naturalWidth) resolve();
        else img.addEventListener("load", resolve, { once: true });
      })
    ])`,
    awaitPromise: true,
  });
  await wait(200);
  const shot = await send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 },
  });
  ws.close();

  const tmp2x = join(root, "assets", ".og-share-2x.png");
  writeFileSync(tmp2x, Buffer.from(shot.data, "base64"));
  await new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", [
      "-y",
      "-i",
      tmp2x,
      "-vf",
      "scale=1200:630:flags=lanczos",
      "-frames:v",
      "1",
      "-update",
      "1",
      outShare,
    ], { stdio: "inherit" });
    ff.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}`))));
  });
  unlinkSync(tmp2x);
  copyFileSync(outShare, outV3);
  copyFileSync(outShare, outV2);
  copyFileSync(outShare, outPrior);
  copyFileSync(outShare, outLegacy);
  console.log(`Wrote ${outShare}, ${outV2}, ${outPrior}, and ${outLegacy}`);
} finally {
  chromeProc.kill("SIGKILL");
  await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  rmSync(userData, { recursive: true, force: true });
}
