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
  return button;
}

function resultView(result) {
  element(workspace, 'h2', 'گزارش تخصصی');
  const review = result.decisionReview;
  const baseline = result.scanBaseline;
  if (result.modelVersion) element(workspace, 'p', 'نسخه مدل Deep ' + result.modelVersion);
  if (result.organization) element(workspace, 'p', Object.values(result.organization).join(' · '));
  if (baseline.modelVersion) element(workspace, 'p', 'نسخه خط مبنای Scan ' + baseline.modelVersion);
  if (baseline.confidence) element(workspace, 'p', 'پوشش پاسخ Scan ' + baseline.confidence.completeness
    + '٪ | اطمینان مدل Scan ' + baseline.confidence.value + ' از ۱۰۰');
  window.showScoreReliability(workspace, Object.values(baseline.indices || {}), element);
  if (review) {
    element(workspace, 'h3', 'بازبینی تصمیم ERP');
    element(workspace, 'p', review.recommendation);
    for (const [label, entry] of [['ضرورت', review.necessity], ['آمادگی', review.readiness]]) {
      element(workspace, 'h4', label + ' ERP · خط مبنا ' + (entry.baseline ?? 'داده ناکافی'));
      element(workspace, 'p', entry.interpretation);
      for (const item of entry.evidence) element(workspace, 'p', item.id + ' · ' + item.question + ' · ' + item.response);
      for (const item of entry.unresolved) element(workspace, 'p', 'شواهد تکمیلی لازم · ' + item.id + ' · ' + item.question);
    }
    element(workspace, 'h3', 'تناسب عملکردی');
    element(workspace, 'p', review.compatibility.interpretation);
    if (result.modelVersion === "0.2.1") window.showCapabilityEvidence(workspace, review.compatibility.areas, element);
    else for (const item of review.compatibility.areas) {
      element(workspace, 'p', [item.name, 'پوشش رجیستری ' + item.coverage + '٪',
        ...item.evidence, ...item.limitations].join(' · '));
    }
    if (review.alternatives.length) element(workspace, 'p', 'گزینه‌های بررسی: ' + review.alternatives.join('، '));
  }
  if (result.maturityGap) element(workspace, 'p', 'شکاف تا هدف اعلام‌شده: ' + result.maturityGap.remaining);
  if (result.evidenceSummary) {
    const {counts, weightedCoverage} = result.evidenceSummary;
    element(workspace, 'p', 'پوشش وزنی Deep ' + (weightedCoverage ?? '—') + '٪ | معتبر ' + counts.valid
      + ' | نامعلوم ' + counts.dk + ' | نامرتبط ' + counts.na + ' | سطح اتکا: خوداظهاری تک‌نفره');
  }
  const facts = element(workspace, 'ul');
  for (const label of result.limitations) element(facts, 'li', label);
  element(workspace, 'p', 'شواهد معتبر منتقل‌شده از Scan: ' + result.scanBaseline.carriedEvidence.length);
  element(workspace, 'h3', 'امتیاز حوزه‌ها');
  const domainScores = element(workspace, 'div');
  domainScores.className = 'metric-grid';
  for (const domain of result.domainScores.filter(item => item.status !== 'na')) {
    const metric = element(domainScores, 'article');
    element(metric, 'h4', domain.name);
    element(metric, 'strong', domain.value ?? 'داده ناکافی');
    if (Number.isFinite(domain.value) && domain.value >= 0 && domain.value <= 100) {
      const meter = element(metric, 'meter');
      meter.min = 0;
      meter.max = 100;
      meter.value = domain.value;
      meter.setAttribute('aria-label', domain.name);
    }
  }
  element(workspace, 'h3', 'یافته‌ها');
  const findings = element(workspace, 'div');
  findings.className = 'finding-grid';
  if (!result.findings.length) element(findings, 'p', 'یافته‌ای در گزارش ثبت نشده است.');
  for (const finding of result.findings) {
    const card = element(findings, 'article');
    element(card, 'h3', finding.title);
    if (finding.priority) element(card, 'p', [finding.priority, 'شکاف ' + finding.severity, finding.risk, finding.urgency].join(' · '));
    if (finding.supportingEvidence) {
      for (const item of finding.supportingEvidence) {
        element(card, 'p', [item.id, item.question, item.response, item.observation].join(' · '));
      }
    } else element(card, 'p', finding.observed.question + ' · ' + finding.observed.response);
    if (finding.potentialEffects.length) element(card, 'p', 'پیامد احتمالی: ' + finding.potentialEffects.join('، '));
    if (finding.recommendation) element(card, 'p', finding.recommendation);
    element(card, 'p', 'فرضیه‌ها: ' + finding.hypotheses.join('، '));
  }
  if (result.links?.length) {
    element(workspace, 'h3', 'وابستگی‌های احتمالی');
    for (const link of result.links) element(workspace, 'p', link.text);
  }
  element(workspace, 'h3', 'اقدامات پیشنهادی');
  if (result.capacity) element(workspace, 'p', result.capacity.note);
  const plan = element(workspace, 'ul');
  for (const item of result.roadmap) {
    element(plan, 'li', [item.horizon, item.title, item.suggestedOwner, item.kpi,
      item.priority, item.stageLabel, item.gate, item.deliverable, item.dependsOn, item.formula, item.direction, item.measurement, item.successCriterion].filter(Boolean).join(' · '));
  }
  const pdf = element(workspace, 'a', 'دانلود PDF تخصصی');
  pdf.href = path + '/report.pdf';
  pdf.className = 'app-button';
}

function render() {
  workspace.classList.toggle('survey-panel', !state.result);
  workspace.replaceChildren();
  if (state.result) {
    resultView(state.result);
    return;
  }
  const answered = state.questions.filter(q => q.answered);
  const progress = element(workspace, 'div', '');
  progress.className = 'survey-progress';
  element(progress, 'p', answered.length.toLocaleString('fa-IR') + ' پاسخ از ' + state.questions.length.toLocaleString('fa-IR'));
  if (state.questions.length) {
    const bar = element(progress, 'progress', '');
    bar.max = state.questions.length;
    bar.value = answered.length;
    bar.setAttribute('aria-label', 'پیشرفت ارزیابی Deep');
  }
  const question = state.questions.find(q => q.id === selected)
    || state.questions.find(q => !q.answered);
  if (question) {
    const heading = element(workspace, 'h2', question.text);
    heading.tabIndex = -1;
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
        workspace.querySelector('h2')?.focus();
      }).className = 'answer-button';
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
