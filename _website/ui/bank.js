const form = document.querySelector('#bank');
const status = document.querySelector('#status');
const select = form.elements.question;
let draft;

async function request(path, body) {
  const options = body === undefined ? {} : {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
  };
  const response = await fetch('/api/v1/admin/deep-bank' + path, options);
  if (!response.ok) throw new Error({
    401: 'ابتدا وارد حساب شوید.', 403: 'مجوز مدیریت لازم است.',
    409: 'نسخه جدیدتری ثبت شده است. صفحه را تازه‌سازی کنید.',
    422: 'متن، دلیل یا وزن را بررسی کنید.'
  }[response.status] || 'درخواست انجام نشد.');
  return response.json();
}

function showQuestion() {
  const q = draft.questions.find(item => item.id === select.value);
  if (!q) return;
  form.elements.text.value = q.text;
  form.elements.help.value = q.help || '';
  form.elements.weight.value = q.weight;
}

async function load(id) {
  draft = await request('');
  select.replaceChildren(...draft.questions.map(q => {
    const option = document.createElement('option');
    option.value = q.id;
    option.textContent = q.id + ' · ' + q.subcategory;
    return option;
  }));
  if (id) select.value = id;
  showQuestion();
  form.hidden = false;
}

select.addEventListener('change', showQuestion);
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  const fields = new FormData(form);
  const id = select.value;
  button.disabled = true;
  try {
    const result = await request('/revisions', {
      expected_revision: draft.revision,
      changes: {[id]: {text: fields.get('text'), help: fields.get('help') || null,
        weight: Number(fields.get('weight'))}},
      rationale: fields.get('rationale')
    });
    status.textContent = 'نسخه ' + result.id + ' منتشر شد.';
    form.elements.rationale.value = '';
    await load(id);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
load().catch(error => { status.textContent = error.message; });
