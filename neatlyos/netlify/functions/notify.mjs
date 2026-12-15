import { getStore } from "@netlify/blobs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LISTS = {
  commercial: {
    store: "commercial-notify",
    source: "neatlyos.com/commercial-waitlist"
  },
  iphone: {
    store: "iphone-notify",
    source: "neatlyos.com/notify"
  }
};

function bad(status, message) {
  return new Response(JSON.stringify({ ok: false, error: message }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

function normalizeList(value) {
  const list = String(value || "").trim().toLowerCase();
  return list === "commercial" ? "commercial" : "iphone";
}

export default async (request) => {
  if (request.method !== "POST") return bad(405, "POST only");

  let email = "";
  let bot = "";
  let page = "";
  let list = "iphone";
  const type = (request.headers.get("content-type") || "").toLowerCase();

  try {
    if (type.includes("application/json")) {
      const body = await request.json();
      email = String(body.email || "").trim();
      bot = String(body["bot-field"] || "");
      page = String(body.page || "").trim();
      list = normalizeList(body.list);
    } else {
      const form = await request.formData();
      email = String(form.get("email") || "").trim();
      bot = String(form.get("bot-field") || "");
      page = String(form.get("page") || "").trim();
      list = normalizeList(form.get("list"));
    }
  } catch {
    return bad(400, "Could not read the form.");
  }

  if (bot) {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
    });
  }

  if (!EMAIL.test(email)) return bad(400, "Need a valid email.");

  const route = LISTS[list];
  const store = getStore(route.store);
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await store.setJSON(id, {
    email,
    page,
    list,
    receivedAt: new Date().toISOString(),
    source: route.source
  });

  return new Response(JSON.stringify({ ok: true, id, list }), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
};

export const config = {
  path: "/api/notify"
};
