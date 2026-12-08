(() => {
  function node(tag, text, props = {}) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    Object.assign(item, props);
    return item;
  }

  const nav = document.querySelector(".site-header .v2nav");
  const controls = document.querySelector(".site-header .header-cta");
  if (!nav || !controls) return;
  const account = node("a", "حساب کاربری", {href: "/account/"});
  nav.querySelector(".nav-demo")?.before(account);
  if (!account.isConnected) nav.append(account);
  const theme = node("button", "پوسته", {className: "lx-public-action", type: "button"});
  theme.dataset.lxThemeToggle = "";
  theme.textContent = document.documentElement.dataset.lxTheme === "light" ? "پوستهٔ تیره" : "پوستهٔ روشن";
  const launch = node("button", "جست‌وجو", {className: "lx-public-action", type: "button"});
  launch.setAttribute("aria-haspopup", "dialog");
  controls.prepend(launch, theme);

  const dialog = node("dialog", "", {className: "lx-search"});
  const head = node("div", "", {className: "lx-search-head"});
  const title = node("h2", "جست‌وجوی صفحات", {id: "lx-search-title"});
  dialog.setAttribute("aria-labelledby", title.id);
  const close = node("button", "×", {className: "lx-search-close", type: "button"});
  close.setAttribute("aria-label", "بستن جست‌وجو");
  head.append(title, close);
  const query = node("input", "", {type: "search", placeholder: "نام صفحه یا قابلیت"});
  query.setAttribute("aria-label", query.placeholder);
  const list = node("ul");
  const status = node("p");
  status.setAttribute("role", "status");
  dialog.append(head, query, list, status);
  document.body.append(dialog);

  const store = new Map([["/", "خانه"]]);
  for (const link of document.querySelectorAll(".site-header nav a[href], .site-footer a[href]")) {
    const path = link.getAttribute("href");
    if (!/^\/(?!\/)/.test(path) || store.has(path)) continue;
    const label = link.textContent.trim().replace(/\s+/g, " ");
    if (label) store.set(path, label);
  }
  store.set("/account/scan.html", "شروع عارضه‌یابی Scan");
  const normalize = value => value.trim().toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک");
  function search() {
    const term = normalize(query.value);
    const matches = [...store].filter(([href, label]) => normalize(label + " " + href).includes(term)).slice(0, 10);
    list.replaceChildren(...matches.map(([href, label]) => {
      const row = node("li");
      row.append(node("a", label, {href}));
      return row;
    }));
    status.textContent = matches.length ? "" : "صفحه‌ای پیدا نشد.";
  }
  launch.addEventListener("click", () => { search(); dialog.showModal(); query.focus(); });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    dialog.close();
  });
  dialog.addEventListener("close", () => launch.focus());
  query.addEventListener("input", search);
})();
