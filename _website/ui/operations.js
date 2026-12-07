/* Operations & CMS. Two modes share this file:
   - public (content.html, no data-admin): published content list / article — unchanged behaviour;
   - admin (operations.html, data-admin + admin-shell.js): Control Center operations.
   Admin calls: GET admin/overview · GET admin/accounts?offset= · PUT admin/accounts/{id}/state {suspended}
   GET admin/organizations · GET admin/content · PUT admin/content/{slug} {title, body, kind, state, revision}
   GET admin/market-releases · POST admin/market-releases {quarter} */
const workspace = document.querySelector('#workspace');
const status = document.querySelector('#status');
const admin = 'admin' in workspace.dataset;

async function publicApi(path) {
  const response = await fetch('/api/v1/' + path);
  if (!response.ok) throw new Error({
    401: 'ابتدا وارد حساب شوید.', 403: 'مجوز مدیریت لازم است.',
    404: 'مورد پیدا نشد.', 409: 'داده تغییر کرده است. صفحه را تازه‌سازی کنید.',
    422: 'اطلاعات فرم معتبر نیست.'
  }[response.status] || 'درخواست انجام نشد.');
  return response.json();
}

function element(parent, tag, content = '') {
  const node = document.createElement(tag);
  node.textContent = content;
  parent.append(node);
  return node;
}

async function loadPublic() {
  workspace.replaceChildren();
  const slug = new URLSearchParams(location.search).get('slug');
  if (slug) {
    const item = await publicApi('content/' + encodeURIComponent(slug));
    element(workspace, 'h2', item.title);
    const body = element(workspace, 'p', item.body);
    body.className = 'plain-content';
    return;
  }
  const content = await publicApi('content');
  if (!content.length) element(workspace, 'p', 'هنوز محتوایی منتشر نشده است.');
  const list = element(workspace, 'ul');
  for (const item of content) {
    element(element(list, 'li'), 'a', item.title).href = '?slug=' + encodeURIComponent(item.slug);
  }
}

