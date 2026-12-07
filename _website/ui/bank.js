/* Control Center · Deep question bank (versioned publish).
   GET admin/deep-bank → {revision, questions} · GET admin/deep-bank/revisions (history)
   POST admin/deep-bank/revisions {expected_revision, changes: {[id]: {text, help, weight}}, rationale}
   409 = a newer revision exists → reload is required before publishing. */
(() => {
  'use strict';
  const {el, api, run, confirm, chip, emptyState, fmt, mono, toast} = window.LXA;
  const workspace = document.querySelector('#workspace');
  const messages = {
    401: 'ابتدا وارد حساب شوید.', 403: 'مجوز مدیریت لازم است.',
    409: 'نسخه جدیدتری ثبت شده است. صفحه را تازه‌سازی کنید.',
    422: 'متن، دلیل یا وزن را بررسی کنید.'
  };
  const categories = {strategy: 'راهبرد', leadership: 'رهبری', structure: 'ساختار', culture: 'فرهنگ', bpm: 'فرایندها',
    sales: 'فروش', marketing: 'بازاریابی', customer: 'مشتری', production: 'تولید', quality: 'کیفیت', maintenance: 'نگهداری',
    inventory: 'انبار', procurement: 'تأمین', finance: 'مالی', hr: 'منابع انسانی', it: 'فناوری اطلاعات', data: 'داده',
    ai: 'هوش مصنوعی', rnd: 'تحقیق و توسعه', risk: 'ریسک'};
  let draft;
  let selected;
  let query = '';
  let conflict = false;

  const request = (path, body) => api('admin/deep-bank' + path, body === undefined ? {messages} : {method: 'POST', body, messages});

  function questionList() {
    const list = el('ul', {class: 'adm-qlist', 'aria-label': 'پرسش‌های Deep'});
    const q = query.trim().toLowerCase();
    let group = null;
    const items = draft.questions.filter(item => !q || [item.id, item.subcategory, item.text].join(' ').toLowerCase().includes(q));
    for (const item of items) {
      if (item.category !== group) {
        group = item.category;
        list.append(el('li', {class: 'adm-qgroup', role: 'presentation', text: categories[group] || group}));
      }
      const button = el('button', {class: 'adm-q', type: 'button', 'aria-current': String(item.id === selected), dataset: {id: item.id}}, [
        mono(item.id), el('span', {class: 'adm-q-sub', text: item.subcategory}),
        el('span', {class: 'adm-q-w', text: 'وزن ' + fmt.num(Number(item.weight))})]);
      button.addEventListener('click', () => { selected = item.id; render(true); });
      list.append(el('li', {}, button));
    }
    if (!items.length) list.append(el('li', {}, emptyState({title: 'پرسشی با این عبارت پیدا نشد'})));
    return list;
  }

  function editor() {
    const q = draft.questions.find(item => item.id === selected);
    const form = el('form', {class: 'adm-form', id: 'bank'});
    const text = el('textarea', {class: 'adm-input', name: 'text', minlength: '16', maxlength: '500', required: true, rows: '3'});
    text.value = q.text;
    const help = el('textarea', {class: 'adm-input', name: 'help', maxlength: '500', rows: '2'});
    help.value = q.help || '';
    const weights = el('div', {class: 'adm-weight', role: 'radiogroup', 'aria-label': 'وزن'}, [1, 2, 3].map(w => el('label', {}, [
      el('input', {type: 'radio', name: 'weight', value: String(w), required: true, checked: Number(q.weight) === w}),
      el('span', {text: fmt.num(w)})])));
    const rationale = el('textarea', {class: 'adm-input', name: 'rationale', minlength: '12', maxlength: '800', required: true, rows: '2'});
    const counter = (input, max) => {
      const node = el('span', {class: 'adm-counter'});
      const sync = () => { node.textContent = fmt.num(input.value.length) + ' / ' + fmt.num(max); };
      input.addEventListener('input', sync);
      sync();
      return node;
    };
    const diff = el('div', {class: 'adm-diff', 'aria-live': 'polite'});
    const publish = el('button', {class: 'adm-btn adm-btn--primary', text: 'انتشار برای ارزیابی‌های جدید'});
    const changes = () => {
      const weight = Number(new FormData(form).get('weight'));
      const list = [];
      if (text.value.trim() !== q.text) list.push(['متن', q.text, text.value.trim()]);
      if ((help.value.trim() || null) !== (q.help || null)) list.push(['راهنما', q.help || '—', help.value.trim() || '—']);
      if (weight !== Number(q.weight)) list.push(['وزن', fmt.num(Number(q.weight)), fmt.num(weight)]);
      return list;
    };
    const syncDiff = () => {
      const list = changes();
      diff.replaceChildren(...(list.length ? list.map(([label, before, after]) => el('div', {class: 'adm-diff-item'}, [
        el('h4', {text: label}), el('del', {text: before}), el('ins', {text: after})]))
        : [el('p', {class: 'adm-muted', text: 'هنوز تغییری نسبت به نسخهٔ منتشرشده ایجاد نکرده‌اید.'})]));
      workspace.querySelector(`.adm-q[data-id="${q.id}"]`)?.classList.toggle('is-dirty', list.length > 0);
    };
    form.addEventListener('input', syncDiff);
    form.append(...[
      el('div', {class: 'adm-meta'}, [mono(q.id), el('span', {text: q.subcategory}), chip(categories[q.category] || q.category, 'neutral'),
        ]),
      conflict ? el('div', {class: 'adm-conflict', role: 'alert'}, [
        el('span', {text: 'نسخهٔ جدیدتری از بانک منتشر شده است. پیش از انتشار، نسخهٔ تازه را بارگذاری و تغییرات را دوباره بررسی کنید.'}),
        el('button', {class: 'adm-btn adm-btn--sm', type: 'button', text: 'بارگذاری نسخهٔ تازه', onclick: async () => { conflict = false; await window.LXA.reload(); }})]) : null,
      el('label', {class: 'adm-field'}, [el('span', {class: 'adm-label', text: 'متن'}), text, counter(text, 500)]),
      el('label', {class: 'adm-field'}, [el('span', {class: 'adm-label', text: 'راهنما'}), help, counter(help, 500)]),
      el('div', {class: 'adm-field'}, [el('span', {class: 'adm-label', text: 'وزن (۱ تا ۳)'}), weights]),
      el('div', {class: 'adm-field'}, [el('span', {class: 'adm-label', text: 'پیش‌نمایش تغییر'}), diff]),
      el('label', {class: 'adm-field'}, [el('span', {class: 'adm-label', text: 'دلیل تغییر (در تاریخچهٔ نسخه ثبت می‌شود)'}), rationale, counter(rationale, 800)]),
      el('div', {class: 'adm-form-actions'}, [publish])].filter(Boolean));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const fields = new FormData(form);
      const id = q.id;
      const list = changes();
      const answer = await confirm({
        title: 'انتشار نسخهٔ ' + fmt.num(draft.revision + 1) + ' بانک Deep؟',
        body: [el('p', {}, ['پرسش ', mono(id), list.length ? ' · ' + list.map(c => c[0]).join('، ') : ' · بدون تغییر محتوایی']),
          'فقط ارزیابی‌های Deep تازه از این نسخه استفاده می‌کنند؛ پیش‌نویس‌ها و نتایج ذخیره‌شده تغییر نمی‌کنند.',
          'انتشار در تاریخچهٔ نسخه‌ها و گزارش ممیزی ثبت می‌شود.'],
        confirmText: 'انتشار'
      });
      if (!answer.ok) return;
      const result = await run(publish, () => request('/revisions', {
        expected_revision: draft.revision,
        changes: {[id]: {text: fields.get('text'), help: fields.get('help') || null,
          weight: Number(fields.get('weight'))}},
        rationale: fields.get('rationale')
      }), {success: r => 'نسخه ' + r.id + ' منتشر شد.', onError: error => {
        if (error.status === 409) { conflict = true; render(true); }
      }});
      if (result) { conflict = false; await window.LXA.reload(); }
    });
    queueMicrotask(syncDiff);
    return form;
  }

  function history(revisions) {
    return el('section', {class: 'adm-panel', 'aria-labelledby': 'hist-h'}, [
      el('div', {class: 'adm-panel-head'}, [el('h2', {id: 'hist-h', text: 'تاریخچهٔ نسخه‌ها'})]),
      revisions.length ? el('ol', {class: 'adm-timeline'}, revisions.map(r => el('li', {}, [
        el('p', {}, [el('b', {text: 'نسخهٔ ' + fmt.num(r.id)}), ' · ', el('small', {text: fmt.date(r.published_at)})]),
        el('p', {class: 'adm-plain adm-muted', text: r.rationale})])))
        : emptyState({title: 'هنوز نسخه‌ای منتشر نشده است', body: 'پرسش‌ها از بانک اولیهٔ ۶۰ پرسشی خوانده می‌شوند.'})
    ]);
  }

  let revisions = [];
  function render(keepSearch) {
    const searchInput = el('input', {class: 'adm-input', type: 'search', placeholder: 'جست‌وجوی شناسه یا موضوع', 'aria-label': 'جست‌وجوی پرسش'});
    searchInput.value = query;
    searchInput.addEventListener('input', () => {
      query = searchInput.value;
      const list = workspace.querySelector('.adm-qlist');
      list.replaceWith(questionList());
    });
    const active = document.activeElement?.closest?.('.adm-q')?.dataset.id;
    workspace.replaceChildren(
      el('div', {class: 'adm-kpis'}, [
        el('article', {class: 'adm-kpi adm-kpi--calm'}, [el('h3', {text: 'نسخهٔ منتشرشده'}), el('p', {}, el('strong', {text: draft.revision ? fmt.num(draft.revision) : 'اولیه'}))]),
        el('article', {class: 'adm-kpi adm-kpi--calm'}, [el('h3', {text: 'پرسش‌های Deep'}), el('p', {}, el('strong', {text: fmt.num(draft.questions.length)}))]),
        el('article', {class: 'adm-kpi adm-kpi--calm'}, [el('h3', {text: 'آخرین انتشار'}), el('p', {}, el('strong', {class: 'adm-kpi-text', text: revisions[0] ? fmt.rel(revisions[0].published_at) : '—'}))])
      ]),
      el('div', {class: 'adm-bank'}, [
        el('div', {class: 'adm-form'}, [el('div', {class: 'adm-search'}, [searchInput]), questionList()]),
        el('div', {}, [el('section', {class: 'adm-panel', 'aria-labelledby': 'ed-h'}, [
          el('div', {class: 'adm-panel-head'}, [el('h2', {id: 'ed-h', text: 'ویرایش پرسش'}),
            chip('هر انتشار یک پرسش', 'neutral')]), editor()]), history(revisions)])
      ]));
    if (keepSearch && active) workspace.querySelector(`.adm-q[data-id="${active}"]`)?.focus();
    workspace.querySelector('.adm-q[aria-current="true"]')?.scrollIntoView({block: 'nearest'});
  }

  async function load() {
    draft = await request('');
    try { revisions = await request('/revisions'); } catch (error) {
      if (error.status === 401 || error.status === 403) throw error;
      revisions = [];
      toast('تاریخچهٔ نسخه‌ها در دسترس نیست.', 'warn');
    }
    if (!selected || !draft.questions.some(q => q.id === selected)) selected = draft.questions[0]?.id;
    if (!selected) { workspace.replaceChildren(emptyState({title: 'پرسشی در بانک نیست'})); return; }
    render(false);
  }

  window.LXA.boot(load);
})();
