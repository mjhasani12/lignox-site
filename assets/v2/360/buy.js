/* LignoX 360 — Deep purchase sheet (card-to-card + Telegram receipt + activation code).
 * Any element with [data-deep-buy] opens it. Card details, price and bot link come from site-config.json
 * (LX360Site.config()). Accessible dialog: focus trap, Esc / backdrop / close button close it, focus returns
 * to the trigger. No payment is processed here; the founder confirms receipts manually in Telegram.
 */
(function () {
  "use strict";
  if (window.LX360Buy) return;
  const CSS = "/assets/v2/360/buy.css?v=1";
  if (!document.querySelector('link[href^="/assets/v2/360/buy.css"]')) {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = CSS; document.head.appendChild(l);
  }
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const faD = s => String(s).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const enD = s => String(s || "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const digits = s => enD(s).replace(/\D/g, "");
  const group = d => (d.match(/.{1,4}/g) || []).join("-");
  /** A bot link is real only when it names a bot after t.me/ */
  const botHandle = u => { const m = /^https:\/\/t\.me\/([A-Za-z][A-Za-z0-9_]{3,})\/?$/.exec(String(u || "").trim()); return m ? m[1] : ""; };
  const IC = {
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
    tg: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/><path d="M9 13l8-6"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    key: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/></svg>'
  };
  let root = null, lastTrigger = null;

  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).catch(() => legacy(t));
    return legacy(t);
    function legacy(v) {
      return new Promise((res, rej) => {
        const ta = document.createElement("textarea"); ta.value = v; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
        document.body.appendChild(ta); ta.select();
        let ok = false; try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        ta.remove(); ok ? res() : rej(new Error("copy"));
      });
    }
  }

  function html(c) {
    const card = digits(c.cardNumber), price = c.deepPrice || "", amount = String(c.deepPriceToman || digits(price));
    const h = botHandle(c.botUrl);
    const onGate = !!document.getElementById("dgCode");
    const cardBlock = card.length >= 16 ? `
        <div class="lxb-card">
          <div class="lxb-card-top"><span>${esc(c.cardBank || "")}</span><span class="lxb-chip" aria-hidden="true"></span></div>
          <p class="lxb-num" dir="ltr" lang="en" translate="no" aria-label="شماره کارت ${esc(group(card).replace(/-/g, " "))}">${esc(group(card))}</p>
          <p class="lxb-num-fa" aria-hidden="true">${esc(faD(group(card)))}</p>
          <div class="lxb-card-bot"><span>به نام <b>${esc(c.cardHolder || "")}</b></span>
            <button type="button" class="lxb-copy" data-copy="${esc(card)}" aria-label="کپی شماره کارت">${IC.copy}<span>کپی شماره کارت</span></button></div>
        </div>` : `<p class="lxb-miss">شماره کارت هنوز ثبت نشده است؛ برای پرداخت با ما تماس بگیرید.</p>`;
    return `<div class="lxb-back" data-lxb-close></div>
    <div class="lxb-dlg" role="dialog" aria-modal="true" aria-labelledby="lxbTitle" aria-describedby="lxbLede">
      <header class="lxb-head">
        <div><p class="lxb-kicker" dir="ltr">LIGNOX 360 · DEEP</p><h2 id="lxbTitle">خرید اعتبار Deep</h2>
        <p id="lxbLede" class="lxb-lede">پرداخت کارت‌به‌کارت در سه گام؛ کد فعال‌سازی پس از تأیید رسید در تلگرام برایتان ارسال می‌شود.</p></div>
        <button type="button" class="lxb-x" data-lxb-close aria-label="بستن">${IC.x}</button>
      </header>
      <ol class="lxb-steps">
        <li class="lxb-step"><span class="lxb-n" aria-hidden="true">۱</span><div class="lxb-body">
          <h3>مبلغ <b class="lxb-amt">${esc(price)}</b> را به شماره کارت زیر واریز کنید</h3>
          ${cardBlock}
          <div class="lxb-row"><span>مبلغ قابل واریز: <b>${esc(price)}</b></span>
            <button type="button" class="lxb-copy lxb-copy-s" data-copy="${esc(amount)}" aria-label="کپی مبلغ به تومان">${IC.copy}<span>کپی مبلغ</span></button></div>
        </div></li>
        <li class="lxb-step"><span class="lxb-n" aria-hidden="true">۲</span><div class="lxb-body">
          <h3>تصویر رسید را به ربات تلگرام LignoX ارسال کنید</h3>
          <p>در ربات از شما خواسته می‌شود شماره موبایل خود را به اشتراک بگذارید؛ کد فعال‌سازی برای همین شماره صادر می‌شود.</p>
          ${h ? `<a class="lxb-tg" href="https://t.me/${esc(h)}" target="_blank" rel="noopener">${IC.tg}<span>باز کردن ربات تلگرام</span><bdi dir="ltr" lang="en">@${esc(h)}</bdi><span class="lxb-vh">(در زبانه جدید)</span></a>`
            : `<button type="button" class="lxb-tg" disabled aria-disabled="true">${IC.tg}<span>لینک ربات به‌زودی</span></button>`}
        </div></li>
        <li class="lxb-step"><span class="lxb-n" aria-hidden="true">۳</span><div class="lxb-body">
          <h3>دریافت و ورود کد فعال‌سازی</h3>
          <p>پس از تأیید، کد فعال‌سازی در تلگرام برایتان ارسال می‌شود؛ آن را در صفحه Deep وارد کنید.</p>
          ${onGate ? `<button type="button" class="lxb-go" data-lxb-activate>${IC.key}<span>رفتن به وارد کردن کد</span></button>`
            : `<a class="lxb-go" href="/360/deep/#activate">${IC.key}<span>رفتن به وارد کردن کد</span></a>`}
        </div></li>
      </ol>
      <p class="lxb-status" role="status" aria-live="polite"></p>
      <p class="lxb-foot">پرداخت فقط کارت‌به‌کارت است و هیچ اطلاعات بانکی از شما در این سایت دریافت نمی‌شود.</p>
    </div>`;
  }

  const focusables = () => [...root.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(e => e.offsetParent !== null || e === document.activeElement);
  function onKey(e) {
    if (!root) return;
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    const f = focusables(); if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (!root.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function onFocusIn(e) { if (root && !root.contains(e.target)) { const f = focusables(); if (f[0]) f[0].focus(); } }

  function onClick(e) {
    if (e.target.closest("[data-lxb-close]")) { close(); return; }
    if (e.target.closest("[data-lxb-activate]")) { close(true); focusActivation(); return; }
    const b = e.target.closest("[data-copy]"); if (!b) return;
    const lab = b.querySelector("span"), orig = lab.textContent, st = root.querySelector(".lxb-status");
    copyText(b.dataset.copy).then(() => {
      b.classList.add("done"); lab.textContent = "کپی شد"; st.textContent = (b.getAttribute("aria-label") || "") + ": کپی شد";
      setTimeout(() => { b.classList.remove("done"); lab.textContent = orig; }, 2000);
    }, () => { st.textContent = "کپی خودکار ممکن نشد؛ لطفاً متن را انتخاب و کپی کنید."; });
  }

  function open(trigger) {
    if (root) return;
    lastTrigger = trigger || document.activeElement;
    const cfgP = window.LX360Site ? window.LX360Site.config() : Promise.resolve({});
    return cfgP.then(c => {
      if (root) return;
      root = document.createElement("div"); root.className = "lxb"; root.id = "lxBuy";
      root.innerHTML = html(c || {});
      document.body.appendChild(root);
      document.documentElement.classList.add("lxb-open");
      root.addEventListener("click", onClick);
      document.addEventListener("keydown", onKey, true);
      document.addEventListener("focusin", onFocusIn);
      requestAnimationFrame(() => { root.classList.add("in"); const t = root.querySelector("#lxbTitle"); t.tabIndex = -1; t.focus(); });
    });
  }
  function close(noRestore) {
    if (!root) return;
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("focusin", onFocusIn);
    root.remove(); root = null;
    document.documentElement.classList.remove("lxb-open");
    if (!noRestore && lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
  }
  function focusActivation() {
    const ta = document.getElementById("dgCode");
    if (!ta) return false;
    ta.scrollIntoView({ block: "center" }); ta.focus(); return true;
  }

  document.addEventListener("click", e => {
    const t = e.target.closest("[data-deep-buy]"); if (!t) return;
    e.preventDefault(); open(t);
  });
  window.LX360Buy = { open, close, focusActivation, botHandle };
})();