if (!admin) {
  loadPublic().catch(error => { status.textContent = error.message; });
} else {
  (() => {
    const {el, api, run, confirm, chip, table, emptyState, swap, fmt, time, mono, countUp} = window.LXA;
    const messages = {
      401: 'ابتدا وارد حساب شوید.', 403: 'مجوز مدیریت لازم است.',
      404: 'مورد پیدا نشد.', 409: 'داده تغییر کرده است. صفحه را تازه‌سازی کنید.',
      422: 'اطلاعات فرم معتبر نیست.',
      completed_quarter_required: 'فقط روز اول یک سه‌ماههٔ میلادی پایان‌یافته پذیرفته می‌شود.',
      market_sample_insufficient: 'نمونهٔ کافی (حداقل پنج حساب در هر گروه) برای این سه‌ماهه وجود ندارد.',
      market_release_exists: 'انتشار این سه‌ماهه قبلاً ثبت شده است و دوباره صادر نمی‌شود.',
      content_revision_conflict: 'این محتوا در این فاصله تغییر کرده یا شناسه تکراری است.'
    };
    const measures = {
      active_accounts: 'حساب‌های فعال', organizations: 'سازمان‌ها',
      completed_scans: 'Scan تکمیل‌شده', completed_deep: 'Deep تکمیل‌شده',
      pending_receipts: 'رسیدهای در انتظار', active_consulting: 'درخواست‌های مشاوره باز',
      mail_failures: 'ایمیل‌های ناموفق'
    };
    const links = {pending_receipts: '/account/control.html', active_consulting: '/account/consulting-control.html'};
    const kinds = {article: 'مقاله', notice: 'اطلاعیه', service: 'خدمت', faq: 'پرسش متداول', roadmap: 'نقشه راه'};
    const states = {draft: 'پیش‌نویس', published: 'منتشرشده'};
    const tabs = [['overview', 'نمای کلی'], ['accounts', 'حساب‌ها'], ['organizations', 'سازمان‌ها'], ['market', 'آمار گروهی'], ['content', 'محتوا']];
    let tab = tabs.some(([key]) => key === location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
    let accountOffset = 0;
    let accountQuery = '';
    let editing = null; /* slug being edited, '' for new */
    let conflict = null;
    let data;

    const put = (path, body, method = 'PUT') => api(path, {method, body, messages});

    function overview() {
      const grid = el('div', {class: 'adm-kpis'});
      Object.entries(measures).forEach(([key, title], index) => {
        const value = data.overview[key];
        const tone = key === 'mail_failures' && value > 0 ? 'risk' : (key === 'pending_receipts' && value > 0 ? 'warn' : 'calm');
        const strong = el('strong', {text: fmt.num(value)});
        const card = el(links[key] ? 'a' : 'article', {class: 'adm-kpi adm-kpi--' + tone, href: links[key]}, [
          el('h3', {text: title}), el('p', {}, [strong, links[key] ? el('small', {text: 'رفتن به صف ←'}) : null])]);
        card.style.setProperty('--i', String(index));
        grid.append(card);
        countUp(strong, value);
      });
      return el('div', {}, [grid,
        el('p', {class: 'adm-muted', text: 'شمارش‌ها جزئیات ارزیابی هیچ فردی را نشان نمی‌دهند. «ایمیل‌های ناموفق» صف ارسال را برای پیگیری عملیاتی نشان می‌دهد.'})]);
    }

    function accounts() {
      const q = accountQuery.trim().toLowerCase();
      const rows = data.accounts.filter(a => !q || a.email.toLowerCase().includes(q));
      const search = el('input', {class: 'adm-input', type: 'search', placeholder: 'جست‌وجو در همین صفحه', 'aria-label': 'جست‌وجوی ایمیل', dir: 'auto'});
      search.value = accountQuery;
      search.addEventListener('input', () => {
        accountQuery = search.value;
        const host = panel.querySelector('.adm-table-host');
        host.replaceChildren(accountsTable());
      });
      const accountsTable = () => {
        const q2 = accountQuery.trim().toLowerCase();
        return table({
          caption: 'حساب‌ها', key: a => a.id, rows: data.accounts.filter(a => !q2 || a.email.toLowerCase().includes(q2)),
          empty: {title: data.accounts.length ? 'حسابی با این عبارت در این صفحه نیست' : 'حسابی وجود ندارد'},
          columns: [
            {label: 'ایمیل', render: a => el('span', {dir: 'ltr', class: 'adm-mono', text: a.email})},
            {label: 'نقش', render: a => a.role === 'customer' ? chip('مشتری', 'neutral') : chip('مدیر ارشد', 'gold')},
            {label: 'تأیید ایمیل', render: a => a.verified_at ? time(a.verified_at) : chip('تأییدنشده', 'warn')},
            {label: 'وضعیت', render: a => a.suspended_at ? chip('تعلیق', 'risk') : chip('فعال', 'ok')},
            {label: 'اقدام', cls: 'adm-act', render: a => {
              if (a.role !== 'customer') return el('span', {class: 'adm-muted', text: '—'});
              const b = el('button', {class: 'adm-btn adm-btn--sm' + (a.suspended_at ? '' : ' adm-btn--ghost'), type: 'button',
                text: a.suspended_at ? 'بازگرداندن حساب' : 'تعلیق حساب'});
              b.addEventListener('click', () => suspend(b, a));
              return b;
            }}
          ]
        });
      };
      const prev = el('button', {class: 'adm-btn adm-btn--sm', type: 'button', text: 'قبلی', disabled: !(accountOffset > 0)});
      const next = el('button', {class: 'adm-btn adm-btn--sm', type: 'button', text: 'بعدی', disabled: !(data.accounts.length === 25)});
      prev.addEventListener('click', () => page(prev, -25));
      next.addEventListener('click', () => page(next, 25));
      const panel = el('section', {class: 'adm-panel'}, [
        el('div', {class: 'adm-panel-head'}, [el('div', {}, [el('h2', {text: 'حساب‌ها'}),
          el('p', {class: 'adm-muted', text: 'تعلیق، نشست‌ها و لینک‌های فعال حساب را فوراً باطل می‌کند. حساب‌های مدیر از این صفحه تعلیق نمی‌شوند.'})])]),
        el('div', {class: 'adm-toolbar'}, [el('div', {class: 'adm-search'}, [search]),
          el('span', {class: 'adm-muted adm-hint', text: 'ردیف ' + fmt.num(accountOffset + 1) + ' تا ' + fmt.num(accountOffset + data.accounts.length)}),
          el('span', {class: 'adm-form-actions'}, [prev, next])]),
        el('div', {class: 'adm-table-host'}, accountsTable())]);
      void rows;
      return panel;
    }

    async function page(button, delta) {
      accountOffset = Math.max(0, accountOffset + delta);
      button.disabled = true;
      await window.LXA.reload();
    }

    async function suspend(button, account) {
      const suspending = !account.suspended_at;
      const answer = await confirm({
        title: suspending ? 'حساب تعلیق شود؟' : 'حساب بازگردانده شود؟',
        body: [el('p', {}, [el('b', {dir: 'ltr', text: account.email})]),
          suspending ? 'همهٔ نشست‌ها و لینک‌های ورود/بازیابی این حساب باطل و ایمیل‌های در صف لغو می‌شوند. مشتری تا بازگرداندن نمی‌تواند وارد شود.'
            : 'مشتری دوباره می‌تواند با رمز خود وارد شود. نشست‌های باطل‌شده بازنمی‌گردند.',
          'این تغییر در گزارش ممیزی ثبت می‌شود.'],
        confirmText: suspending ? 'تعلیق حساب' : 'بازگرداندن حساب', tone: suspending ? 'danger' : 'primary'
      });
      if (!answer.ok) return;
      const done = await run(button, () => put('admin/accounts/' + account.id + '/state', {suspended: suspending}),
        {success: suspending ? 'حساب تعلیق شد.' : 'حساب بازگردانده شد.'});
      if (done !== undefined) await window.LXA.reload();
    }

    function organizations() {
      return el('section', {class: 'adm-panel'}, [
        el('div', {class: 'adm-panel-head'}, [el('div', {}, [el('h2', {text: 'سازمان‌ها'}),
          el('p', {class: 'adm-muted', text: 'جدیدترین سازمان‌ها؛ فقط نام، صنعت و زمان ایجاد.'})])]),
        table({caption: 'سازمان‌ها', key: o => o.id, rows: data.organizations,
          empty: {title: 'هنوز سازمانی ثبت نشده است'},
          columns: [
            {label: 'نام', render: o => el('b', {text: o.name})},
            {label: 'صنعت', render: o => o.industry || el('span', {class: 'adm-muted', text: 'ثبت نشده'})},
            {label: 'ایجاد', render: o => time(o.created_at)}
          ]})]);
    }

    const insufficient = () => el('em', {class: 'adm-insufficient', text: 'داده کافی نیست'});
    function market() {
      const quarter = el('input', {class: 'adm-input', type: 'date', required: true, dir: 'ltr', name: 'quarter'});
      const releaseButton = el('button', {class: 'adm-btn adm-btn--primary', text: 'ثبت انتشار آماری داخلی'});
      const form = el('form', {class: 'adm-form adm-form--inline'}, [
        el('label', {class: 'adm-field'}, [el('span', {class: 'adm-label', text: 'روز آغاز سه‌ماههٔ میلادی پایان‌یافته'}), quarter,
          el('span', {class: 'adm-hint', text: 'مثلاً 2026-07-01؛ فقط سه‌ماهه‌ای که کامل گذشته است.'})]),
        el('div', {class: 'adm-form-actions'}, [releaseButton])]);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const answer = await confirm({
          title: 'انتشار آماری سه‌ماهه ثبت شود؟',
          body: [el('p', {}, ['سه‌ماههٔ آغازشده از ', el('b', {dir: 'ltr', text: quarter.value})]),
            'فقط ارزیابی‌های دارای رضایت و گروه‌های دست‌کم پنج‌حسابی وارد می‌شوند.',
            'هر سه‌ماهه فقط یک‌بار منتشر می‌شود و پس از ثبت، دوباره صادر نمی‌شود.'],
          confirmText: 'ثبت انتشار'
        });
        if (!answer.ok) return;
        const done = await run(releaseButton, () => put('admin/market-releases', {quarter: quarter.value}, 'POST'),
          {success: 'انتشار آماری ثبت شد.'});
        if (done !== undefined) await window.LXA.reload();
      });
      const releases = data.market.length ? data.market.map(release => el('article', {class: 'adm-release'}, [
        el('div', {class: 'adm-release-head'}, [el('h3', {}, ['سه‌ماههٔ ', el('span', {dir: 'ltr', text: release.quarter})]),
          el('span', {class: 'adm-muted adm-hint', text: 'انتشار ' + fmt.date(release.published_at)})]),
        table({caption: 'گروه‌های ' + release.quarter, rows: release.groups, empty: {title: 'گروهی به آستانه نرسید'},
          columns: [
            {label: 'صنعت', render: g => g.industry || el('span', {class: 'adm-muted', text: 'نامشخص'})},
            {label: 'الگو', render: g => mono(g.fingerprint)},
            {label: 'نمونه', cls: 'adm-num', render: g => fmt.num(g.respondents)},
            {label: 'میانه ضرورت', cls: 'adm-num', render: g => g.medianNecessity ?? insufficient()},
            {label: 'میانه آمادگی', cls: 'adm-num', render: g => g.medianReadiness ?? insufficient()},
            {label: 'فعال‌سازی Deep', cls: 'adm-num', render: g => g.deepActivations ?? insufficient()}
          ]})]))
        : [emptyState({title: 'هنوز انتشار آماری ثبت نشده است'})];
      return el('div', {class: 'adm-stack'}, [
        el('section', {class: 'adm-panel'}, [el('div', {class: 'adm-panel-head'}, [el('div', {}, [
          el('h2', {text: 'آمار گروهی رضایت‌محور'}),
          el('p', {class: 'adm-muted', text: 'میانه‌ها فقط وقتی نمایش داده می‌شوند که نمونهٔ کافی وجود داشته باشد؛ در غیر این صورت «داده کافی نیست».'})])]),
        form]),
        el('section', {class: 'adm-panel'}, releases)]);
    }

    function content() {
      const list = table({caption: 'محتوا', key: c => c.slug, rows: data.content,
        empty: {title: 'هنوز محتوایی ساخته نشده است', body: 'با «محتوای تازه» اولین پیش‌نویس را بسازید.'},
        columns: [
          {label: 'عنوان', render: c => el('div', {}, [el('b', {text: c.title}), el('div', {}, mono(c.slug))])},
          {label: 'نوع', render: c => kinds[c.kind] || c.kind},
          {label: 'وضعیت', render: c => chip(states[c.state], c.state === 'published' ? 'ok' : 'neutral')},
          {label: 'نسخه', cls: 'adm-num', render: c => fmt.num(c.revision)},
          {label: 'به‌روزرسانی', render: c => time(c.updated_at)},
          {label: 'اقدام', cls: 'adm-act', render: c => el('button', {class: 'adm-btn adm-btn--sm', type: 'button', text: 'ویرایش',
            'aria-pressed': String(editing === c.slug), onclick: () => { editing = c.slug; conflict = null; swap(renderTab); }})}
        ]});
      const create = el('button', {class: 'adm-btn adm-btn--primary adm-btn--sm', type: 'button', text: '+ محتوای تازه',
        onclick: () => { editing = ''; conflict = null; swap(renderTab); }});
      return el('div', {class: 'adm-cms'}, [
        el('section', {class: 'adm-panel'}, [el('div', {class: 'adm-panel-head'}, [el('div', {}, [el('h2', {text: 'محتوا'}),
          el('p', {class: 'adm-muted', text: 'متن به‌صورت ساده نمایش داده می‌شود (بدون HTML). این CMS جایگزین صفحه‌های عمومی سایت نیست.'})]), create]), list]),
        el('section', {class: 'adm-panel adm-cms-editor'}, editing === null
          ? [emptyState({title: 'یک محتوا را برای ویرایش انتخاب کنید', body: 'یا محتوای تازه بسازید. ذخیره با کنترل نسخه انجام می‌شود.'})]
          : editor(data.content.find(c => c.slug === editing) || {}))]);
    }

    function editor(item) {
      const form = el('form', {class: 'adm-form'});
      const isNew = !item.slug;
      form.append(el('div', {class: 'adm-panel-head'}, [el('h2', {text: isNew ? 'ایجاد محتوا' : 'ویرایش ' + item.slug}),
        el('div', {class: 'adm-revline'}, isNew ? [chip('نسخهٔ تازه', 'neutral')] : [chip('نسخهٔ ' + fmt.num(item.revision), 'neutral'),
          item.published_at ? el('span', {text: 'انتشار اول ' + fmt.date(item.published_at)}) : el('span', {text: 'هنوز منتشر نشده'})])]));
      if (conflict) {
        form.append(el('div', {class: 'adm-conflict', role: 'alert'}, [el('span', {text: conflict}),
          el('button', {class: 'adm-btn adm-btn--sm', type: 'button', text: 'بارگذاری نسخهٔ تازه',
            onclick: async () => { conflict = null; await window.LXA.reload(); }})]));
      }
      const fields = {};
      for (const [field, label, max] of [
        ['slug', 'شناسه انگلیسی مسیر', 63], ['title', 'عنوان', 160], ['body', 'متن', 16000]
      ]) {
        const control = el(field === 'body' ? 'textarea' : 'input', {class: 'adm-input', name: field, required: true, maxlength: String(max),
          rows: field === 'body' ? '10' : null, dir: field === 'slug' ? 'ltr' : null, autocomplete: 'off'});
        control.value = item[field] || '';
        if (field === 'slug') {
          control.pattern = '[a-z0-9][a-z0-9\\-]{0,62}';
          control.readOnly = !!item.slug;
          control.classList.add('adm-input--mono');
        }
        fields[field] = control;
        form.append(el('label', {class: 'adm-field'}, [el('span', {class: 'adm-label', text: label}), control,
          field === 'slug' && !item.slug ? el('span', {class: 'adm-hint', text: 'حروف کوچک انگلیسی، عدد و خط تیره؛ پس از ساخت تغییر نمی‌کند.'}) : null]));
      }
      const selects = el('div', {class: 'adm-row2'});
      for (const [field, label, options] of [['kind', 'نوع', kinds], ['state', 'وضعیت', states]]) {
        const select = el('select', {class: 'adm-input', name: field});
        for (const [value, text] of Object.entries(options)) {
          select.append(el('option', {value, text, selected: value === item[field]}));
        }
        selects.append(el('label', {class: 'adm-field'}, [el('span', {class: 'adm-label', text: label}), select]));
      }
      form.append(selects);
      const button = el('button', {class: 'adm-btn adm-btn--primary', text: 'ثبت محتوا'});
      form.append(el('div', {class: 'adm-form-actions'}, [
        el('button', {class: 'adm-btn adm-btn--ghost', type: 'button', text: 'بستن', onclick: () => { editing = null; conflict = null; swap(renderTab); }}),
        button]));
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(form));
        const slug = values.slug;
        delete values.slug;
        if (values.state === 'published' && item.state !== 'published') {
          const answer = await confirm({title: 'محتوا منتشر شود؟', body: ['پس از ثبت، این متن در صفحهٔ محتوای منتشرشده برای همه قابل مشاهده است.'], confirmText: 'انتشار'});
          if (!answer.ok) return;
        }
        const result = await run(button, () => put('admin/content/' + encodeURIComponent(slug), {...values, revision: item.revision || 0}), {
          success: 'محتوا ثبت شد.',
          onError: error => {
            if (error.status === 409) {
              conflict = error.message + ' نسخهٔ شما ' + fmt.num(item.revision || 0) + ' بود؛ متن خود را جداگانه نگه دارید و نسخهٔ تازه را بارگذاری کنید.';
              const box = form.querySelector('.adm-conflict');
              const node = el('div', {class: 'adm-conflict', role: 'alert'}, [el('span', {text: conflict}),
                el('button', {class: 'adm-btn adm-btn--sm', type: 'button', text: 'بارگذاری نسخهٔ تازه',
                  onclick: async () => { conflict = null; await window.LXA.reload(); }})]);
              if (box) box.replaceWith(node); else form.firstChild.after(node);
            }
          }
        });
        if (result) { editing = result.slug; conflict = null; await window.LXA.reload(); }
      });
      return form;
    }

    let tabHost;
    function renderTab() {
      const view = {overview, accounts, organizations, market, content}[tab]();
      tabHost.replaceChildren(el('div', {class: 'adm-tabpanel', role: 'tabpanel', id: 'panel-' + tab, 'aria-labelledby': 'tab-' + tab}, view));
    }

    function tabBar() {
      const counts = {accounts: null, organizations: data.organizations.length, market: data.market.length, content: data.content.length};
      const bar = el('div', {class: 'adm-tabs', role: 'tablist', 'aria-label': 'بخش‌های عملیات'});
      for (const [key, label] of tabs) {
        const b = el('button', {class: 'adm-tab', role: 'tab', id: 'tab-' + key, type: 'button', 'aria-selected': String(key === tab),
          'aria-controls': 'panel-' + key, tabindex: key === tab ? '0' : '-1'},
        [label, counts[key] ? el('span', {class: 'adm-seg-count', text: fmt.num(counts[key])}) : null]);
        b.addEventListener('click', () => select(key));
        bar.append(b);
      }
      bar.addEventListener('keydown', event => {
        const keys = tabs.map(([k]) => k);
        const at = keys.indexOf(tab);
        const step = {ArrowLeft: 1, ArrowRight: -1, Home: -at, End: keys.length - 1 - at}[event.key];
        if (step === undefined) return;
        event.preventDefault();
        select(keys[(at + step + keys.length) % keys.length]);
        bar.querySelector('[aria-selected="true"]').focus();
      });
      return bar;
    }

    function select(key) {
      tab = key;
      history.replaceState(null, '', '#' + key);
      for (const b of workspace.querySelectorAll('.adm-tab')) {
        const on = b.id === 'tab-' + key;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
      }
      swap(renderTab);
    }

    async function load() {
      const [overviewData, accountsData, organizationsData, contentData, marketData] = await Promise.all([
        api('admin/overview', {messages}), api('admin/accounts?offset=' + accountOffset, {messages}),
        api('admin/organizations', {messages}), api('admin/content', {messages}), api('admin/market-releases', {messages})
      ]);
      data = {overview: overviewData, accounts: accountsData, organizations: organizationsData, content: contentData, market: marketData};
      tabHost = el('div');
      workspace.replaceChildren(tabBar(), tabHost);
      renderTab();
    }

    window.LXA.boot(load);
  })();
}
