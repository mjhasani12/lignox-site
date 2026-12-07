const workspace = document.querySelector('#workspace');
const status = document.querySelector('#status');
const admin = 'admin' in workspace.dataset;
const measures = {
  active_accounts: 'حساب‌های فعال', organizations: 'سازمان‌ها',
  completed_scans: 'Scan تکمیل‌شده', completed_deep: 'Deep تکمیل‌شده',
  pending_receipts: 'رسیدهای در انتظار', active_consulting: 'درخواست‌های مشاوره باز',
  mail_failures: 'ایمیل‌های ناموفق'
};

async function api(path, body, method = 'PUT') {
  const options = body === undefined ? {} : {
    method, headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
  };
  const response = await fetch('/api/v1/' + path, options);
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

async function change(button, handler) {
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

function editContent(item = {}) {
  const form = element(workspace, 'form');
  element(form, 'h3', item.slug ? 'ویرایش ' + item.slug : 'ایجاد محتوا');
  for (const [field, label, max] of [
    ['slug', 'شناسه انگلیسی مسیر', 63], ['title', 'عنوان', 160], ['body', 'متن', 16000]
  ]) {
    const control = element(element(form, 'label', label), field === 'body' ? 'textarea' : 'input');
    control.name = field;
    control.required = true;
    control.maxLength = max;
    control.value = item[field] || '';
    if (field === 'slug') {
      control.pattern = '[a-z0-9][a-z0-9\\-]{0,62}';
      control.readOnly = !!item.slug;
    }
  }
  for (const [field, label, options] of [
    ['kind', 'نوع', {article: 'مقاله', notice: 'اطلاعیه', service: 'خدمت', faq: 'پرسش متداول', roadmap: 'نقشه راه'}],
    ['state', 'وضعیت', {draft: 'پیش‌نویس', published: 'منتشرشده'}]
  ]) {
    const select = element(element(form, 'label', label), 'select');
    select.name = field;
    for (const [value, text] of Object.entries(options)) {
      const option = element(select, 'option', text);
      option.value = value;
      option.selected = value === item[field];
    }
  }
  const button = element(form, 'button', 'ثبت محتوا');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(form));
    const slug = fields.slug;
    delete fields.slug;
    change(button, () => api('admin/content/' + encodeURIComponent(slug), {...fields, revision: item.revision || 0}));
  });
}

let accountOffset = 0;
async function loadAdmin() {
  const [overview, accounts, organizations, content, market] = await Promise.all([
    api('admin/overview'), api('admin/accounts?offset=' + accountOffset),
    api('admin/organizations'), api('admin/content'), api('admin/market-releases')
  ]);
  const cards = element(workspace, 'div');
  cards.className = 'metric-grid';
  for (const [key, title] of Object.entries(measures)) {
    const card = element(cards, 'article');
    element(card, 'h2', title);
    element(card, 'strong', overview[key]);
  }
  const users = element(workspace, 'section');
  element(users, 'h2', 'حساب‌ها');
  for (const account of accounts) {
    const entry = element(users, 'p', account.email + ' · ' + (account.suspended_at ? 'تعلیق' : 'فعال') + ' ');
    if (account.role === 'customer') {
      const button = element(entry, 'button', account.suspended_at ? 'بازگرداندن حساب' : 'تعلیق حساب');
      button.addEventListener('click', () => change(button, () => api(
        'admin/accounts/' + account.id + '/state', {suspended: !account.suspended_at}
      )));
    }
  }
  for (const [label, delta, enabled] of [['قبلی', -25, accountOffset > 0], ['بعدی', 25, accounts.length === 25]]) {
    if (!enabled) continue;
    const button = element(users, 'button', label);
    button.addEventListener('click', () => change(button, () => { accountOffset += delta; }));
  }
  const orgs = element(workspace, 'ul');
  element(workspace, 'h2', 'محتوا');
  for (const org of organizations) element(orgs, 'li', [org.name, org.industry].filter(Boolean).join(' · '));
  element(workspace, 'h2', 'آمار گروهی رضایت‌محور');
  for (const release of market) {
    element(workspace, 'h3', release.quarter);
    const list = element(workspace, 'ul');
    for (const group of release.groups) {
      element(list, 'li', [group.industry, 'نمونه ' + group.respondents,
        'میانه ضرورت ' + (group.medianNecessity ?? 'نامشخص'),
        'میانه آمادگی ' + (group.medianReadiness ?? 'نامشخص')].join(' · '));
    }
  }
  const publish = element(workspace, 'form');
  const label = element(publish, 'label', 'روز آغاز سه‌ماههٔ میلادی پایان‌یافته');
  const quarter = element(label, 'input');
  quarter.type = 'date';
  quarter.required = true;
  const releaseButton = element(publish, 'button', 'ثبت انتشار آماری داخلی');
  publish.addEventListener('submit', event => {
    event.preventDefault();
    change(releaseButton, () => api('admin/market-releases', {quarter: quarter.value}, 'POST'));
  });
  editContent();
  for (const item of content) editContent(item);
}

async function load() {
  workspace.replaceChildren();
  if (admin) {
    await loadAdmin();
    return;
  }
  const slug = new URLSearchParams(location.search).get('slug');
  if (slug) {
    const item = await api('content/' + encodeURIComponent(slug));
    element(workspace, 'h2', item.title);
    const body = element(workspace, 'p', item.body);
    body.className = 'plain-content';
    return;
  }
  const content = await api('content');
  if (!content.length) element(workspace, 'p', 'هنوز محتوایی منتشر نشده است.');
  const list = element(workspace, 'ul');
  for (const item of content) {
    element(element(list, 'li'), 'a', item.title).href = '?slug=' + encodeURIComponent(item.slug);
  }
}

load().catch(error => { status.textContent = error.message; });
