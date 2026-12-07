const workspace = document.querySelector('#workspace');
const status = document.querySelector('#status');
const admin = 'admin' in workspace.dataset;
const labels = {
  awaiting_receipt: 'در انتظار رسید', review: 'در حال بررسی', rejected: 'رد شده',
  approved: 'تأیید پرداخت، در انتظار فعال‌سازی', activated: 'فعال'
};

async function api(path, method = 'GET', body) {
  const options = {method};
  if (body instanceof File) {
    options.headers = {'Content-Type': body.type};
    options.body = body;
  } else if (body !== undefined) {
    options.headers = {'Content-Type': 'application/json'};
    options.body = JSON.stringify(body);
  }
  const response = await fetch('/api/v1/' + path, options);
  if (!response.ok) {
    const data = await response.json();
    throw new Error({
      401: 'ابتدا وارد حساب شوید.',
      403: 'این عملیات به دسترسی مدیریت نیاز دارد.',
      404: 'سفارش یا ارزیابی مجاز پیدا نشد.',
      409: 'وضعیت تغییر کرده یا کد قابل استفاده نیست. صفحه را تازه‌سازی کنید.',
      413: 'حجم تصویر بیش از حد مجاز است.',
      415: 'فقط تصویر PNG یا JPEG پذیرفته می‌شود.',
      422: 'اطلاعات یا تصویر معتبر نیست.',
      503: 'تعرفه هنوز تعریف نشده است.'
    }[response.status] || data.detail || 'درخواست انجام نشد.');
  }
  return response.json();
}

function element(parent, tag, text = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function form(parent, buttonTitle, handler) {
  const node = element(parent, 'form');
  const button = element(node, 'button', buttonTitle);
  node.addEventListener('submit', async event => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'در حال پردازش…';
    try {
      status.textContent = (await handler(new FormData(node))) || 'درخواست ثبت شد.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
  return node;
}

function input(node, name, label, type = 'text', initial = '') {
  const wrapper = document.createElement('label');
  wrapper.textContent = label;
  node.prepend(wrapper);
  const control = element(wrapper, 'input');
  control.name = name;
  control.type = type;
  control.required = true;
  if (type !== 'file') control.value = initial;
  return control;
}

async function customerPage() {
  const orders = await api('deep/orders');
  let tariff;
  try {
    tariff = await api('deep/tariff');
  } catch (error) {
    element(workspace, 'p', error.message);
  }
  if (tariff) {
    const eligible = (await api('scan')).filter(item => item.completed_at && !item.guest
      && !orders.some(order => order.scan_id === item.id));
    if (eligible.length) {
      const checkout = form(workspace, 'ثبت سفارش', async fields => {
        await api('deep/orders', 'POST', {scan_id: fields.get('scan'), rial: tariff.rial});
        await refresh();
      });
      const label = document.createElement('label');
      label.textContent = 'ارزیابی تکمیل‌شده';
      checkout.prepend(label);
      const select = element(label, 'select');
      select.name = 'scan';
      for (const item of eligible) {
        const option = element(select, 'option', new Date(item.completed_at).toLocaleString('fa-IR'));
        option.value = item.id;
      }
      element(label, 'p', 'تعرفه: ' + tariff.rial.toLocaleString('fa-IR') + ' ریال');
    }
  }
  if (!orders.length) element(workspace, 'p', 'هنوز سفارشی ثبت نشده است.');
  for (const order of orders) {
    const card = element(workspace, 'article');
    element(card, 'h2', labels[order.status]);
    element(card, 'p', order.rial.toLocaleString('fa-IR') + ' ریال');
    element(card, 'p', order.instructions);
    if (order.review_note) element(card, 'p', order.review_note);
    const path = 'deep/orders/' + order.id;
    if (['rejected', 'awaiting_receipt'].includes(order.status)) {
      const upload = form(card, 'ارسال رسید', async fields => {
        await api(path + '/receipt', 'PUT', fields.get('receipt'));
        await refresh();
      });
      input(upload, 'receipt', 'تصویر رسید', 'file').accept = 'image/png,image/jpeg';
    }
    if (order.status === 'activated') {
      element(card, 'a', 'شروع یا ادامه ارزیابی Deep').href = '/account/deep.html?order=' + order.id;
    }
    if (order.status === 'approved') {
      const activation = form(card, 'فعال‌سازی', async fields => {
        await api(path + '/activate', 'POST', {code: fields.get('code').trim()});
        await refresh();
      });
      input(activation, 'code', 'کد فعال‌سازی').autocomplete = 'off';
    }
  }
}

async function adminPage() {
  await api('admin/access');
  let tariff = {};
  try { tariff = await api('deep/tariff'); } catch { /* An empty catalog can be configured. */ }
  const editor = form(workspace, 'ثبت تعرفه', async fields => {
    await api('admin/deep/tariff', 'PUT', {
      rial: Number(fields.get('rial')), instructions: fields.get('instructions')
    });
    await refresh();
  });
  input(editor, 'instructions', 'دستور پرداخت', 'text', tariff.instructions);
  input(editor, 'rial', 'تعرفه به ریال', 'number', tariff.rial).min = '1';
  const queue = await api('admin/deep/orders');
  if (!queue.length) element(workspace, 'p', 'رسیدی در صف نیست.');
  for (const order of queue) {
    const card = element(workspace, 'article');
    element(card, 'h2', labels[order.status]);
    element(card, 'p', order.id + ' · ' + order.rial.toLocaleString('fa-IR') + ' ریال');
    const path = 'admin/deep/orders/' + order.id;
    element(card, 'a', 'دریافت تصویر رسید').href = '/api/v1/' + path + '/receipt';
    if (order.status === 'review') {
      const review = form(card, 'ثبت تصمیم', async fields => {
        await api(path + '/review', 'POST', {
          decision: fields.get('decision'), note: fields.get('note')
        });
        await refresh();
      });
      input(review, 'note', 'یادداشت بررسی').required = false;
      const label = document.createElement('label');
      label.textContent = 'تصمیم پس از تطبیق پرداخت';
      review.prepend(label);
      const select = element(label, 'select');
      select.name = 'decision';
      element(select, 'option', 'انتخاب کنید').value = '';
      select.required = true;
      element(select, 'option', 'تأیید پرداخت').value = 'approve';
      element(select, 'option', 'رد پرداخت').value = 'reject';
    }
    if (order.status === 'approved') {
      const output = element(card, 'p', '');
      form(card, 'صدور یا چرخش کد', async () => {
        const result = await api(path + '/activation', 'POST');
        output.textContent = result.code;
        return result.emailQueued ? 'ارسال ایمیل کد در صف قرار گرفت.' : 'کد صادر شد. آن را از مسیر امن به خریدار تحویل دهید.';
      });
    }
  }
}

async function refresh() {
  workspace.replaceChildren();
  await (admin ? adminPage() : customerPage());
}

refresh().catch(error => { status.textContent = error.message; });
