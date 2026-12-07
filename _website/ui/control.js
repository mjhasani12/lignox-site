/* Control Center · Deep tariff, receipt review and activation issuance.
   Endpoints, methods and payloads are those of the original admin branch of orders.js:
   GET admin/access · GET deep/tariff · PUT admin/deep/tariff {rial, instructions}
   GET admin/deep/orders · GET admin/deep/orders/{id}/receipt (link)
   POST admin/deep/orders/{id}/review {decision, note} · POST admin/deep/orders/{id}/activation */
(() => {
  'use strict';
  const {el, api, run, confirm, reveal, chip, table, emptyState, segmented, swap, fmt, time, mono, toast} = window.LXA;
  const workspace = document.querySelector('#workspace');
  const messages = {
    401: 'ابتدا وارد حساب شوید.',
    403: 'این عملیات به دسترسی مدیریت نیاز دارد.',
    404: 'سفارش یا ارزیابی مجاز پیدا نشد.',
    409: 'وضعیت تغییر کرده یا کد قابل استفاده نیست. صفحه را تازه‌سازی کنید.',
    413: 'حجم تصویر بیش از حد مجاز است.',
    415: 'فقط تصویر PNG یا JPEG پذیرفته می‌شود.',
    422: 'اطلاعات یا تصویر معتبر نیست.',
    503: 'تعرفه هنوز تعریف نشده است.'
  };
  const labels = {
    awaiting_receipt: 'در انتظار رسید', review: 'در حال بررسی', rejected: 'رد شده',
    approved: 'تأیید پرداخت، در انتظار فعال‌سازی', activated: 'فعال'
  };
  const tones = {review: 'warn', approved: 'info', rejected: 'risk', activated: 'ok', awaiting_receipt: 'neutral'};
  let filter = 'all';
  let open = null;

  const call = (path, method = 'GET', body) => api(path, {method, body, messages});

  function tariffPanel(tariff) {
    const panel = el('section', {class: 'adm-panel adm-tariff', 'aria-labelledby': 'tariff-h'});
    const head = el('div', {class: 'adm-panel-head'}, [
      el('div', {}, [el('h2', {id: 'tariff-h', text: 'تعرفهٔ Deep'}),
        el('p', {class: 'adm-muted', text: 'مبلغ و دستور پرداخت هنگام ثبت هر سفارش در همان سفارش ثبت می‌شود؛ تغییر تعرفه سفارش‌های قبلی را تغییر نمی‌دهد.'})])
    ]);
    panel.append(head);
    const summary = tariff
      ? el('div', {class: 'adm-tariff-now'}, [
        el('p', {class: 'adm-figure'}, [el('span', {class: 'adm-figure-num', text: fmt.num(tariff.rial)}), el('span', {text: ' ریال'})]),
        el('p', {class: 'adm-plain', text: tariff.instructions})])
      : emptyState({title: 'تعرفه هنوز تعریف نشده است', body: 'تا تعریف تعرفه، مشتریان نمی‌توانند سفارش Deep ثبت کنند.', tone: 'warn'});
    panel.append(summary);

    const form = el('form', {class: 'adm-form adm-form--inline', hidden: !!tariff, id: 'tariff-form'});
    const rial = el('input', {class: 'adm-input adm-input--num', name: 'rial', type: 'number', min: '1', step: '1',
      required: true, inputmode: 'numeric', dir: 'ltr', autocomplete: 'off'});
    rial.value = tariff ? tariff.rial : '';
    const preview = el('span', {class: 'adm-hint', 'aria-live': 'polite'});
    const sync = () => { preview.textContent = rial.value ? fmt.num(Number(rial.value)) + ' ریال' : ''; };
    rial.addEventListener('input', sync);
    sync();
    const instructions = el('textarea', {class: 'adm-input', name: 'instructions', required: true, maxlength: '1500', rows: '3'});
    instructions.value = tariff ? tariff.instructions : '';
    const save = el('button', {class: 'adm-btn adm-btn--primary', text: 'ثبت تعرفه'});
    form.append(
      el('label', {class: 'adm-field'}, [el('span', {class: 'adm-label', text: 'تعرفه به ریال'}), rial, preview]),
      el('label', {class: 'adm-field adm-field--grow'}, [el('span', {class: 'adm-label', text: 'دستور پرداخت'}), instructions]),
      el('div', {class: 'adm-form-actions'}, [
        tariff ? el('button', {class: 'adm-btn adm-btn--ghost', type: 'button', text: 'انصراف',
          onclick: () => { form.hidden = true; edit.hidden = false; edit.focus(); }}) : null,
        save]));
    const edit = el('button', {class: 'adm-btn', type: 'button', text: 'ویرایش تعرفه', hidden: !tariff,
      onclick: () => { form.hidden = false; edit.hidden = true; rial.focus(); }});
    head.append(edit);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const fields = new FormData(form);
      const value = Number(fields.get('rial'));
      const answer = await confirm({
        title: 'ثبت تعرفهٔ جدید؟',
        body: [el('p', {}, ['تعرفهٔ سفارش‌های تازه ', el('b', {text: fmt.num(value) + ' ریال'}), ' می‌شود.']),
          'سفارش‌های ثبت‌شده با مبلغ خودشان ادامه می‌دهند. این تغییر در گزارش ممیزی ثبت می‌شود.'],
        confirmText: 'ثبت تعرفه'
      });
      if (!answer.ok) return;
      const done = await run(save, () => call('admin/deep/tariff', 'PUT', {
        rial: value, instructions: fields.get('instructions')
      }), {success: 'تعرفه ثبت شد.'});
      if (done !== undefined) await window.LXA.reload();
    });
    panel.append(form);
    return panel;
  }

  function reviewForm(order) {
    const path = 'admin/deep/orders/' + order.id;
    const form = el('form', {class: 'adm-form'});
    const name = 'decision-' + order.id;
    const choice = (value, text, hint, tone) => el('label', {class: 'adm-choice adm-choice--' + tone}, [
      el('input', {type: 'radio', name: 'decision', value, required: true, id: name + value}),
      el('span', {}, [el('b', {text}), el('small', {text: hint})])]);
    const submit = el('button', {class: 'adm-btn adm-btn--primary', text: 'ثبت تصمیم'});
    form.append(
      el('fieldset', {class: 'adm-choices'}, [el('legend', {class: 'adm-label', text: 'تصمیم پس از تطبیق پرداخت'}),
        choice('approve', 'تأیید پرداخت', 'سفارش منتظر صدور کد می‌شود', 'ok'),
        choice('reject', 'رد پرداخت', 'مشتری می‌تواند رسید تازه بفرستد', 'risk')]),
      el('label', {class: 'adm-field'}, [el('span', {class: 'adm-label', text: 'یادداشت بررسی (اختیاری، برای مشتری نمایش داده می‌شود)'}),
        el('textarea', {class: 'adm-input', name: 'note', maxlength: '500', rows: '2'})]),
      el('div', {class: 'adm-form-actions'}, [submit]));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const fields = new FormData(form);
      const decision = fields.get('decision');
      const approve = decision === 'approve';
      const answer = await confirm({
        title: approve ? 'پرداخت تأیید شود؟' : 'پرداخت رد شود؟',
        body: [el('p', {}, ['سفارش ', mono(fmt.short(order.id)), ' · ', fmt.rial(order.rial)]),
          approve ? 'تأیید پرداخت کد صادر نمی‌کند؛ صدور کد گام جداگانه است.'
            : 'سفارش به وضعیت «رد شده» می‌رود و یادداشت شما به مشتری نمایش داده می‌شود.',
          'تصمیم ثبت‌شده قابل بازگشت از این صفحه نیست.'],
        confirmText: approve ? 'تأیید پرداخت' : 'رد پرداخت', tone: approve ? 'primary' : 'danger'
      });
      if (!answer.ok) return;
      const done = await run(submit, () => call(path + '/review', 'POST', {
        decision, note: fields.get('note')
      }), {success: approve ? 'پرداخت تأیید شد؛ اکنون می‌توانید کد صادر کنید.' : 'پرداخت رد شد.'});
      if (done !== undefined) { open = approve ? order.id : null; await window.LXA.reload(); }
    });
    return form;
  }

  function activationBlock(order) {
    const path = 'admin/deep/orders/' + order.id;
    const issued = !!order.activation_expires;
    const button = el('button', {class: 'adm-btn adm-btn--primary', type: 'button', text: issued ? 'چرخش کد فعال‌سازی' : 'صدور کد فعال‌سازی'});
    button.addEventListener('click', async () => {
      const answer = await confirm({
        title: issued ? 'کد تازه صادر شود؟' : 'کد فعال‌سازی صادر شود؟',
        body: [issued ? 'کد قبلی بلافاصله بی‌اعتبار می‌شود و کد تازه هفت روز اعتبار دارد.' : 'کد هفت روز اعتبار دارد و فقط یک‌بار قابل استفاده است.',
          'کد فقط یک‌بار در این صفحه نمایش داده می‌شود و ذخیره نمی‌شود.'],
        confirmText: issued ? 'چرخش کد' : 'صدور کد'
      });
      if (!answer.ok) return;
      const result = await run(button, () => call(path + '/activation', 'POST'), {success: null});
      if (!result) return;
      toast(result.emailQueued ? 'ارسال ایمیل کد در صف قرار گرفت.' : 'کد صادر شد. آن را از مسیر امن به خریدار تحویل دهید.', 'ok');
      await reveal({
        title: 'کد فعال‌سازی سفارش ' + fmt.short(order.id),
        secret: result.code,
        lines: [
          'اعتبار تا ' + fmt.date(result.expiresAt) + '.',
          result.emailQueued ? 'ایمیل کد برای خریدار در صف ارسال قرار گرفت.' : 'ایمیل پیکربندی نشده است؛ کد را از مسیر امن به خریدار تحویل دهید.',
          'پس از بستن این پنجره، کد دوباره قابل نمایش نیست؛ در صورت نیاز کد تازه صادر کنید.'
        ]
      });
      open = null;
      await window.LXA.reload();
    });
    return el('div', {class: 'adm-activation'}, [
      el('div', {}, [el('h4', {text: issued ? 'کد صادر شده است' : 'منتظر صدور کد'}),
        el('p', {class: 'adm-muted', text: issued ? 'انقضای کد فعلی: ' + fmt.date(order.activation_expires) + '. صدور دوباره کد قبلی را باطل می‌کند.' : 'پرداخت تأیید شده است. صدور کد گام جداگانه و ممیزی‌شده است.'})]),
      button]);
  }

  function detail(order) {
    const path = 'admin/deep/orders/' + order.id;
    return el('div', {class: 'adm-detail-grid'}, [
      el('dl', {class: 'adm-facts'}, [
        el('dt', {text: 'شناسهٔ سفارش'}), el('dd', {}, mono(order.id)),
        el('dt', {text: 'ارزیابی Scan'}), el('dd', {}, mono(order.scan_id)),
        el('dt', {text: 'حساب خریدار'}), el('dd', {}, mono(order.account_id)),
        el('dt', {text: 'رسید'}), el('dd', {}, [
          el('a', {class: 'adm-link', href: '/api/v1/' + path + '/receipt', text: 'دریافت تصویر رسید'}),
          el('small', {class: 'adm-muted adm-block', text: 'هر مشاهدهٔ رسید در گزارش ممیزی ثبت می‌شود.'})])
      ]),
      order.status === 'review' ? reviewForm(order) : activationBlock(order)
    ]);
  }

  function queueView(queue) {
    const section = el('section', {class: 'adm-panel', 'aria-labelledby': 'queue-h'});
    const counts = {all: queue.length, review: 0, approved: 0};
    for (const order of queue) counts[order.status] = (counts[order.status] || 0) + 1;
    const holder = el('div', {class: 'adm-table-host'});
    const render = () => {
      const rows = queue.filter(order => filter === 'all' || order.status === filter);
      holder.replaceChildren(table({
        caption: 'صف رسیدها', label: 'صف رسیدها و فعال‌سازی',
        key: order => order.id, rows,
        empty: queue.length ? {title: 'در این فیلتر موردی نیست'} : {title: 'رسیدی در صف نیست.', body: 'رسیدهای تازه پس از بارگذاری مشتری اینجا ظاهر می‌شوند.'},
        columns: [
          {label: 'سفارش', render: o => mono(fmt.short(o.id))},
          {label: 'مبلغ', cls: 'adm-num', render: o => fmt.rial(o.rial)},
          {label: 'وضعیت', render: o => chip(labels[o.status] || o.status, tones[o.status])},
          {label: 'دریافت رسید', render: o => time(o.receipt_at)},
          {label: 'بررسی', render: o => time(o.reviewed_at)},
          {label: 'کد', render: o => o.status !== 'approved' ? el('span', {class: 'adm-muted', text: '—'})
            : o.activation_expires ? chip('صادر شده', 'ok') : chip('صادر نشده', 'neutral')},
          {label: 'اقدام', cls: 'adm-act', render: o => {
            const b = el('button', {class: 'adm-btn adm-btn--sm', type: 'button', 'aria-expanded': String(open === o.id),
              text: o.status === 'review' ? 'بررسی رسید' : (o.activation_expires ? 'مدیریت کد' : 'صدور کد')});
            b.addEventListener('click', () => toggle(b, o.id));
            return b;
          }}
        ],
        detail
      }));
      for (const row of holder.querySelectorAll('.adm-row')) {
        row.classList.toggle('is-open', row.dataset.key === open);
      }
    };
    section.append(el('div', {class: 'adm-panel-head'}, [
      el('div', {}, [el('h2', {id: 'queue-h', text: 'صف رسیدها و فعال‌سازی'}),
        el('p', {class: 'adm-muted', text: 'قدیمی‌ترین رسید بالاتر است. تصمیم پرداخت و صدور کد هرکدام جداگانه ممیزی می‌شوند.'})]),
      segmented('فیلتر وضعیت', [
        {value: 'all', label: 'همه', count: counts.all},
        {value: 'review', label: 'در حال بررسی', count: counts.review},
        {value: 'approved', label: 'منتظر کد', count: counts.approved}
      ], filter, value => { filter = value; swap(render); })
    ]), holder);
    render();
    return section;
  }

  function toggle(button, id) {
    const row = button.closest('tr');
    const next = open === id ? null : id;
    for (const r of workspace.querySelectorAll('.adm-row.is-open')) {
      r.classList.remove('is-open');
      r.querySelector('.adm-act button')?.setAttribute('aria-expanded', 'false');
    }
    open = next;
    if (next) {
      row.classList.add('is-open');
      button.setAttribute('aria-expanded', 'true');
      const first = row.nextElementSibling?.querySelector('input,textarea,button,a');
      setTimeout(() => first?.focus({preventScroll: true}), 60);
    }
  }

  async function load() {
    let tariff = null;
    try { tariff = await call('deep/tariff'); } catch (error) {
      if (error.status !== 503) throw error; /* An empty catalog can be configured. */
    }
    const queue = await call('admin/deep/orders');
    const review = queue.filter(order => order.status === 'review').length;
    const approved = queue.length - review;
    const summary = el('div', {class: 'adm-kpis adm-kpis--3'}, [
      kpi('رسید در انتظار بررسی', review, review ? 'warn' : 'calm'),
      kpi('تأییدشده، منتظر کد', approved, 'calm'),
      kpi('تعرفهٔ فعلی', tariff ? tariff.rial : null, 'calm', tariff ? 'ریال' : 'تعریف نشده')
    ]);
    workspace.replaceChildren(summary, el('div', {class: 'adm-stack'}, [queueView(queue), tariffPanel(tariff)]));
    for (const node of summary.querySelectorAll('[data-count]')) window.LXA.countUp(node, Number(node.dataset.count));
  }

  function kpi(label, value, tone, unit) {
    return el('article', {class: 'adm-kpi adm-kpi--' + tone}, [
      el('h3', {text: label}),
      el('p', {}, [typeof value === 'number' ? el('strong', {dataset: {count: String(value)}, text: fmt.num(value)})
        : el('strong', {class: 'adm-muted', text: '—'}), unit ? el('small', {text: unit}) : null])]);
  }

  window.LXA.boot(load);
})();
