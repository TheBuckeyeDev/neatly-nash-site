import { getStore } from "@netlify/blobs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function bad(status, message) {
  return new Response(JSON.stringify({ ok: false, error: message }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

export default async (request) => {
  if (request.method !== "POST") return bad(405, "POST only");

  let email = "";
  let note = "";
  let bot = "";
  const type = (request.headers.get("content-type") || "").toLowerCase();

  try {
    if (type.includes("application/json")) {
      const body = await request.json();
      email = String(body.email || "").trim();
      note = String(body.note || "").trim();
      bot = String(body["bot-field"] || "");
    } else {
      const form = await request.formData();
      email = String(form.get("email") || "").trim();
      note = String(form.get("note") || "").trim();
      bot = String(form.get("bot-field") || "");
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
  if (!note) return bad(400, "Need a note.");

  const store = getStore("deletion-requests");
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await store.setJSON(id, {
    email,
    note,
    receivedAt: new Date().toISOString(),
    source: "neatlyos.com/delete"
  });

  return new Response(JSON.stringify({ ok: true, id }), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
};

export const config = {
  path: "/api/delete-request"
};
