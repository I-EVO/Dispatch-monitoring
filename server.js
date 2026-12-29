"use strict";
/*
  I.EVO Dispatch & Logistics, prototype server for Render.

  - Serves the app (public/index.html).
  - POST /api/km asks Google Gemini for a road distance in km. The API key is read ONLY from the
    GEMINI_API_KEY environment variable set in the Render dashboard. It is never written to a file,
    never sent to the browser and never logged.
  - The browser cannot send its own prompt: it sends the place names, and the server builds the question,
    so the endpoint cannot be used as a general-purpose Gemini proxy.
  - No dependencies: plain Node 20+.
*/
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 3000;
const API_KEY = process.env.GEMINI_API_KEY || "";
const MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";
const API_URL = "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent?key=" + API_KEY;
const PER_MINUTE = Number(process.env.KM_PER_MINUTE) || 10;
const PER_DAY = Number(process.env.KM_PER_DAY) || 500;
const PUBLIC = path.join(__dirname, "public");

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".json": "application/json" };
const SECURITY = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
  "X-Frame-Options": "SAMEORIGIN"
};

function send(res, code, body, type, extra) {
  res.writeHead(code, Object.assign({ "Content-Type": type || "application/json" }, SECURITY, extra || {}));
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const hits = new Map();
let day = new Date().toDateString(), dayCount = 0;
function allowed(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (new Date().toDateString() !== day) { day = new Date().toDateString(); dayCount = 0; }
  if (list.length >= PER_MINUTE || dayCount >= PER_DAY) { hits.set(ip, list); return false; }
  list.push(now); hits.set(ip, list); dayCount++;
  if (hits.size > 5000) hits.clear();
  return true;
}
function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
function prompt(kind, from, to, where) {
  return kind === "covered"
    ? "A goods truck left " + from + " for " + to + ", India, by the usual truck route. It is now at: " + where + ". Estimate the road distance in km it has covered from the start so far. Answer only JSON: {\"km\": number, \"note\": \"one short line on the route assumed\"}."
    : "Estimate the road distance in km by the usual truck route from " + from + " to " + to + ", India. Answer only JSON: {\"km\": number, \"note\": \"one short line on the route assumed\"}.";
}
function readBody(req, limit) {
  return new Promise((ok, no) => {
    let n = 0; const parts = [];
    req.on("data", (c) => { n += c.length; if (n > limit) { no(new Error("too_large")); req.destroy(); } else parts.push(c); });
    req.on("end", () => ok(Buffer.concat(parts).toString("utf8")));
    req.on("error", no);
  });
}

async function km(req, res) {
  if (!API_KEY) return send(res, 503, { code: "not_configured" });
  const origin = req.headers.origin, host = req.headers.host;
  if (origin) { let oh = ""; try { oh = new URL(origin).host; } catch (e) {} if (oh !== host) return send(res, 403, { code: "forbidden" }); }
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  if (!allowed(ip)) return send(res, 429, { code: "rate_limited" });
  let b;
  try { b = JSON.parse(await readBody(req, 2000)); } catch (e) { return send(res, 400, { code: "bad_request" }); }
  const kind = b.kind === "covered" ? "covered" : "route";
  const from = clean(b.from, 120), to = clean(b.to, 120), where = clean(b.where, 120);
  if (!from || !to || (kind === "covered" && !where)) return send(res, 400, { code: "bad_request" });
  try {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
    const r = await fetch(API_URL, {
      method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt(kind, from, to, where) }] }],
        generationConfig: { maxOutputTokens: 200 }
      })
    });
    clearTimeout(timer);
    if (r.status === 429) return send(res, 429, { code: "rate_limited" });
    if (!r.ok) { console.error("Gemini API error", r.status); return send(res, 502, { code: "upstream" }); }
    const j = await r.json();
    const text = (j.candidates || []).map((c) => (c.content && c.content.parts || []).map((p) => p.text || "").join("")).join("");
    const m = text.match(/\{[\s\S]*\}/);
    const v = m ? JSON.parse(m[0]) : null;
    const n = Math.round(Number(v && v.km));
    if (!(n >= 0 && n < 10000)) return send(res, 502, { code: "upstream" });
    return send(res, 200, { km: n, note: clean(v.note, 160) });
  } catch (e) {
    console.error("km estimate failed:", e && e.name === "AbortError" ? "timeout" : "error");
    return send(res, 502, { code: "upstream" });
  }
}

function serveFile(req, res) {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/") p = "/index.html";
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC + path.sep)) return send(res, 404, "Not found", "text/plain");
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, "Not found", "text/plain");
    send(res, 200, data, TYPES[path.extname(file)] || "application/octet-stream", { "Cache-Control": p === "/index.html" ? "no-cache" : "public, max-age=3600" });
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/healthz") return send(res, 200, { ok: true, gemini: !!API_KEY });
  if (url.pathname === "/api/km") return req.method === "POST" ? km(req, res) : send(res, 405, { code: "method" });
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { code: "method" });
  return serveFile(req, res);
}).listen(PORT, () => console.log("I.EVO Dispatch running on port " + PORT + (API_KEY ? " (Gemini km estimates on)" : " (no GEMINI_API_KEY: km estimates off)")));
