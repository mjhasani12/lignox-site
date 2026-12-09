(() => {
  "use strict";
  const previews = {
    vision: ["تحلیل بهره‌وری تولید", "", "نمای تحلیل بهره‌وری در محیط جدید لیگنواِکس"],
    flow: ["صف کار و کنترل ایستگاه‌ها", "/assets/app/mes-800.webp", "تصویر کنترل ایستگاه‌های تولید"],
    plan: ["برنامه‌ریزی ظرفیت", "/assets/design-v3/plan-current.webp", "نمودار گانت برنامه‌ریزی ظرفیت در محیط جدید"],
    ai: ["دستیار هوشمند", "/assets/app/ai-800.webp", "تصویر دستیار هوشمند در نرم‌افزار"]
  };
  const picture = document.querySelector("#device picture");
  const original = picture.cloneNode(true);
  const buttons = [...document.querySelectorAll("[data-preview]")];
  const caption = document.querySelector("#lx-hero-caption");
  const source = document.querySelector("#lx-hero-source");
  const stage = caption.closest(".lx-preview");
  function signal() {
    stage.classList.remove("is-signalling");
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add("is-signalling")));
  }
  signal();
  buttons.forEach(button => button.addEventListener("click", () => {
    const [label, url, alt] = previews[button.dataset.preview];
    const current = document.querySelector("#device picture");
    const replacement = original.cloneNode(true);
    if (url) {
      replacement.querySelector("source")?.remove();
      const img = replacement.querySelector("img");
      img.removeAttribute("srcset");
      img.removeAttribute("sizes");
      img.removeAttribute("fetchpriority");
      img.src = url;
      img.alt = alt;
    }
    current.replaceWith(replacement);
    caption.textContent = label;
    source.textContent = button.dataset.preview === "vision" || button.dataset.preview === "plan"
      ? "محیط جدید در ویدئوی معرفی LignoX؛ اطلاعات عملیاتی پوشانده شده‌اند."
      : "تصویر مرجع از نسخهٔ قبلی با داده‌های نمایشی.";
    signal();
    buttons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
  }));

  const scenarios = {
    sales: ["SALES AGENT", "سفارش مشتری در چه مرحله‌ای است؟", "سفارش نمونه در مرحلهٔ مونتاژ است. قبل از اعلام تاریخ تحویل، زمان ایستگاه رنگ را با برنامهٔ تولید بررسی کنید."],
    production: ["PRODUCTION AGENT", "چه چیزی تحویل این سفارش را عقب می‌اندازد؟", "در سناریوی نمونه، ایستگاه رنگ گلوگاه این سفارش است. جابه‌جایی ترتیب بسته‌بندی را برای بازبینی سرپرست پیشنهاد کنید."],
    warehouse: ["WAREHOUSE AGENT", "مواد سفارش برای شروع تولید کافی است؟", "در دادهٔ نمونه، بخشی از ورق موردنیاز هنوز رزرو نشده است. ظرفیت آزاد انبار و ورود محموله را بررسی کنید."],
    procurement: ["PROCUREMENT AGENT", "برای کسری مواد چه اقدامی پیشنهاد می‌کنی؟", "در این سناریو، کسری ورق بعد از مصرف موجودی باقی می‌ماند. یک درخواست خرید پیشنهادی برای بررسی مسئول تأمین آماده کنید."]
  };
  const agents = [...document.querySelectorAll("[data-agent]")];
  const name = document.querySelector("#lx-agent-name span");
  const question = document.querySelector("#lx-agent-question");
  const answer = document.querySelector("#lx-agent-answer");
  agents.forEach(button => button.addEventListener("click", () => {
    const [agent, prompt, response] = scenarios[button.dataset.agent];
    name.textContent = agent;
    question.textContent = prompt;
    answer.textContent = response;
    agents.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
  }));
})();
