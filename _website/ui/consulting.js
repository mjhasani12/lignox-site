const workspace = document.querySelector('#workspace');
const status = document.querySelector('#status');
const requestForm = document.querySelector('#request');
const admin = 'admin' in workspace.dataset;
const labels = {
  new: 'جدید', contacted: 'تماس انجام شد', scheduled: 'جلسه تعیین شد',
  closed: 'بسته', withdrawn: 'پس گرفته شد'
};
const topics = {
  process: 'بهبود فرایند', digital: 'تحول دیجیتال', erp: 'بررسی ERP',
  organization: 'ساختار سازمان', other: 'موضوع دیگر'
};

async function api(path, body) {
  const options = body === undefined ? {} : {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
  };
  const response = await fetch('/api/v1/' + path, options);
  if (!response.ok) throw new Error({
    401: 'ابتدا وارد حساب شوید.', 403: 'این عملیات به مجوز مدیریت نیاز دارد.',
    404: 'درخواست در دسترس نیست.', 409: 'وضعیت درخواست تغییر کرده است.',
    422: 'اطلاعات درخواست یا زمان جلسه معتبر نیست.', 429: 'لطفاً بعداً دوباره تلاش کنید.'
  }[response.status] || 'درخواست انجام نشد.');
  return response.json();
}

function element(parent, tag, content = '') {
  const node = document.createElement(tag);
  node.textContent = content;
  parent.append(node);
  return node;
}

async function submit(button, handler) {
  button.disabled = true;
  status.textContent = 'در حال پردازش…';
  try {
    await handler();
    await load();
    status.textContent = 'تغییر ثبت شد.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

function updateButton(parent, title, handler) {
  const button = element(parent, 'button', title);
  button.addEventListener('click', () => submit(button, handler));
}

function controls(card, item) {
  const path = 'admin/consulting/requests/' + item.id + '/status';
  element(card, 'p', item.email);
  if (item.status === 'new') {
    updateButton(card, 'ثبت تماس انجام‌شده', () => api(path, {state: 'contacted'}));
  }
  if (['contacted', 'scheduled'].includes(item.status)) {
    const form = element(card, 'form');
    const label = element(form, 'label', 'زمان جلسه، بر اساس منطقه زمانی دستگاه');
    const input = element(label, 'input');
    input.type = 'datetime-local';
    input.required = true;
    const button = element(form, 'button', 'ثبت زمان جلسه');
    form.addEventListener('submit', event => {
      event.preventDefault();
      submit(button, () => api(path, {state: 'scheduled', scheduled_at: new Date(input.value).toISOString()}));
    });
  }
  updateButton(card, 'بستن درخواست', () => api(path, {state: 'closed'}));
}

async function load() {
  const base = (admin ? 'admin/' : '') + 'consulting/requests';
  const items = await api(base);
  workspace.replaceChildren();
  if (!items.length) element(workspace, 'p', 'درخواستی در فهرست نیست.');
  for (const item of items) {
    const card = element(workspace, 'article');
    element(card, 'h2', topics[item.topic]);
    element(card, 'p', item.customer_note);
    element(card, 'p', labels[item.status]);
    if (item.scheduled_at) element(card, 'p', new Date(item.scheduled_at).toLocaleString('fa-IR'));
    if (admin) controls(card, item);
    else if (!item.withdrawn_at) {
      updateButton(card, 'پس گرفتن اجازه تماس', () => api(base + '/' + item.id + '/withdraw', {}));
    }
  }
}

(async () => {
  await load();
  if (!requestForm) return;
  const scans = await api('scan');
  for (const scan of scans.filter(item => item.completed_at && !item.guest)) {
    const option = element(requestForm.elements.scan_id, 'option',
      new Date(scan.completed_at).toLocaleString('fa-IR'));
    option.value = scan.id;
  }
  requestForm.hidden = false;
  requestForm.addEventListener('submit', event => {
    event.preventDefault();
    submit(requestForm.querySelector('button'), async () => {
      const fields = new FormData(requestForm);
      await api('consulting/requests', {
        topic: fields.get('topic'), note: fields.get('note'),
        scan_id: fields.get('scan_id') || null, allow_contact: fields.has('allow_contact')
      });
      requestForm.reset();
    });
  });
})().catch(error => { status.textContent = error.message; });
