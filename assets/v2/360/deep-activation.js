/* LignoX 360 Deep — activation code verification (client-side, Ed25519).
 * Code = base64url(UTF-8 JSON payload {v:1, id, mobile, iat, exp}) + "." + base64url(64-byte Ed25519 signature over the payload bytes).
 * Public key: /assets/v2/360/data/deep-pubkey.json (currently a PLACEHOLDER; no private key lives in this repo).
 * Verification: WebCrypto Ed25519, falling back to vendored tweetnacl (/assets/vendor/tweetnacl/nacl.min.js).
 * Server binding (lignox-bot worker, KV): claim(code, assessmentId) binds the code to this browser's random device token on
 *   first activation; another device is refused («این کد قبلاً استفاده شده است.»). consumeRemote() marks it used when the
 *   assessment is completed. Fail closed: if the server cannot be reached, activation is not allowed (retry message).
 * Browser: window.LX360DeepActivation ; Node (tests): module.exports
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(root);
  else root.LX360DeepActivation = factory(root);
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  const KEY = "lx360.deep.activation.v1", CFG_URL = "/assets/v2/360/data/deep-pubkey.json", NACL_URL = "/assets/vendor/tweetnacl/nacl.min.js";
  const FA = "۰۱۲۳۴۵۶۷۸۹", fa = s => String(s).replace(/\d/g, d => FA[d]);
  const MSG = {
    format: "کد واردشده معتبر نیست. کد را کامل و بدون فاصله وارد کنید.",
    payload: "محتوای کد معتبر نیست.",
    signature: "امضای کد تأیید نشد؛ این کد معتبر نیست.",
    expired: "این کد منقضی شده است",
    future: "تاریخ صدور کد معتبر نیست؛ ساعت دستگاه را بررسی کنید.",
    placeholder: "سامانه فعال‌سازی هنوز راه‌اندازی نشده است؛ برای دریافت کد با ما تماس بگیرید.",
    crypto: "مرورگر شما امکان بررسی امضای کد را ندارد؛ مرورگر را به‌روز کنید.",
    config: "بارگذاری کلید بررسی کد ممکن نشد؛ اتصال را بررسی کنید.",
    claimed: "این کد قبلاً استفاده شده است.",
    offline: "ارتباط با سرور فعال‌سازی برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.",
    consumed: "این کد فعال‌سازی قبلاً برای یک ارزیابی Deep در این مرورگر استفاده شده است. هر کد برای یک ارزیابی است؛ برای ارزیابی جدید، اعتبار Deep جدید تهیه کنید."
  };
  const USED_KEY = "lx360.deep.used.v1";

  function b64uDecode(s) {
    if (typeof s !== "string" || !/^[A-Za-z0-9_-]+$/.test(s)) throw new Error("format");
    const b = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
    const bin = typeof atob === "function" ? atob(b) : Buffer.from(b, "base64").toString("binary");
    const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out;
  }
  const utf8 = u => (typeof TextDecoder !== "undefined" ? new TextDecoder().decode(u) : Buffer.from(u).toString("utf8"));
  const normalize = code => String(code || "").replace(/[\s\u200c\u200f\u200e]/g, "").replace(/[۰-۹]/g, d => String(FA.indexOf(d)));

  let cfgP = null;
  function loadConfig() {
    if (!cfgP) cfgP = fetch(CFG_URL, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error("config"); return r.json(); }).catch(e => { cfgP = null; throw e; });
    return cfgP;
  }
  let naclP = null;
  function loadNacl() {
    if (root.nacl) return Promise.resolve(root.nacl);
    if (!naclP) naclP = new Promise((res, rej) => { const s = document.createElement("script"); s.src = NACL_URL; s.onload = () => (root.nacl ? res(root.nacl) : rej(new Error("crypto"))); s.onerror = () => rej(new Error("crypto")); document.head.appendChild(s); });
    return naclP;
  }
  async function edVerify(pub, sig, msg) {
    try {
      const subtle = root.crypto && root.crypto.subtle;
      if (subtle) {
        const k = await subtle.importKey("raw", pub, { name: "Ed25519" }, false, ["verify"]);
        return await subtle.verify({ name: "Ed25519" }, k, sig, msg);
      }
    } catch (e) { /* Ed25519 not supported by this WebCrypto: fall back */ }
    const nacl = await loadNacl();
    return nacl.sign.detached.verify(msg, sig, pub);
  }

  /** Verify a code. Resolves { ok:true, payload } or { ok:false, error, message }. now = Unix seconds (optional, for tests). */
  async function verify(code, opts) {
    opts = opts || {};
    const fail = (error, extra) => ({ ok: false, error, message: MSG[error] + (extra || "") });
    const c = normalize(code), parts = c.split(".");
    if (parts.length !== 2 || parts[0].length < 16 || parts[1].length < 80) return fail("format");
    let msg, sig, p;
    try { msg = b64uDecode(parts[0]); sig = b64uDecode(parts[1]); } catch (e) { return fail("format"); }
    if (sig.length !== 64) return fail("format");
    try { p = JSON.parse(utf8(msg)); } catch (e) { return fail("payload"); }
    if (!p || p.v !== 1 || typeof p.id !== "string" || !p.id || !/^09\d{9}$/.test(String(p.mobile)) || !Number.isFinite(p.iat) || !Number.isFinite(p.exp) || p.exp <= p.iat) return fail("payload");
    let cfg; try { cfg = opts.config || await loadConfig(); } catch (e) { return fail("config"); }
    if (!cfg || cfg.placeholder || !cfg.publicKey || /PLACEHOLDER/.test(cfg.publicKey)) return fail("placeholder");
    let pub; try { pub = b64uDecode(cfg.publicKey); } catch (e) { return fail("placeholder"); }
    if (pub.length !== 32) return fail("placeholder");
    let ok; try { ok = await edVerify(pub, sig, msg); } catch (e) { return fail("crypto"); }
    if (!ok) return fail("signature");
    const now = opts.now != null ? opts.now : Math.floor(Date.now() / 1000);
    if (p.iat > now + 600) return fail("future");
    if (p.exp <= now) return fail("expired", " (پایان اعتبار: " + faDate(p.exp) + "). برای دریافت کد جدید با ما تماس بگیرید.");
    return { ok: true, payload: { id: p.id, mobile: String(p.mobile), iat: p.iat, exp: p.exp }, code: c };
  }
  function faDate(sec) { try { return new Date(sec * 1000).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }); } catch (e) { return fa(sec); } }
  const mask = m => fa(String(m).slice(0, 4) + "•••" + String(m).slice(7));

  function stored() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  function store(res) { try { localStorage.setItem(KEY, JSON.stringify({ code: res.code, id: res.payload.id, mobile: res.payload.mobile, exp: res.payload.exp, at: new Date().toISOString() })); } catch (e) { /* storage blocked */ } }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) { /* noop */ } }
  /* ---- one code = one Deep assessment on this browser: completed codes are remembered as SHA-256 hashes of the code id ---- */
  async function idHash(id) {
    const data = new TextEncoder().encode("lx360-deep:" + String(id));
    if (root.crypto && root.crypto.subtle) { const h = new Uint8Array(await root.crypto.subtle.digest("SHA-256", data)); return Array.from(h.slice(0, 16), b => b.toString(16).padStart(2, "0")).join(""); }
    let x = 2166136261; for (const b of data) { x ^= b; x = Math.imul(x, 16777619) >>> 0; } return "f" + x.toString(16); // no WebCrypto: FNV-1a fallback
  }
  const usedList = () => { try { const a = JSON.parse(localStorage.getItem(USED_KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  async function isConsumed(id) { return usedList().includes(await idHash(id)); }
  async function consume(id) { const h = await idHash(id), a = usedList(); if (!a.includes(h)) { a.push(h); try { localStorage.setItem(USED_KEY, JSON.stringify(a.slice(-200))); } catch (e) { /* noop */ } } return h; }
  /* ---- server-side single use (device-bound) ---- */
  const DEV_KEY = "lx360.deep.device.v1", API_DEF = "https://lignox-bot.mjhasani12.workers.dev";
  function device() {
    let d = null; try { d = localStorage.getItem(DEV_KEY); } catch (e) { /* noop */ }
    if (d && /^[A-Za-z0-9_-]{22,128}$/.test(d)) return d;
    const r = new Uint8Array(32); root.crypto.getRandomValues(r);
    d = Array.from(r, b => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[b & 63]).join("");
    try { localStorage.setItem(DEV_KEY, d); } catch (e) { /* noop */ }
    return d;
  }
  function apiBase() {
    const S = root.LX360Site;
    return (S ? S.config().catch(() => ({})) : Promise.resolve({})).then(c => { try { return c && c.submitEndpoint ? new URL(c.submitEndpoint).origin : API_DEF; } catch (e) { return API_DEF; } });
  }
  async function post(path, body) {
    const base = await apiBase();
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null, t = setTimeout(() => ctl && ctl.abort(), 12000);
    try {
      const r = await fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), mode: "cors", credentials: "omit", cache: "no-store", signal: ctl ? ctl.signal : undefined });
      let j = null; try { j = await r.json(); } catch (e) { j = null; }
      if (!j || (r.status >= 500) || r.status === 429) return { ok: false, error: "offline", message: (j && j.message) || MSG.offline };
      return j;
    } catch (e) { return { ok: false, error: "offline", message: MSG.offline }; } finally { clearTimeout(t); }
  }
  /** -> {ok:true,status} | {ok:false, error:"claimed"|"consumed"|"revoked"|"offline"|…, message, sameDevice?, assessmentId?} */
  async function claim(code, assessmentId) {
    const j = await post("/api/code/claim", { code: normalize(code), device: device(), assessmentId: assessmentId || "" });
    if (!j.ok && !j.message) j.message = MSG[j.error] || MSG.claimed;
    return j;
  }
  async function consumeRemote(code, assessmentId) { return post("/api/code/consume", { code: normalize(code), device: device(), assessmentId: assessmentId || "" }); }

  /** Re-verify the stored activation (signature + expiry). Clears it when no longer valid. */
  async function current() {
    const s = stored(); if (!s || !s.code) return null;
    const r = await verify(s.code);
    if (r.ok) return r;
    if (r.error !== "config" && r.error !== "crypto") clear();
    return r;
  }
  return { verify, current, store, clear, stored, mask, faDate, normalize, isConsumed, consume, idHash, claim, consumeRemote, device, MSG, KEY, USED_KEY };
});
