const status = document.querySelector('#status');
const guest = document.querySelector('#guest');
const customer = document.querySelector('#customer');
const finish = document.querySelector('#finish');
const list = document.querySelector('#organizations');
const recent = document.querySelector('#recent-assessments');
const params = new URLSearchParams(location.hash.slice(1));
const purpose = params.has('verify') ? 'verify' : 'reset';
const token = params.get(purpose);
if (location.hash) history.replaceState(null, '', location.pathname);

const actions = {
  register: ['auth/register', 'اگر درخواست پذیرفته شود، لینک به ایمیل می‌رسد.'],
  login: ['auth/login', 'وارد شدید.'],
  passwordChange: ['auth/password/change', 'رمز تغییر کرد. دوباره وارد شوید.'],
  logout: ['auth/logout', 'خارج شدید.'],
  logoutAll: ['auth/logout?all_devices=true', 'همه نشست‌ها بسته شدند.'],
  resetRequest: ['auth/password/request', 'در صورت وجود حساب، لینک به ایمیل می‌رسد.'],
  finish: [purpose === 'verify' ? 'auth/verify' : 'auth/password/reset', 'رمز ذخیره شد. اکنون وارد شوید.'],
  organization: ['organizations', 'سازمان ثبت شد.']
};

async function api(path, body) {
  const options = body === undefined ? {} : {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body)
  };
  const response = await fetch('/api/v1/' + path, options);
  if (!response.ok) {
    throw new Error({
      400: 'لینک نامعتبر یا منقضی است.',
      401: 'اطلاعات ورود نامعتبر است یا نشست پایان یافته است.',
      422: 'اطلاعات فرم را بررسی کنید.',
      429: 'تعداد درخواست‌ها زیاد است. بعداً دوباره تلاش کنید.',
      503: 'سرویس موقتاً در دسترس نیست.'
    }[response.status] || 'درخواست انجام نشد.');
  }
  return response.status === 204 ? null : response.json();
}

async function showRecent() {
  const item = document.createElement('li');
  item.textContent = 'در حال دریافت سابقه…';
  recent.replaceChildren(item);
  try {
    const assessments = (await api('scan')).filter(entry => !entry.guest).slice(0, 5);
    if (!assessments.length) {
      item.textContent = 'هنوز ارزیابی‌ای در حساب شما ثبت نشده است.';
      return;
    }
    recent.replaceChildren(...assessments.map(entry => {
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.href = '/account/scan.html?assessment=' + encodeURIComponent(entry.id);
      const date = new Date(entry.completed_at || entry.created_at).toLocaleDateString('fa-IR');
      link.textContent = (entry.completed_at ? 'مشاهده نتیجه' : 'ادامه ارزیابی') + ' · ' + date;
      row.append(link);
      return row;
    }));
  } catch {
    item.textContent = 'سابقهٔ ارزیابی در دسترس نیست.';
  }
}

async function refresh() {
  const response = await fetch('/api/v1/auth/me');
  if (response.status !== 401 && !response.ok) throw new Error('وضعیت حساب در دسترس نیست.');
  customer.hidden = !response.ok || !finish.hidden;
  guest.hidden = !customer.hidden || !finish.hidden;
  if (customer.hidden) return;
  document.querySelector('#admin-link').hidden = (await response.json()).role !== 'super_admin';
  void showRecent();
  const organizations = await api('organizations');
  list.replaceChildren(...organizations.map(org => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.textContent = org.industry ? org.name + ' · ' + org.industry : org.name;
    link.href = '/account/organization.html?id=' + org.id;
    item.append(link);
    return item;
  }));
  if (!organizations.length) {
    const item = document.createElement('li');
    item.textContent = 'هنوز سازمانی ثبت نشده است.';
    list.append(item);
  }
}

finish.hidden = !token;
for (const form of document.querySelectorAll('form[data-action]')) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const [path, success] = actions[form.dataset.action];
    const fields = Object.fromEntries(new FormData(form));
    if (fields.otp === '') delete fields.otp;
    if (form === finish) fields.token = token;
    const button = form.querySelector('button');
    button.disabled = true;
    status.textContent = 'در حال پردازش…';
    try {
      await api(path, fields);
      form.reset();
      if (form === finish) finish.hidden = true;
      status.textContent = success;
      await refresh();
    } catch (error) {
      status.textContent = error instanceof TypeError ? 'اتصال شبکه برقرار نیست.' : error.message;
    } finally {
      button.disabled = false;
    }
  });
}
refresh().catch(() => { status.textContent = 'ارتباط با سرویس برقرار نشد.'; });
