/* Control Center · consulting follow-up queue.
   Same calls as the admin branch of consulting.js:
   GET admin/consulting/requests · POST admin/consulting/requests/{id}/status {state[, scheduled_at]} */
(() => {
  'use strict';
  const {el, api, run, confirm, chip, table, segmented, swap, fmt, time, mono} = window.LXA;
  const workspace = document.querySelector('#workspace');
  const messages = {
    401: 'ابتدا وارد حساب شوید.', 403: 'این عملیات به مجوز مدیریت نیاز دارد.',
    404: 'درخواست در دسترس نیست.', 409: 'وضعیت درخواست تغییر کرده است.',
    422: 'اطلاعات درخواست یا زمان جلسه معتبر نیست.', 429: 'لطفاً بعداً دوباره تلاش کنید.',
    future_schedule_required: 'زمان جلسه باید در آینده باشد.'
  };
  const labels = {
    new: 'جدید', contacted: 'تماس انجام شد', scheduled: 'جلسه تعیین شد',
    closed: 'بسته', withdrawn: 'پس گرفته شد'
  };
  const tones = {new: 'warn', contacted: 'info', scheduled: 'ok', closed: 'neutral', withdrawn: 'neutral'};
  const topics = {
    process: 'بهبود فرایند', digital: 'تحول دیجیتال', erp: 'بررسی ERP',
    organization: 'ساختار سازمان', other: 'موضوع دیگر'
  };
  const flow = ['new', 'contacted', 'scheduled'];
  let filter = 'all';
  let open = null;

  const post = (path, body) => api(path, {method: 'POST', body, messages});
  const after = async result => { if (result !== undefined) await window.LXA.reload(); };

  function steps(status) {
    const at = flow.indexOf(status);
    return el('ol', {class: 'adm-steps', 'aria-label': 'مرحلهٔ پیگیری'}, flow.map((step, i) =>
      el('li', {class: i < at ? 'is-done' : i === at ? 'is-now' : '', 'aria-current': i === at ? 'step' : null, text: labels[step]})));
  }

  function localValue(iso) {
    const d = iso ? new Date(iso) : new Date(Date.now() + 86400000);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function controls(item) {
    const path = 'admin/consulting/requests/' + item.id + '/status';
    const box = el('div', {class: 'adm-form'});
    if (item.status === 'new') {
      const contacted = el('button', {class: 'adm-btn adm-btn--primary', type: 'button', text: 'ثبت تماس انجام‌شده'});
      contacted.addEventListener('click', async () => after(await run(contacted,
        () => post(path, {state: 'contacted'}), {success: 'تماس ثبت شد.'})));
      box.append(el('div', {class: 'adm-activation'}, [
        el('div', {}, [el('h4', {text: 'گام بعد: تماس با مشتری'}),
          el('p', {class: 'adm-muted', text: 'پس از تماس، ثبت کنید تا امکان تعیین جلسه باز شود.'})]), contacted]));
    }
    if (['contacted', 'scheduled'].includes(item.status)) {
      const form = el('form', {class: 'adm-form'});
      const input = el('input', {class: 'adm-input', type: 'datetime-local', required: true, dir: 'ltr', name: 'scheduled_at',
        min: localValue(new Date(Date.now() + 60000).toISOString())});
      input.value = localValue(item.scheduled_at);
      const button = el('button', {class: 'adm-btn adm-btn--primary', text: item.status === 'scheduled' ? 'تغییر زمان جلسه' : 'ثبت زمان جلسه'});
      form.append(el('label', {class: 'adm-field'}, [
        el('span', {class: 'adm-label', text: 'زمان جلسه، بر اساس منطقه زمانی دستگاه'}), input,
        el('span', {class: 'adm-hint', text: 'منطقهٔ زمانی این دستگاه: ' + Intl.DateTimeFormat().resolvedOptions().timeZone})]),
      el('div', {class: 'adm-form-actions'}, [button]));
      form.addEventListener('submit', async event => {
        event.preventDefault();
        after(await run(button, () => post(path, {state: 'scheduled', scheduled_at: new Date(input.value).toISOString()}),
          {success: 'زمان جلسه ثبت شد.'}));
      });
      box.append(form);
    }
    const close = el('button', {class: 'adm-btn adm-btn--ghost', type: 'button', text: 'بستن درخواست'});
    close.addEventListener('click', async () => {
      const answer = await confirm({
        title: 'درخواست بسته شود؟',
        body: [el('p', {}, [topics[item.topic] || item.topic, ' · ', el('span', {dir: 'ltr', text: item.email})]),
          'درخواست بسته از صف پیگیری خارج می‌شود و از این صفحه باز نمی‌شود.'],
        confirmText: 'بستن درخواست', tone: 'danger'
      });
      if (answer.ok) after(await run(close, () => post(path, {state: 'closed'}), {success: 'درخواست بسته شد.'}));
    });
    box.append(el('div', {class: 'adm-form-actions'}, [close]));
    return box;
  }

  function detail(item) {
    return el('div', {class: 'adm-detail-grid'}, [
      el('div', {class: 'adm-form'}, [
        steps(item.status),
        el('dl', {class: 'adm-facts'}, [
          el('dt', {text: 'ایمیل'}), el('dd', {}, el('span', {dir: 'ltr', text: item.email})),
          el('dt', {text: 'ثبت'}), el('dd', {text: fmt.date(item.created_at)}),
          el('dt', {text: 'Scan پیوسته'}), el('dd', {}, item.scan_id ? mono(item.scan_id) : el('span', {class: 'adm-muted', text: 'بدون Scan'})),
          el('dt', {text: 'یادداشت مشتری'}), el('dd', {class: 'adm-plain', text: item.customer_note || '—'})
        ])]),
      controls(item)
    ]);
  }

  function toggle(button, id) {
    const row = button.closest('tr');
    const next = open === id ? null : id;
    for (const r of workspace.querySelectorAll('.adm-row.is-open')) {
      r.classList.remove('is-open');
      r.querySelector('.adm-act button')?.setAttribute('aria-expanded', 'false');
    }
    open = next;
    if (next) { row.classList.add('is-open'); button.setAttribute('aria-expanded', 'true'); }
  }

  async function load() {
    const items = await api('admin/consulting/requests', {messages});
    const counts = {all: items.length, new: 0, contacted: 0, scheduled: 0};
    for (const item of items) counts[item.status] = (counts[item.status] || 0) + 1;
    const upcoming = items.filter(item => item.scheduled_at && new Date(item.scheduled_at) > new Date())
      .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))[0];
    const holder = el('div');
    const render = () => {
      const rows = items.filter(item => filter === 'all' || item.status === filter);
      holder.replaceChildren(table({
        caption: 'صف درخواست‌های مشاوره', key: item => item.id, rows,
        empty: items.length ? {title: 'در این فیلتر موردی نیست'}
          : {title: 'درخواستی در فهرست نیست.', body: 'درخواست‌های بسته یا پس‌گرفته‌شده در این صف نمایش داده نمی‌شوند.'},
        columns: [
          {label: 'موضوع', render: i => el('b', {text: topics[i.topic] || i.topic})},
          {label: 'مشتری', render: i => el('span', {dir: 'ltr', class: 'adm-mono', text: i.email})},
          {label: 'یادداشت', render: i => i.customer_note ? el('p', {class: 'adm-note', text: i.customer_note}) : el('span', {class: 'adm-muted', text: '—'})},
          {label: 'وضعیت', render: i => chip(labels[i.status] || i.status, tones[i.status])},
          {label: 'جلسه', render: i => i.scheduled_at ? el('time', {datetime: i.scheduled_at, text: fmt.date(i.scheduled_at)}) : el('span', {class: 'adm-muted', text: '—'})},
          {label: 'ثبت', render: i => time(i.created_at)},
          {label: 'اقدام', cls: 'adm-act', render: i => {
            const b = el('button', {class: 'adm-btn adm-btn--sm', type: 'button', 'aria-expanded': String(open === i.id), text: 'پیگیری'});
            b.addEventListener('click', () => toggle(b, i.id));
            return b;
          }}
        ],
        detail
      }));
      for (const row of holder.querySelectorAll('.adm-row')) row.classList.toggle('is-open', row.dataset.key === open);
    };
    const kpi = (label, value, tone, extra) => el('article', {class: 'adm-kpi adm-kpi--' + tone}, [
      el('h3', {text: label}), el('p', {}, [el('strong', {text: value}), extra ? el('small', {text: extra}) : null])]);
    workspace.replaceChildren(
      el('div', {class: 'adm-kpis'}, [
        kpi('جدید، منتظر تماس', fmt.num(counts.new), counts.new ? 'warn' : 'calm'),
        kpi('تماس گرفته‌شده', fmt.num(counts.contacted), 'calm'),
        kpi('جلسهٔ تعیین‌شده', fmt.num(counts.scheduled), 'calm'),
        kpi('نزدیک‌ترین جلسه', upcoming ? fmt.rel(upcoming.scheduled_at) : '—', 'calm', upcoming ? fmt.date(upcoming.scheduled_at) : 'جلسه‌ای ثبت نشده')
      ]),
      el('section', {class: 'adm-panel', 'aria-labelledby': 'cq-h'}, [
        el('div', {class: 'adm-panel-head'}, [
          el('div', {}, [el('h2', {id: 'cq-h', text: 'صف پیگیری'}),
            el('p', {class: 'adm-muted', text: 'قدیمی‌ترین درخواست بالاتر است. پس گرفتن اجازهٔ تماس، درخواست را فوراً از این صف حذف می‌کند.'})]),
          segmented('فیلتر وضعیت', [
            {value: 'all', label: 'همه', count: counts.all}, {value: 'new', label: 'جدید', count: counts.new},
            {value: 'contacted', label: 'تماس', count: counts.contacted}, {value: 'scheduled', label: 'جلسه', count: counts.scheduled}
          ], filter, value => { filter = value; swap(render); })]),
        holder]));
    render();
  }

  window.LXA.boot(load);
})();
