/* Control Center · account erasure approvals.
   Same calls as the admin branch of privacy-tools.js:
   GET admin/erasure · POST admin/erasure/{id}/approve {confirm: "ERASE"} */
(() => {
  'use strict';
  const {el, api, run, confirm, chip, table, fmt, time} = window.LXA;
  const workspace = document.querySelector('#workspace');
  const messages = {
    retention_review_required: 'سوابق پرداخت به بررسی نگهداری نیاز دارند.',
    organization_ownership_transfer_required: 'ابتدا مالکیت سازمان مشترک منتقل شود.',
    pending_erasure_not_found: 'درخواست در انتظار دیگر وجود ندارد.',
    authentication_required: 'ابتدا وارد حساب شوید.',
    admin_required: 'مجوز مدیریت لازم است.'
  };
  const blocked = new Map(); /* request id → server exception slug, kept for this view only */

  async function approve(button, request) {
    const answer = await confirm({
      title: 'حذف دائمی حساب؟',
      body: [el('p', {}, ['حساب ', el('b', {dir: 'ltr', text: request.email}), ' و داده‌های قابل حذف آن برای همیشه پاک می‌شود.']),
        el('ul', {class: 'adm-secret-notes'}, [
          el('li', {text: 'سرور پیش از حذف، سوابق پرداخت در حال نگهداری و مالکیت سازمان مشترک را بررسی می‌کند.'}),
          el('li', {text: 'سوابق ممیزی حفظ می‌شود؛ این اقدام بازگشت‌پذیر نیست.'})])],
      confirmText: 'تأیید حذف', tone: 'danger', typed: 'ERASE'
    });
    if (!answer.ok) return;
    const result = await run(button, () => api('admin/erasure/' + request.id + '/approve', {
      method: 'POST', body: {confirm: answer.values.typed}, messages
    }), {
      success: 'حساب حذف شد و رویداد در گزارش ممیزی ثبت شد.',
      onError: error => {
        if (error.status === 409) { blocked.set(request.id, error.detail); window.LXA.reload(); }
      }
    });
    if (result !== undefined) { blocked.delete(request.id); await window.LXA.reload(); }
  }

  async function load() {
    const queue = await api('admin/erasure', {messages});
    workspace.replaceChildren(
      el('div', {class: 'adm-kpis'}, [
        el('article', {class: 'adm-kpi adm-kpi--' + (queue.length ? 'warn' : 'calm')}, [
          el('h3', {text: 'درخواست‌های در انتظار'}), el('p', {}, el('strong', {text: fmt.num(queue.length)}))]),
        el('article', {class: 'adm-kpi adm-kpi--calm'}, [
          el('h3', {text: 'نیازمند اقدام پیش از حذف'}),
          el('p', {}, [el('strong', {text: fmt.num([...blocked.keys()].filter(id => queue.some(r => r.id === id)).length)}),
            el('small', {text: 'در همین نشست'})])])
      ]),
      el('section', {class: 'adm-panel', 'aria-labelledby': 'er-h'}, [
        el('div', {class: 'adm-panel-head'}, [el('div', {}, [
          el('h2', {id: 'er-h', text: 'صف حذف حساب'}),
          el('p', {class: 'adm-muted', text: 'فقط درخواست‌های تأییدشده توسط صاحب حساب اینجا هستند. استثناهای نگهداری و مالکیت را سرور تعیین می‌کند.'})])]),
        table({
          caption: 'صف حذف حساب', key: r => r.id, rows: queue,
          empty: {title: 'درخواستی در صف نیست.', body: 'وقتی مشتری با تأیید رمز درخواست حذف بدهد، اینجا ظاهر می‌شود.'},
          columns: [
            {label: 'حساب', render: r => el('span', {dir: 'ltr', class: 'adm-mono', text: r.email})},
            {label: 'ثبت درخواست', render: r => time(r.created_at)},
            {label: 'وضعیت', render: r => {
              const slug = blocked.get(r.id);
              return slug ? chip(messages[slug] || 'نیازمند بررسی', 'warn') : chip('در انتظار بررسی مدیر', 'neutral');
            }},
            {label: 'اقدام', cls: 'adm-act', render: r => {
              const b = el('button', {class: 'adm-btn adm-btn--sm adm-btn--danger', type: 'button', text: 'بررسی و حذف'});
              b.addEventListener('click', () => approve(b, r));
              return b;
            }}
          ]
        })
      ]));
  }

  window.LXA.boot(load);
})();
