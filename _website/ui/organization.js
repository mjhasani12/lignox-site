const form = document.querySelector('#profile');
const fields = document.querySelector('#fields');
const status = document.querySelector('#status');
const org = new URLSearchParams(location.search).get('id');
const path = '/api/v1/organizations/' + encodeURIComponent(org || '') + '/profile';
const labels = {
  activity: 'نوع فعالیت', employees: 'تعداد کارمندان', branches: 'تعداد شعبه‌ها',
  location: 'محل فعالیت', business_model: 'مدل کسب‌وکار', production_model: 'مدل تولید یا خدمت',
  software: 'نرم‌افزارهای فعلی', structure: 'ساختار سازمان', active_units: 'واحدهای فعال',
  representative: 'نماینده سازمان', contact: 'راه ارتباط سازمان'
};
const numbers = {employees: 10000000, branches: 100000};
let state;

async function request(method, body) {
  const options = method === 'GET' ? {} : {
    method, headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
  };
  const response = await fetch(path, options);
  if (!response.ok) throw new Error({
    401: 'ابتدا وارد حساب شوید.', 404: 'سازمان در دسترس نیست.',
    409: 'مشخصات تغییر کرده است. صفحه را تازه‌سازی کنید.',
    422: 'مقادیر فرم معتبر نیستند.'
  }[response.status] || 'خطای ارتباط با سرویس.');
  return response.json();
}

async function start() {
  if (!org) throw new Error('سازمان را از حساب خود انتخاب کنید.');
  state = await request('GET');
  for (const [key, title] of Object.entries(labels)) {
    const label = document.createElement('label');
    label.textContent = title;
    const long = ['software', 'structure', 'active_units'].includes(key);
    const input = document.createElement(long ? 'textarea' : 'input');
    input.name = key;
    if (numbers[key]) {
      input.type = 'number';
      input.min = 0;
      input.max = numbers[key];
    } else {
      input.maxLength = long ? 1000 : 160;
    }
    input.value = state.profile[key] ?? '';
    input.readOnly = state.role !== 'owner';
    label.append(input);
    fields.append(label);
  }
  form.querySelector('button').hidden = state.role !== 'owner';
  form.hidden = false;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (state.role !== 'owner') return;
  const button = form.querySelector('button');
  const profile = Object.fromEntries(new FormData(form));
  for (const key of Object.keys(numbers)) profile[key] = profile[key] === '' ? null : Number(profile[key]);
  button.disabled = true;
  try {
    const updated = await request('PUT', {revision: state.revision, profile});
    state = {...state, ...updated};
    status.textContent = 'مشخصات سازمان ثبت شد.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
start().catch(error => { status.textContent = error.message; });
