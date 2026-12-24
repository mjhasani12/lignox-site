(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const small = matchMedia("(max-width: 680px)");
  const header = document.querySelector("[data-site-header]");
  if (header) {
    const nav = header.querySelector(".lx-nav");
    const toggle = header.querySelector(".lx-nav-toggle");
    const triggers = [...nav.querySelectorAll(".lx-menu > button")];
    const active = () => triggers.find(button => button.getAttribute("aria-expanded") === "true");
    const setMenus = wanted => triggers.forEach(button => {
      button.setAttribute("aria-expanded", String(button === wanted));
      document.getElementById(button.getAttribute("aria-controls")).hidden = button !== wanted;
    });
    function mobile(open) {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      if (!open) setMenus();
    }
    toggle.addEventListener("click", () => mobile(!nav.classList.contains("is-open")));
    triggers.forEach(button => button.addEventListener("click", () => setMenus(active() === button ? null : button)));
    nav.querySelectorAll("a[href]").forEach(link => {
      if (!link.hash && link.pathname === location.pathname.replace(/index\.html$/, "")) link.setAttribute("aria-current", "page");
      link.addEventListener("click", () => mobile(false));
    });
    document.addEventListener("click", event => { if (!header.contains(event.target)) mobile(false); });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      const button = active();
      if (button) { setMenus(); button.focus(); }
      else if (nav.classList.contains("is-open")) { mobile(false); toggle.focus(); }
    });
  }

  const products = {
    flow: ["FLOW / WORK ORDERS", "صف تولید", "04", [["برش و قطعه‌سازی", 100], ["مونتاژ", 64], ["کنترل کیفیت", 28]], "سفارش نمونه در مونتاژ است.", "فرایند اجرا روی زمین کارخانه", "سفارش به وظایف ایستگاه تبدیل می‌شود. در هر ایستگاه، اجرای کار و استثناها ثبت می‌شوند.", "/production-control/"],
    plan: ["PLAN / CAPACITY", "ظرفیت ایستگاه‌ها", "03", [["برش", 63], ["رنگ", 86], ["بسته‌بندی", 42]], "در نمونه، ایستگاه رنگ بیشترین بار را دارد.", "برنامه‌ریزی بر پایهٔ ظرفیت", "زمان عملیات و اولویت سفارش در کنار ظرفیت ایستگاه‌ها بررسی می‌شوند.", "/production-planning/"],
    vision: ["VISION / OPERATIONS", "نمای پیشرفت", "08", [["تکمیل به‌موقع", 78], ["استفاده از ظرفیت", 68], ["کنترل نمونه", 91]], "شاخص‌های این نمایش ساختگی‌اند.", "رویدادهای تولید در دید مدیر", "چرخهٔ سفارش و وضعیت عملیات در یک دید مدیریتی قابل پیگیری‌اند.", "/manufacturing-dashboard/"],
    ai: ["AI / GUIDED WORK", "بازبینی سفارش", "02", [["وضعیت سفارش", 100], ["کنترل موجودی", 75], ["تأیید انسانی", 45]], "نمونهٔ پاسخ ایجنت نیازمند تأیید مسئول است.", "دستیار در کنار مسئول فرایند", "ایجنت زمینهٔ سؤال را از جریان سفارش می‌گیرد و پاسخ یا اقدام پیشنهادی را برای بازبینی ارائه می‌کند.", "/agents/"]
  };
  function choose(button, group) {
    group.forEach(candidate => candidate.setAttribute("aria-pressed", String(candidate === button)));
  }
  for (const panel of document.querySelectorAll("[data-product-panel]")) {
    const buttons = [...panel.querySelectorAll("[data-visual]")];
    buttons.forEach(button => button.addEventListener("click", () => {
      const [code, title, value, bars, note] = products[button.dataset.visual];
      panel.querySelector("[data-visual-code]").textContent = code;
      panel.querySelector("[data-visual-title]").textContent = title;
      panel.querySelector("[data-visual-value]").textContent = value;
      panel.querySelector("[data-visual-note]").textContent = note;
      panel.querySelector("[data-visual-bars]").replaceChildren(...bars.map(([label, amount]) => {
        const row = document.createElement("div");
        const name = document.createElement("span");
        const meter = document.createElement("meter");
        name.textContent = label;
        meter.setAttribute("aria-label", label);
        meter.max = 100;
        meter.value = amount;
        row.append(name, meter);
        return row;
      }));
      choose(button, buttons);
    }));
  }
  for (const panel of document.querySelectorAll("[data-architecture]")) {
    const buttons = [...panel.querySelectorAll("[data-layer]")];
    buttons.forEach(button => button.addEventListener("click", () => {
      const key = button.dataset.layer;
      const [, , , , , title, copy, link] = products[key];
      panel.querySelector("[data-layer-code]").textContent = key.toUpperCase();
      panel.querySelector("[data-layer-title]").textContent = title;
      panel.querySelector("[data-layer-copy]").textContent = copy;
      panel.querySelector("[data-layer-link]").href = link;
      choose(button, buttons);
    }));
  }
  for (const panel of document.querySelectorAll("[data-tilt]")) {
    panel.addEventListener("pointermove", event => {
      if (reduced.matches || event.pointerType !== "mouse") return;
      const rect = panel.getBoundingClientRect();
      panel.style.setProperty("--tilt-x", ((event.clientX - rect.x) / rect.width - .5) * 9 + "deg");
      panel.style.setProperty("--tilt-y", ((event.clientY - rect.y) / rect.height - .5) * -7 + "deg");
    });
    panel.addEventListener("pointerleave", () => {
      panel.style.removeProperty("--tilt-x"); panel.style.removeProperty("--tilt-y");
    });
  }

  for (const journey of document.querySelectorAll("[data-journey]")) {
    const steps = [...journey.querySelectorAll("[data-step]")];
    const markers = [...journey.querySelectorAll(".lx-route i")];
    const story = journey.querySelector(".lx-journey-board");
    let last = -1;
    let scheduled = false;
    function select(index) {
      if (index === last) return;
      last = index;
      const button = steps[index];
      choose(button, steps);
      story.style.setProperty("--progress", index / (steps.length - 1));
      markers.forEach((node, at) => node.classList.toggle("is-active", at <= index));
      journey.querySelector("[data-journey-label]").textContent = button.textContent;
      journey.querySelector("[data-journey-copy]").textContent = button.nextElementSibling.textContent;
    }
    steps.forEach((button, index) => button.addEventListener("click", () => select(index)));
    select(0);
    addEventListener("scroll", () => {
      if (scheduled || small.matches) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        const stage = journey.getBoundingClientRect();
        if (stage.top > innerHeight || stage.bottom < 0) return;
        const focusLine = innerHeight * .42;
        const current = steps.reduce((nearest, step, index) =>
          Math.abs(step.getBoundingClientRect().top - focusLine) < Math.abs(steps[nearest].getBoundingClientRect().top - focusLine) ? index : nearest, 0);
        select(current);
      });
    }, {passive: true});
  }

  const agentCases = {
    sales: ["ایجنت فروش", "سفارش نمونه در چه مرحله‌ای است؟", "LX-2048 در مونتاژ است. قبل از اعلام تاریخ تحویل، زمان ایستگاه رنگ را با برنامه بررسی کنید."],
    production: ["ایجنت تولید", "کدام گلوگاه تحویل را عقب می‌اندازد؟", "در این سناریو، ایستگاه رنگ ظرفیت کمتری از بار دارد. ترتیب اجرای کار را برای بازبینی مسئول برنامه‌ریزی پیشنهاد کنید."],
    warehouse: ["ایجنت انبار", "مواد سفارش برای شروع کافی است؟", "بخشی از ورق هنوز رزرو نشده است. سفارش خرید و موجودی قابل تخصیص را پیش از آزادسازی کنترل کنید."],
    procurement: ["ایجنت تأمین", "برای کسری مواد چه کاری انجام دهیم؟", "مقدار کسریِ سناریو پس از تخصیص موجودی باقی می‌ماند. یک درخواست خرید برای تأیید مسئول تأمین آماده کنید."]
  };
  for (const panel of document.querySelectorAll("[data-playground]")) {
    const options = [...panel.querySelectorAll("[data-agent-choice]")];
    const output = panel.querySelector("[data-agent-answer]");
    const run = panel.querySelector("[data-agent-run]");
    let picked = "sales";
    function select(button) {
      picked = button.dataset.agentChoice;
      const [name, prompt] = agentCases[picked];
      panel.querySelector("[data-agent-name]").textContent = name;
      panel.querySelector("[data-agent-prompt]").textContent = prompt;
      output.textContent = "برای دیدن پاسخ نمونه، سناریو را اجرا کنید.";
      choose(button, options);
    }
    options.forEach(button => button.addEventListener("click", () => select(button)));
    run.addEventListener("click", () => {
      output.textContent = agentCases[picked][2];
    });
  }

  for (const video of document.querySelectorAll("[data-ambient]")) {
    if (!("IntersectionObserver" in window)) continue;
    const viewer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || reduced.matches || navigator.connection?.saveData) { video.pause(); return; }
      if (!video.src) video.src = small.matches ? "/assets/design-v3/factory-motion-mobile.mp4" : "/assets/design-v3/factory-motion.mp4";
      video.play().then(() => video.classList.add("is-playing")).catch(() => video.classList.remove("is-playing"));
    }, {threshold: .4});
    viewer.observe(video);
    reduced.addEventListener("change", () => {
      if (reduced.matches) { video.pause(); video.classList.remove("is-playing"); }
      else { viewer.unobserve(video); viewer.observe(video); }
    });
  }
  for (const panel of document.querySelectorAll("[data-overview]")) {
    const button = panel.querySelector("[data-overview-play]");
    const status = panel.querySelector("[data-video-status]");
    const poster = panel.querySelector("img");
    if (!button || !poster || !status) continue;
    button.addEventListener("click", () => {
      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.poster = poster.src;
      video.preload = "none";
      video.setAttribute("aria-label", "ویدیوی کامل معرفی لیگنواِکس با روایت بنیان‌گذار");
      video.src = small.matches ? "/media/lignox/overview-480.mp4" : "/media/lignox/overview-720.mp4";
      poster.replaceWith(video);
      button.hidden = true;
      video.addEventListener("loadeddata", () => { status.textContent = ""; }, {once: true});
      video.addEventListener("error", () => {
        video.replaceWith(poster);
        button.hidden = false;
        status.textContent = "ویدیو در این محیط در دسترس نیست. از لینک رسمی یوتیوب استفاده کنید.";
      }, {once: true});
      video.play().catch(() => { if (!video.error) status.textContent = "برای آغاز، دکمهٔ پخش را در پلیر بزنید."; });
    });
  }
})();
(() => {
  const panel = document.querySelector("[data-preview360]");
  if (!panel) return;
  const buttons = [...panel.querySelectorAll("[data-preview-case]")];
  const metrics = panel.querySelector("[data-preview360-metrics]");
  const en = (document.documentElement.lang || "").toLowerCase().startsWith("en");
  const format = new Intl.NumberFormat(en ? "en-US" : "fa-IR");
  fetch(en ? "/assets/design-v3/scan-preview-en.json" : "/assets/design-v3/scan-preview.json").then(response => {
    if (!response.ok) throw new Error("Sample unavailable");
    return response.json();
  }).then(samples => {
    function show(key) {
      metrics.replaceChildren(...samples[key].map(item => {
        const row = document.createElement("div");
        const title = document.createElement("dt");
        const value = document.createElement("dd");
        title.textContent = item.name;
        value.textContent = item.value == null ? "—" : format.format(item.value);
        row.append(title, value);
        return row;
      }));
      for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.previewCase === key));
    }
    for (const button of buttons) button.addEventListener("click", () => show(button.dataset.previewCase));
    show("small");
  }).catch(() => { metrics.hidden = true; });
})();

for (const link of document.querySelectorAll("[data-pages-scan]")) {
  const start = document.getElementById("btnStart");
  if (start) link.addEventListener("click", event => { event.preventDefault(); start.click(); });
}
