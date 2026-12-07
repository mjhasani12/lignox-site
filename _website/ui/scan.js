const view = document.querySelector('#scan');
const message = document.querySelector('#status');
const historyView = document.querySelector('#history');
let state;
let selected;
let signedIn;
let disposeCharts;

async function request(path, method = 'GET', body) {
  const options = {method};
  if (body !== undefined) {
    options.headers = {'Content-Type': 'application/json'};
    options.body = JSON.stringify(body);
  }
  const response = await fetch('/api/v1/' + path, options);
  if (!response.ok) throw new Error(response.status === 409
    ? 'ارزیابی تغییر کرده است. صفحه را تازه‌سازی کنید.'
    : 'درخواست انجام نشد. اتصال و داده‌های ورودی را بررسی کنید.');
  return response.json();
}

function element(parent, tag, content) {
  const item = document.createElement(tag);
  item.textContent = content;
  parent.append(item);
  return item;
}

function action(parent, label, handler) {
  const button = element(parent, 'button', label);
  button.type = 'button';
  button.addEventListener('click', () => perform(button, handler));
}

async function perform(button, handler) {
  button.disabled = true;
  message.textContent = 'در حال پردازش…';
  try {
    const confirmation = await handler();
    message.textContent = confirmation || '';
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function showIntake() {
  const {fields, required} = await request('scan/intake');
  view.replaceChildren();
  const form = element(view, 'form', '');
  for (const [key, spec] of Object.entries(fields)) {
    const label = element(form, 'label', spec.label + ' ');
    const select = element(label, 'select', '');
    select.name = key;
    select.multiple = !!spec.multi;
    select.required = required.includes(key);
    if (!spec.multi) element(select, 'option', 'انتخاب کنید').value = '';
    for (const [value, text] of spec.options) element(select, 'option', text).value = value;
  }
  const submit = element(form, 'button', 'شروع Scan');
  form.addEventListener('submit', event => {
    event.preventDefault();
    perform(submit, async () => {
      const fields = new FormData(form);
      const intake = {};
      for (const [key, spec] of Object.entries(fieldsByName(form))) {
        const value = spec.multiple ? fields.getAll(key) : fields.get(key);
        if (value.length) intake[key] = value;
      }
      state = await request('scan', 'POST', {intake});
      selected = null;
      await refreshHistory();
      render();
    });
  });
}

function fieldsByName(form) {
  return Object.fromEntries([...form.querySelectorAll('select')].map(select => [select.name, select]));
}

function render() {
  disposeCharts?.();
  view.replaceChildren();
  const path = 'scan/' + state.id;
  if (signedIn && state.guest) {
    action(view, 'انتقال به حساب من', async () => {
      await request(path + '/claim', 'POST');
      state = await request(path);
      render();
    });
  }
  if (state.result) {
    const resultView = element(view, 'section', '');
    element(resultView, 'h2', 'گزارش مدیریتی Scan');
    request(path + '/management-report').then(report => {
      element(resultView, 'p', report.executiveSummary.decision.title);
      element(resultView, 'p', report.executiveSummary.decision.next);
      element(resultView, 'h3', 'ضرورت و آمادگی ERP');
      element(resultView, 'p', report.erpAssessment.title);
      element(resultView, 'h3', 'تناسب عملکردی');
      element(resultView, 'p', report.lignoxCompatibility.displayTitle);
      element(resultView, 'p', report.lignoxCompatibility.interpretation);
      const scores = element(resultView, 'div', '');
      scores.className = 'metric-grid';
      for (const metric of report.indices) {
        const card = element(scores, 'article', '');
        element(card, 'h4', metric.name);
        element(card, 'strong', metric.value ?? 'داده ناکافی');
        if (metric.definition) element(card, 'p', metric.definition);
      }
      element(resultView, 'h3', 'یافته‌های اولویت‌دار');
      for (const finding of report.priorityFindings.slice(0, 5)) {
        element(resultView, 'h4', finding.title);
        element(resultView, 'p', finding.description);
        element(resultView, 'p', finding.hypothesisNote);
      }
      const evidence = report.evidenceCoverage;
      element(resultView, 'p', 'پوشش پاسخ‌های معتبر: ' + evidence.completeness + '٪');
      for (const limit of report.limitations) element(resultView, 'p', limit);
      const chartContainer = element(resultView, 'section', '');
      if (chartContainer.isConnected && window.echarts) {
        disposeCharts = window.renderReportCharts(chartContainer, report.charts);
      }
      element(resultView, 'h3', 'نقشه راه اولیه');
      const road = element(resultView, 'table', '');
      const header = element(element(road, 'thead', ''), 'tr', '');
      for (const label of ['اقدام', 'اولویت', 'مسئول', 'KPI و معیار موفقیت']) {
        const cell = element(header, 'th', label);
        cell.scope = 'col';
      }
      const body = element(road, 'tbody', '');
      for (const item of report.roadmap.slice(0, 7)) {
        const row = element(body, 'tr', '');
        element(row, 'td', item.id + ' · ' + item.title);
        element(row, 'td', item.priority);
        element(row, 'td', item.owner);
        element(row, 'td', (item.kpi || '') + ' · ' + item.successCriterion);
      }
    }).catch(error => { message.textContent = error.message; });
    element(view, 'a', 'دانلود گزارش PDF').href = '/api/v1/' + path + '/report.pdf';
    if (signedIn && !state.guest) {
      const ownedPath = path;
      const controls = element(view, 'section', '');
      element(controls, 'h3', 'تنظیمات این ارزیابی');
      const briefingBox = element(controls, 'section', '');
      async function briefing(permit) {
        const brief = await request(ownedPath + '/briefing', 'POST', {permit_provider: permit});
        briefingBox.replaceChildren();
        element(briefingBox, 'h4', 'آمادگی برای جلسه بررسی');
        element(briefingBox, 'p', brief.summary);
        element(briefingBox, 'p', brief.next);
        for (const item of brief.observations) {
          element(briefingBox, 'p', item.title + ' · ' + item.questions_to_validate.join('، '));
        }
        if (permit) {
          element(briefingBox, 'p', brief.providerStatus === 'review_required'
            ? 'متن پیشنهادی سرویس، نیازمند بررسی کارشناس است.'
            : 'پیشنهاد تکمیلی از سرویس دریافت نشد.');
          for (const item of brief.providerNotes) {
            element(briefingBox, 'p', item.title + ' · ' + item.text);
          }
        }
      }
      action(controls, 'ساخت خلاصه از شواهد', () => briefing(false));
      const permission = element(controls, 'label', 'اجازه ارسال شناسه و شدت یافته‌ها به سرویس پیشنهادی پیکربندی‌شده');
      const providerPermission = element(permission, 'input', '');
      providerPermission.type = 'checkbox';
      action(controls, 'درخواست پیشنهاد تکمیلی', async () => {
        if (!providerPermission.checked) throw new Error('ابتدا اجازه ارسال داده را مشخص کنید.');
        await briefing(true);
      });
      request('organizations').then(items => {
        if (!items.length || !controls.isConnected) return;
        const select = element(controls, 'select', '');
        select.setAttribute('aria-label', 'سازمان مرتبط');
        for (const org of items) element(select, 'option', org.name).value = org.id;
        action(controls, 'اتصال به سابقه سازمانی خودم', async () => {
          await request(ownedPath + '/organization', 'PUT', {organization_id: select.value});
          return 'اتصال ثبت شد. گزارش فردی برای اعضای دیگر نمایش داده نمی‌شود.';
        });
      }).catch(() => { message.textContent = 'دریافت سازمان‌ها ممکن نشد.'; });
      request(ownedPath + '/market-consent').then(consent => {
        if (!controls.isConnected) return;
        const wrapper = element(controls, 'label', 'اجازه استفاده از این ارزیابی در آمار گروهی بازار');
        const toggle = element(wrapper, 'input', '');
        toggle.type = 'checkbox';
        toggle.checked = consent.allowed;
        toggle.addEventListener('change', async () => {
          toggle.disabled = true;
          try {
            await request(ownedPath + '/market-consent', 'PUT', {allow: toggle.checked});
            message.textContent = 'ترجیح آماری ثبت شد.';
          } catch (error) {
            toggle.checked = !toggle.checked;
            message.textContent = error.message;
          } finally {
            toggle.disabled = false;
          }
        });
      }).catch(() => { message.textContent = 'دریافت وضعیت رضایت آماری ممکن نشد.'; });
      action(view, 'ارسال گزارش به ایمیل حساب', async () => {
        await request(path + '/report/email', 'POST');
        return 'درخواست ارسال گزارش ثبت شد.';
      });
    }
    return;
  }
  const questions = state.questions;
  const answered = questions.filter(q => q.answered).length;
  element(view, 'p', answered + ' پاسخ از ' + questions.length);
  const position = questions.findIndex(q => q.id === selected);
  const question = questions[position] || questions.find(q => !q.answered);
  if (question) {
    element(view, 'h2', question.question);
    if (question.help) element(view, 'p', question.help);
    const likert = question.answerType === 'likert5';
    const labels = likert ? question.scale.labels : question.scale.options.map(o => o.label);
    const values = labels.map((label, index) => [label, index + (likert ? 1 : 0)]);
    values.push(['نمی‌دانم', 'unknown'], ['نامرتبط', 'not_applicable']);
    for (const [label, value] of values) {
      action(view, label, async () => {
        state = await request(path + '/answer', 'PUT', {
          revision: state.revision, question: question.id, value
        });
        selected = null;
        render();
      });
    }
  }
  const review = element(view, 'details', '');
  element(review, 'summary', 'بازبینی پاسخ‌ها');
  for (const q of questions.filter(q => q.answered)) {
    action(review, q.question, async () => { selected = q.id; render(); });
  }
  if (answered === questions.length) {
    action(view, 'مشاهده نتیجه رایگان', async () => {
      state = await request(path + '/complete', 'POST', {revision: state.revision});
      await refreshHistory();
      render();
    });
  }
}

async function refreshHistory() {
  const assessments = await request('scan');
  historyView.replaceChildren();
  action(historyView, 'Scan جدید', showIntake);
  for (const item of assessments) {
    const date = new Date(item.created_at).toLocaleString('fa-IR');
    action(historyView, (item.completed_at ? 'نتیجه · ' : 'ادامه · ') + date, async () => {
      state = await request('scan/' + item.id);
      selected = null;
      render();
    });
  }
}

(async () => {
  signedIn = (await fetch('/api/v1/auth/me')).ok;
  await refreshHistory();
  await showIntake();
})().catch(error => { message.textContent = error.message; });
