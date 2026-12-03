// Lighthouse family sync: a tiny store for the installed app, so a family's profiles and progress
// follow them across phones and tablets. A family is named by its code, which the app makes up and
// people type on each device. The server keeps only a hash of the code.
//
//   GET    /pull?since=N  every doc changed after N: { docs: [{ id, seq, data }], more }
//   PUT    /doc/<id>      save a doc (JSON body): { seq }
//   DELETE /doc/<id>      remove a doc: { seq }
//
// Every request carries the family code in the X-Family header.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Family",
  "Access-Control-Max-Age": "86400"
};
const PAGE = 500;
const MAX_DOC = 512 * 1024;
const MAX_DOCS = 3000;

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" }
});

async function famOf(code) {
  const bytes = new TextEncoder().encode("lighthouse:" + code);
  const h = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// Each write takes the family's next seq number. D1 runs one write at a time, so the numbers never repeat.
const WRITE = `INSERT INTO docs (fam, id, data, seq)
  VALUES (?1, ?2, ?3, (SELECT COALESCE(MAX(seq), 0) + 1 FROM docs WHERE fam = ?1))
  ON CONFLICT (fam, id) DO UPDATE SET data = excluded.data, seq = excluded.seq
  RETURNING seq`;

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url);
    if (url.pathname === "/") return json({ ok: true, app: "lighthouse-sync" });
    const code = (req.headers.get("X-Family") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length < 12 || code.length > 40) return json({ error: "family code missing" }, 401);
    const fam = await famOf(code);

    if (url.pathname === "/pull" && req.method === "GET") {
      const since = Math.max(0, Math.floor(+url.searchParams.get("since") || 0));
      const { results } = await env.DB.prepare("SELECT id, data, seq FROM docs WHERE fam = ? AND seq > ? ORDER BY seq LIMIT ?")
        .bind(fam, since, PAGE).all();
      return json({ docs: results.map(r => ({ id: r.id, seq: r.seq, data: r.data == null ? null : JSON.parse(r.data) })), more: results.length === PAGE });
    }

    const m = url.pathname.match(/^\/doc\/([A-Za-z0-9_.-]{1,100})$/);
    if (m && req.method === "PUT") {
      const body = await req.text();
      if (body.length > MAX_DOC) return json({ error: "too big" }, 413);
      try { JSON.parse(body); } catch (e) { return json({ error: "not JSON" }, 400); }
      const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM docs WHERE fam = ?").bind(fam).first("n");
      if (n >= MAX_DOCS) {
        const had = await env.DB.prepare("SELECT 1 AS x FROM docs WHERE fam = ? AND id = ?").bind(fam, m[1]).first("x");
        if (!had) return json({ error: "family is full" }, 413);
      }
      const seq = await env.DB.prepare(WRITE).bind(fam, m[1], body).first("seq");
      return json({ seq });
    }
    if (m && req.method === "DELETE") {
      const seq = await env.DB.prepare(WRITE).bind(fam, m[1], null).first("seq");
      return json({ seq });
    }
    return json({ error: "not found" }, 404);
  }
};
