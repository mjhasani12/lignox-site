const order = new URLSearchParams(location.search).get('order');
const workspace = document.querySelector('#workspace');
const status = document.querySelector('#status');
const path = '/api/v1/deep/orders/' + encodeURIComponent(order || '') + '/assessment';
let state;
let selected;

async function request(suffix = '', method = 'GET', body) {
  const options = {method};
  if (body !== undefined) {
    options.headers = {'Content-Type': 'application/json'};
    options.body = JSON.stringify(body);
  }
  const response = await fetch(path + suffix, options);
  if (!response.ok) {
    const error = new Error({
      401: 'ابتدا وارد حساب شوید.',
      404: 'دسترسی فعال یا ارزیابی مجاز پیدا نشد.',
      409: 'ارزیابی تغییر کرده است. صفحه را تازه‌سازی کنید.',
      422: 'پاسخ یا وضعیت ارزیابی معتبر نیست.'
    }[response.status] || 'درخواست انجام نشد.');
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function element(parent, tag, content = '') {
  const node = document.createElement(tag);
  node.textContent = content;
  parent.append(node);
  return node;
}

function action(parent, title, handler) {
  const button = element(parent, 'button', title);
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = 'در حال پردازش…';
    try {
      await handler();
      status.textContent = '';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}

function resultView(result) {
  element(workspace, 'h2', 'گزارش تخصصی');
  const facts = element(workspace, 'ul');
  for (const label of result.limitations) element(facts, 'li', label);
  element(workspace, 'p', 'شواهد معتبر منتقل‌شده از Scan: ' + result.scanBaseline.carriedEvidence.length);
  const domainScores = element(workspace, 'ul');
  for (const domain of result.domainScores.filter(item => item.status !== 'na')) {
    element(domainScores, 'li', domain.name + ' · ' + (domain.value ?? 'داده ناکافی'));
  }
  for (const finding of result.findings.slice(0, 10)) {
    const card = element(workspace, 'article');
    element(card, 'h3', finding.title);
    element(card, 'p', finding.observed.question + ' · ' + finding.observed.response);
    element(card, 'p', 'فرضیه‌ها: ' + finding.hypotheses.join('، '));
  }
  element(workspace, 'h3', 'اقدامات پیشنهادی');
  const plan = element(workspace, 'ul');
  for (const item of result.roadmap) {
    element(plan, 'li', [item.horizon, item.title, item.suggestedOwner, item.kpi,
      item.successCriterion].filter(Boolean).join(' · '));
  }
  element(workspace, 'a', 'دانلود PDF تخصصی').href = path + '/report.pdf';
}

function render() {
  workspace.replaceChildren();
  if (state.result) {
    resultView(state.result);
    return;
  }
  const answered = state.questions.filter(q => q.answered);
  element(workspace, 'p', answered.length + ' پاسخ از ' + state.questions.length);
  const question = state.questions.find(q => q.id === selected)
    || state.questions.find(q => !q.answered);
  if (question) {
    element(workspace, 'h2', question.text);
    if (question.help) element(workspace, 'p', question.help);
    const options = question.labels.map((label, index) => [label, index + 1]);
    options.push(['نمی‌دانم', 'unknown'], ['نامرتبط', 'not_applicable']);
    for (const [label, value] of options) {
      action(workspace, label, async () => {
        state = await request('/answer', 'PUT', {
          revision: state.revision, question: question.id, value
        });
        selected = null;
        render();
      });
    }
  }
  const review = element(workspace, 'details');
  element(review, 'summary', 'بازبینی پاسخ‌ها');
  for (const q of answered) action(review, q.text, () => { selected = q.id; render(); });
  if (answered.length === state.questions.length && answered.length) {
    action(workspace, 'تکمیل و مشاهده گزارش', async () => {
      state = await request('/complete', 'POST', {revision: state.revision});
      render();
    });
  }
}

async function start() {
  if (!order) throw new Error('سفارش مورد نظر را از فهرست سفارش‌ها انتخاب کنید.');
  try {
    state = await request();
  } catch (error) {
    if (error.status !== 404) throw error;
    action(workspace, 'شروع ارزیابی', async () => {
      state = await request('', 'POST');
      render();
    });
    return;
  }
  render();
}

start().catch(error => { status.textContent = error.message; });
