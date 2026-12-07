const workspace = document.querySelector('#workspace');
const status = document.querySelector('#status');
const form = document.querySelector('#request');
const withdraw = document.querySelector('#withdraw');

async function api(path, body) {
  const options = body === undefined ? {} : {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
  };
  const response = await fetch('/api/v1/' + path, options);
  if (!response.ok) {
    const {detail} = await response.json();
    throw new Error({
      retention_review_required: 'سوابق پرداخت به بررسی نگهداری نیاز دارند.',
      organization_ownership_transfer_required: 'ابتدا مالکیت سازمان مشترک منتقل شود.',
      invalid_credentials: 'رمز فعلی معتبر نیست.',
      authentication_required: 'ابتدا وارد حساب شوید.',
      admin_required: 'مجوز مدیریت لازم است.'
    }[detail] || 'درخواست انجام نشد.');
  }
  return response.json();
}

function element(parent, tag, content = '') {
  const item = document.createElement(tag);
  item.textContent = content;
  parent.append(item);
  return item;
}

async function change(button, handler) {
  button.disabled = true;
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

async function load() {
  if (form) {
    const state = await api('auth/erasure');
    form.hidden = state.pending;
    withdraw.hidden = !state.pending;
    workspace.textContent = state.pending ? 'درخواست حذف در انتظار بررسی است.' : '';
    return;
  }
  const queue = await api('admin/erasure');
  workspace.replaceChildren();
  if (!queue.length) element(workspace, 'p', 'درخواستی در صف نیست.');
  for (const request of queue) {
    const review = element(workspace, 'form');
    element(review, 'h2', request.email);
    const label = element(review, 'label', 'برای تأیید حذف دائمی، ERASE را وارد کنید');
    const confirm = element(label, 'input');
    confirm.required = true;
    confirm.pattern = 'ERASE';
    const button = element(review, 'button', 'تأیید حذف');
    review.addEventListener('submit', event => {
      event.preventDefault();
      change(button, () => api('admin/erasure/' + request.id + '/approve', {confirm: confirm.value}));
    });
  }
}

if (form) {
  form.addEventListener('submit', event => {
    event.preventDefault();
    change(form.querySelector('button'), async () => {
      await api('auth/erasure', Object.fromEntries(new FormData(form)));
      form.reset();
    });
  });
  withdraw.addEventListener('click', () => change(withdraw, () => api('auth/erasure/withdraw', {})));
}
load().catch(error => { status.textContent = error.message; });
