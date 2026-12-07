/* LignoX Control Center shell helpers (window.LXA).
   Presentation only: every privileged decision stays on the server. Hiding or disabling a control here is
   never access control; the API answers 401/403/409 and this file only renders those answers. */
(() => {
  'use strict';
  const doc = document;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches ||
    doc.documentElement.classList.contains('lx-reduce');
  const faNum = new Intl.NumberFormat('fa-IR');
  const faDate = new Intl.DateTimeFormat('fa-IR', {dateStyle: 'medium', timeStyle: 'short'});
  const faTime = new Intl.DateTimeFormat('fa-IR', {timeStyle: 'short'});
  const rtf = new Intl.RelativeTimeFormat('fa', {numeric: 'auto'});

  const status = () => doc.querySelector('#status');
  let inflight = 0;

  function el(tag, props = {}, children = []) {
    const node = doc.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else if (key in node && typeof value !== 'string') node[key] = value;
      else node.setAttribute(key, value === true ? '' : value);
    }
    for (const child of [].concat(children)) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : doc.createTextNode(String(child)));
    }
    return node;
  }

  function progress(delta) {
    inflight = Math.max(0, inflight + delta);
    doc.body.classList.toggle('adm-loading', inflight > 0);
  }

  class ApiError extends Error {
    constructor(message, statusCode, detail) {
      super(message);
      this.status = statusCode;
      this.detail = detail;
    }
  }

  /* Same-origin fetch to /api/v1/<path>. `messages` maps HTTP status (or detail slug) to the page's own text. */
  async function api(path, {method = 'GET', body, messages = {}} = {}) {
    const options = {method};
    if (body !== undefined) {
      options.headers = {'Content-Type': 'application/json'};
      options.body = JSON.stringify(body);
    }
    progress(1);
    let response;
    try {
      response = await fetch('/api/v1/' + path, options);
    } catch {
      throw new ApiError('اتصال شبکه برقرار نیست. دوباره تلاش کنید.', 0, 'network');
    } finally {
      progress(-1);
    }
    if (!response.ok) {
      let detail = '';
      try { detail = (await response.json()).detail; } catch { /* body may be empty */ }
      const slug = typeof detail === 'string' ? detail : '';
      throw new ApiError(messages[slug] || messages[response.status] || {
        401: 'ابتدا با رمز و کد دومرحله‌ای مدیر وارد شوید.',
        403: 'این عملیات به دسترسی مدیریت نیاز دارد.',
        404: 'مورد پیدا نشد.',
        409: 'داده تغییر کرده است. نسخهٔ تازه را بارگذاری کنید.',
        422: 'اطلاعات فرم معتبر نیست.',
        429: 'درخواست‌ها زیاد است؛ کمی بعد تلاش کنید.'
      }[response.status] || 'درخواست انجام نشد.', response.status, slug);
    }
    return response.status === 204 ? null : response.json();
  }

  /* ---------- feedback ---------- */
  function say(message) {
    const node = status();
    if (!node) return;
    node.textContent = '';
    requestAnimationFrame(() => { node.textContent = message; });
  }

  function toast(message, tone = 'ok') {
    say(message);
    let region = doc.querySelector('.adm-toasts');
    if (!region) region = doc.body.appendChild(el('div', {class: 'adm-toasts', 'aria-hidden': 'true'}));
    const item = el('div', {class: 'adm-toast adm-toast--' + tone}, [
      el('span', {class: 'adm-toast-dot'}), el('span', {text: message}),
      el('time', {class: 'adm-toast-time', text: faTime.format(new Date())})
    ]);
    region.append(item);
    setTimeout(() => {
      item.classList.add('is-out');
      setTimeout(() => item.remove(), reduced() ? 0 : 260);
    }, tone === 'risk' ? 7000 : 4200);
  }

  function chip(text, tone = 'neutral') {
    return el('span', {class: 'adm-chip adm-chip--' + tone, text});
  }

  /* ---------- gate (MFA / role / offline) ---------- */
  const gates = {
    401: {tone: 'lock', title: 'ورود مدیر با MFA لازم است',
      body: 'نشست مدیر وجود ندارد یا منقضی شده است. با ایمیل، رمز و کد دومرحله‌ای (TOTP) دوباره وارد شوید؛ سپس به همین صفحه برگردید.',
      action: ['ورود مدیر', '/account/']},
    403: {tone: 'deny', title: 'دسترسی مدیریت تأیید نشد',
      body: 'این حساب نقش مدیر ارشد ندارد. سرور این صفحه را برای حساب‌های دیگر باز نمی‌کند؛ اگر باید دسترسی داشته باشید، از مسیر رسمی ایجاد مدیر استفاده کنید.',
      action: ['بازگشت به My LignoX', '/account/']},
    0: {tone: 'off', title: 'ارتباط با سرویس برقرار نشد',
      body: 'هیچ تغییری ثبت نشده است. اتصال را بررسی کنید و دوباره تلاش کنید.', retry: true}
  };

  function gate(code) {
    const spec = gates[code] || {tone: 'off', title: 'بارگذاری انجام نشد', body: 'درخواست کامل نشد و هیچ تغییری ثبت نشده است.', retry: true};
    const host = doc.querySelector('#adm-gate');
    const workspace = doc.querySelector('#workspace');
    if (workspace) { workspace.replaceChildren(); workspace.hidden = true; workspace.removeAttribute('aria-busy'); }
    doc.body.dataset.gate = String(code);
    host.hidden = false;
    host.replaceChildren(el('div', {class: 'adm-gate adm-gate--' + spec.tone}, [
      el('div', {class: 'adm-gate-icon', 'aria-hidden': 'true'}, icon(spec.tone)),
      el('h2', {text: spec.title, tabindex: '-1'}),
      el('p', {text: spec.body}),
      el('div', {class: 'adm-gate-actions'}, [
        spec.action ? el('a', {class: 'adm-btn adm-btn--primary', href: spec.action[1], text: spec.action[0]}) : null,
        spec.retry ? el('button', {class: 'adm-btn', type: 'button', text: 'تلاش دوباره', onclick: () => location.reload()}) : null
      ]),
      code === 401 ? el('p', {class: 'adm-gate-note', text: 'کد دومرحله‌ای فقط در صفحهٔ ورود وارد می‌شود و هر کد یک‌بار پذیرفته می‌شود.'}) : null
    ]));
    say(spec.title);
    host.querySelector('h2').focus({preventScroll: true});
  }

  function icon(kind) {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '28');
    svg.setAttribute('height', '28');
    const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', {
      lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v10H5zM12 14v3',
      deny: 'M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6zM9 12h6',
      off: 'M3 3l18 18M8.5 8.5A6 6 0 0 0 6 12M12 18h.01M2 8.8a15 15 0 0 1 4.2-2.7M22 8.8A15 15 0 0 0 10.7 5'
    }[kind] || 'M12 8v5M12 16h.01M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.6');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.append(path);
    return svg;
  }

  /* Run a privileged change: disable, mark busy, report, and route auth failures to the gate. */
  async function run(button, task, {pending = 'در حال ثبت…', success = 'تغییر ثبت شد.', onError} = {}) {
    const buttons = [].concat(button).filter(Boolean);
    for (const b of buttons) { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
    say(pending);
    try {
      const result = await task();
      if (success) toast(typeof success === 'function' ? success(result) : success, 'ok');
      return result;
    } catch (error) {
      if (error.status === 401 || error.status === 403) gate(error.status);
      else {
        toast(error.message, error.status === 409 ? 'warn' : 'risk');
        if (onError) onError(error);
      }
      return undefined;
    } finally {
      for (const b of buttons) { b.disabled = false; b.removeAttribute('aria-busy'); }
    }
  }

  /* ---------- confirmation dialog ---------- */
  function confirm({title, body = [], confirmText = 'تأیید', tone = 'primary', typed, fields}) {
    return new Promise(resolve => {
      const typedInput = typed ? el('input', {
        class: 'adm-input adm-input--mono', name: 'typed', autocomplete: 'off', spellcheck: 'false',
        required: true, pattern: typed, dir: 'ltr', 'aria-describedby': 'adm-dlg-typed-hint'
      }) : null;
      const go = el('button', {class: 'adm-btn adm-btn--' + tone, value: 'ok', text: confirmText});
      const form = el('form', {method: 'dialog', class: 'adm-dialog-form'}, [
        el('h2', {id: 'adm-dlg-title', text: title}),
        el('div', {class: 'adm-dialog-body', id: 'adm-dlg-body'}, [].concat(body).map(part =>
          typeof part === 'string' ? el('p', {text: part}) : part)),
        fields || null,
        typed ? el('label', {class: 'adm-field'}, [
          el('span', {class: 'adm-label', id: 'adm-dlg-typed-hint', text: 'برای ادامه، دقیقاً ' + typed + ' را وارد کنید'}),
          typedInput]) : null,
        el('div', {class: 'adm-dialog-actions'}, [
          el('button', {class: 'adm-btn adm-btn--ghost', value: 'cancel', formnovalidate: true, text: 'انصراف'}),
          go
        ])
      ]);
      const dialog = el('dialog', {class: 'adm-dialog adm-dialog--' + tone, 'aria-labelledby': 'adm-dlg-title',
        'aria-describedby': 'adm-dlg-body'}, form);
      if (typedInput) {
        go.disabled = true;
        typedInput.addEventListener('input', () => { go.disabled = typedInput.value !== typed; });
      }
      doc.body.append(dialog);
      dialog.addEventListener('close', () => {
        const ok = dialog.returnValue === 'ok';
        const data = ok ? Object.fromEntries(new FormData(form)) : null;
        dialog.classList.add('is-closing');
        setTimeout(() => dialog.remove(), reduced() ? 0 : 180);
        resolve(ok ? {ok: true, values: data} : {ok: false});
      });
      dialog.showModal();
      (typedInput || form.querySelector('input,select,textarea') || go).focus();
    });
  }

  /* One-time secret reveal (activation code). Never stored; leaves the DOM when closed. */
  function reveal({title, secret, lines = []}) {
    return new Promise(resolve => {
      const code = el('output', {class: 'adm-secret', dir: 'ltr', text: secret});
      const copy = el('button', {class: 'adm-btn adm-btn--primary', type: 'button', text: 'کپی کد'});
      const copied = el('span', {class: 'adm-copy-state', role: 'status'});
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(secret);
          copied.textContent = 'کد در حافظهٔ موقت کپی شد.';
          copy.textContent = 'کپی شد ✓';
        } catch {
          const range = doc.createRange();
          range.selectNodeContents(code);
          getSelection().removeAllRanges();
          getSelection().addRange(range);
          copied.textContent = 'کپی خودکار مجاز نیست؛ کد انتخاب شد، با Ctrl+C کپی کنید.';
        }
      });
      const done = el('button', {class: 'adm-btn adm-btn--ghost', value: 'done', text: 'کد را تحویل دادم، بستن'});
      const dialog = el('dialog', {class: 'adm-dialog adm-dialog--secret', 'aria-labelledby': 'adm-sec-title'},
        el('form', {method: 'dialog', class: 'adm-dialog-form'}, [
          el('p', {class: 'adm-eyebrow', text: 'فقط یک‌بار نمایش داده می‌شود'}),
          el('h2', {id: 'adm-sec-title', text: title}),
          el('div', {class: 'adm-secret-wrap'}, [code, copy]),
          copied,
          el('ul', {class: 'adm-secret-notes'}, lines.map(line => el('li', {text: line}))),
          el('div', {class: 'adm-dialog-actions'}, [done])
        ]));
      doc.body.append(dialog);
      dialog.addEventListener('cancel', event => event.preventDefault());
      dialog.addEventListener('close', () => {
        code.textContent = '';
        dialog.remove();
        resolve();
      });
      dialog.showModal();
      copy.focus();
    });
  }

  /* ---------- data display ---------- */
  function skeleton(host, rows = 4, kind = 'table') {
    host.setAttribute('aria-busy', 'true');
    host.replaceChildren(el('div', {class: 'adm-skel adm-skel--' + kind, 'aria-hidden': 'true'},
      Array.from({length: rows}, () => el('i'))));
  }

  function table({caption, columns, rows, key, detail, empty, label}) {
    if (!rows.length) return emptyState(empty || {title: 'موردی نیست'});
    const head = el('tr', {}, columns.map(col => el('th', {scope: 'col', class: col.cls, text: col.label})));
    const body = el('tbody');
    rows.forEach((row, index) => {
      const tr = el('tr', {class: 'adm-row', dataset: {key: key ? key(row) : String(index)}});
      tr.style.setProperty('--i', String(Math.min(index, 12)));
      for (const col of columns) {
        const value = col.render ? col.render(row) : row[col.key];
        tr.append(el('td', {class: col.cls, dataset: {label: col.label}},
          value instanceof Node || Array.isArray(value) ? value : [value ?? '—']));
      }
      body.append(tr);
      if (detail) {
        const content = detail(row);
        if (content) {
          const holder = el('tr', {class: 'adm-detail-row'},
            el('td', {colspan: String(columns.length)}, el('div', {class: 'adm-detail'}, el('div', {}, content))));
          body.append(holder);
        }
      }
    });
    return el('div', {class: 'adm-table-wrap', role: 'region', 'aria-label': label || caption || 'جدول', tabindex: '0'},
      el('table', {class: 'adm-table'}, [caption ? el('caption', {class: 'adm-sr', text: caption}) : null,
        el('thead', {}, head), body]));
  }

  function emptyState({title, body, tone = 'calm'}) {
    return el('div', {class: 'adm-empty adm-empty--' + tone}, [
      el('span', {class: 'adm-empty-mark', 'aria-hidden': 'true'}),
      el('p', {class: 'adm-empty-title', text: title}),
      body ? el('p', {class: 'adm-empty-body', text: body}) : null
    ]);
  }

  /* Segmented filter: options = [{value,label,count}] */
  function segmented(label, options, current, onChange) {
    const group = el('div', {class: 'adm-seg', role: 'group', 'aria-label': label});
    const ind = el('span', {class: 'adm-seg-ind', 'aria-hidden': 'true'});
    group.append(ind);
    const place = () => {
      const active = group.querySelector('[aria-pressed="true"]');
      if (!active) return;
      ind.style.setProperty('--x', active.offsetLeft + 'px');
      ind.style.setProperty('--w', active.offsetWidth + 'px');
    };
    for (const option of options) {
      const button = el('button', {type: 'button', 'aria-pressed': String(option.value === current), dataset: {value: option.value}}, [
        option.label, option.count !== undefined ? el('span', {class: 'adm-seg-count', text: faNum.format(option.count)}) : null]);
      button.addEventListener('click', () => {
        for (const b of group.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === button));
        place();
        onChange(option.value);
      });
      group.append(button);
    }
    requestAnimationFrame(place);
    addEventListener('resize', place, {passive: true});
    return group;
  }

  function swap(update) {
    if (!doc.startViewTransition || reduced()) { update(); return Promise.resolve(); }
    return doc.startViewTransition(update).finished.catch(() => {});
  }

  function countUp(node, value) {
    node.textContent = faNum.format(value);
    if (reduced() || typeof value !== 'number' || value < 2) return;
    const start = performance.now();
    const dur = 620;
    const step = now => {
      const t = Math.min(1, (now - start) / dur);
      node.textContent = faNum.format(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const fmt = {
    num: n => (typeof n === 'number' ? faNum.format(n) : '—'),
    rial: n => (typeof n === 'number' ? faNum.format(n) + ' ریال' : '—'),
    date: iso => (iso ? faDate.format(new Date(iso)) : '—'),
    rel: iso => {
      if (!iso) return '—';
      const diff = (new Date(iso).getTime() - Date.now()) / 1000;
      const abs = Math.abs(diff);
      const [unit, size] = abs < 3600 ? ['minute', 60] : abs < 86400 ? ['hour', 3600] : ['day', 86400];
      return rtf.format(Math.round(diff / size), unit);
    },
    short: id => (id ? String(id).slice(0, 8) : '—')
  };

  function time(iso) {
    return iso ? el('time', {datetime: iso, title: fmt.date(iso), text: fmt.rel(iso)}) : el('span', {class: 'adm-muted', text: '—'});
  }

  function mono(text) { return el('span', {class: 'adm-mono', dir: 'ltr', text}); }

  /* ---------- page wiring ---------- */
  let refresher = null;
  function stamp() {
    const node = doc.querySelector('#adm-stamp');
    if (node) node.textContent = 'به‌روز شده ' + faTime.format(new Date());
  }

  async function boot(load) {
    refresher = load;
    const workspace = doc.querySelector('#workspace');
    skeleton(workspace, 5);
    try {
      await api('admin/access');
    } catch (error) {
      gate(error.status);
      return;
    }
    identity();
    await reload();
  }

  async function reload() {
    const workspace = doc.querySelector('#workspace');
    try {
      await refresher();
      workspace.removeAttribute('aria-busy');
      stamp();
    } catch (error) {
      if (error.status === 401 || error.status === 403 || error.status === 0) gate(error.status);
      else {
        workspace.removeAttribute('aria-busy');
        workspace.replaceChildren(emptyState({title: error.message, body: 'هیچ تغییری ثبت نشده است. «بارگذاری دوباره» را بزنید.', tone: 'risk'}));
        say(error.message);
      }
    }
  }

  async function identity() {
    const who = doc.querySelector('#adm-who');
    if (!who) return;
    try {
      const me = await api('auth/me');
      who.replaceChildren(el('span', {class: 'adm-who-mail', dir: 'ltr', text: me.email || ''}),
        chip('مدیر ارشد · MFA', 'gold'));
    } catch { who.replaceChildren(); }
  }

  doc.addEventListener('click', async event => {
    const refresh = event.target.closest('#adm-refresh');
    if (refresh && refresher) {
      refresh.disabled = true;
      refresh.classList.add('is-spinning');
      await reload();
      refresh.disabled = false;
      refresh.classList.remove('is-spinning');
      say('فهرست به‌روز شد.');
    }
    const logout = event.target.closest('#adm-logout');
    if (logout) {
      logout.disabled = true;
      try { await api('auth/logout', {method: 'POST'}); } catch { /* the session may already be gone */ }
      location.href = '/account/';
    }
    const menu = event.target.closest('#adm-menu');
    if (menu) {
      const open = menu.getAttribute('aria-expanded') !== 'true';
      menu.setAttribute('aria-expanded', String(open));
      doc.body.classList.toggle('adm-nav-open', open);
    }
  });

  window.LXA = {el, api, ApiError, say, toast, chip, gate, run, confirm, reveal, skeleton, table, emptyState,
    segmented, swap, countUp, fmt, time, mono, boot, reload, reduced};
})();
