"use strict";
/*
  I.EVO Dispatch & Logistics, prototype server for Render.

  - Serves the app (public/index.html).
  - POST /api/km asks Google Gemini for a road distance in km. The API key is read ONLY from the
    GEMINI_API_KEY environment variable set in the Render dashboard. It is never written to a file,
    never sent to the browser and never logged.
  - POST /api/read reads a number plate or a driving licence number out of a photo with Gemini vision.
  - The browser cannot send its own prompt: it sends the place names or a photo, and the server builds
    the question, so the endpoints cannot be used as a general-purpose Gemini proxy.
  - No dependencies: plain Node 20+.
*/
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 3000;
const API_KEY = (process.env.GEMINI_API_KEY || "").trim();
/* Google retires Gemini models on a schedule and the old id then 404s, which took this server down
   once already (gemini-2.0-flash, shut down 1 June 2026). So carry a list, newest-cheapest first, and
   step to the next one when a model is gone. GEMINI_MODEL, if set, is tried ahead of all of them. */
const MODELS = [(process.env.GEMINI_MODEL || "").trim(), "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"].filter(Boolean);
let modelAt = 0;
const modelUrl = (m) => "https://generativelanguage.googleapis.com/v1beta/models/" + m + ":generateContent";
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

async function callModel(model, parts) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
  try {
    return await fetch(modelUrl(model), {
      method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
      body: JSON.stringify({ contents: [{ parts: parts }], generationConfig: { maxOutputTokens: 400, temperature: 0 } })
    });
  } finally { clearTimeout(timer); }
}

/* One place to call Gemini, so both endpoints behave the same. Returns the model's text, or throws an
   error carrying the upstream status for diagnosis. A 404 means that model is gone: move to the next
   one in the list and stay there, so only the first call after a retirement pays for the retry. */
async function gemini(parts, label) {
  for (let tries = 0; tries < MODELS.length; tries++) {
    const model = MODELS[modelAt];
    const r = await callModel(model, parts);
    if (r.ok) {
      const j = await r.json();
      return (j.candidates || []).map((c) => (c.content && c.content.parts || []).map((p) => p.text || "").join("")).join("");
    }
    let why = "";
    try { const e = await r.json(); why = (e && e.error && e.error.message) || ""; } catch (x) {}
    console.error(label + ": " + model + " returned " + r.status + (why ? " - " + why : ""));
    if (r.status === 404 && modelAt < MODELS.length - 1) { modelAt++; console.error(label + ": trying " + MODELS[modelAt] + " instead"); continue; }
    const err = new Error("upstream"); err.status = r.status; throw err;
  }
  const err = new Error("upstream"); err.status = 404; throw err;
}
function upstreamFail(res, e, label) {
  if (e && e.status === 429) return send(res, 429, { code: "rate_limited" });
  if (e && e.name === "AbortError") { console.error(label + ": timeout"); return send(res, 504, { code: "timeout" }); }
  if (!e || !e.status) console.error(label + ": " + (e && e.message ? e.message : "error"));
  return send(res, 502, { code: "upstream", status: (e && e.status) || null, model: MODELS[modelAt] });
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
    const text = await gemini([{ text: prompt(kind, from, to, where) }], "km");
    const m = text.match(/\{[\s\S]*\}/);
    const v = m ? JSON.parse(m[0]) : null;
    const n = Math.round(Number(v && v.km));
    if (!(n >= 0 && n < 10000)) { console.error("km: could not parse a number from the reply"); return send(res, 502, { code: "upstream" }); }
    return send(res, 200, { km: n, note: clean(v.note, 160) });
  } catch (e) {
    return upstreamFail(res, e, "km");
  }
}

const READ_PROMPT = {
  plate: "This photo shows an Indian vehicle number plate. Read the registration number only. Ignore the small \"IND\" country badge, the blue EU-style strip, the Ashoka emblem and any dealer or transporter name. An Indian plate is two letters, then one or two digits, then one to three letters, then four digits (for example UP15 BT 7710 or RJ27 GB 1234). Answer only JSON: {\"text\": \"the plate with no spaces, or empty string if you cannot read it\", \"confident\": true or false}.",
  dl: "This photo shows an Indian driving licence card. Read the licence number only, not the name, date or address. It looks like two letters, two digits, the four-digit year, then seven digits (for example DL01 20119876543). Answer only JSON: {\"text\": \"the licence number, or empty string if you cannot read it\", \"confident\": true or false}."
};

async function readPhoto(req, res) {
  if (!API_KEY) return send(res, 503, { code: "not_configured" });
  const origin = req.headers.origin, host = req.headers.host;
  if (origin) { let oh = ""; try { oh = new URL(origin).host; } catch (e) {} if (oh !== host) return send(res, 403, { code: "forbidden" }); }
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  if (!allowed(ip)) return send(res, 429, { code: "rate_limited" });
  let b;
  try { b = JSON.parse(await readBody(req, 8 * 1024 * 1024)); } catch (e) { return send(res, 400, { code: "bad_request" }); }
  const kind = b.kind === "dl" ? "dl" : "plate";
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ""));
  if (!m) return send(res, 400, { code: "bad_request" });
  try {
    const text = await gemini([{ text: READ_PROMPT[kind] }, { inline_data: { mime_type: m[1], data: m[2] } }], "read/" + kind);
    const g = text.match(/\{[\s\S]*\}/);
    const v = g ? JSON.parse(g[0]) : null;
    if (!v) { console.error("read/" + kind + ": no JSON in the reply"); return send(res, 502, { code: "upstream" }); }
    return send(res, 200, { text: clean(v.text, 24).toUpperCase(), confident: !!v.confident });
  } catch (e) {
    return upstreamFail(res, e, "read/" + kind);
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
  if (url.pathname === "/healthz") return send(res, 200, { ok: true, gemini: !!API_KEY, model: MODELS[modelAt] });
  if (url.pathname === "/api/km") return req.method === "POST" ? km(req, res) : send(res, 405, { code: "method" });
  if (url.pathname === "/api/read") return req.method === "POST" ? readPhoto(req, res) : send(res, 405, { code: "method" });
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { code: "method" });
  return serveFile(req, res);
}).listen(PORT, () => console.log("I.EVO Dispatch running on port " + PORT + (API_KEY ? " (Gemini km estimates on)" : " (no GEMINI_API_KEY: km estimates off)")));
