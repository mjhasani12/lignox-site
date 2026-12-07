const workspace = document.querySelector('#workspace');
const status = document.querySelector('#status');
const invitation = document.querySelector('#accept');
const aggregateLabels = {
  collecting: 'گردآوری پاسخ‌ها ادامه دارد.',
  withheld_after_revocation: 'پس از لغو رضایت، انتشار نتیجه جمعی متوقف شد.',
  insufficient_comparable_evidence: 'حداقل شواهد هم‌سنج برای نتیجه جمعی فراهم نیست.',
  available: 'نتیجه جمعی'
};

async function api(path, method = 'GET', body) {
  const options = {method};
  if (body !== undefined) {
    options.headers = {'Content-Type': 'application/json'};
    options.body = JSON.stringify(body);
  }
  const response = await fetch('/api/v1/' + path, options);
  if (!response.ok) throw new Error({
    401: 'ابتدا وارد حساب شوید.', 404: 'مورد پیدا نشد یا اجازه دسترسی ندارید.',
    409: 'وضعیت درخواست تغییر کرده است.', 422: 'اطلاعات یا رضایت معتبر لازم است.',
    429: 'لطفاً بعداً دوباره تلاش کنید.'
  }[response.status] || 'درخواست انجام نشد.');
  return response.status === 204 ? null : response.json();
}

function element(parent, tag, content = '') {
  const node = document.createElement(tag);
  node.textContent = content;
  parent.append(node);
  return node;
}

async function act(button, handler) {
  button.disabled = true;
  status.textContent = 'در حال پردازش…';
  try {
    status.textContent = (await handler()) || 'تغییر ثبت شد.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

function button(parent, title, handler) {
  const item = element(parent, 'button', title);
  item.addEventListener('click', () => act(item, handler));
}

function form(parent, title, handler) {
  const node = element(parent, 'form');
  const submit = element(node, 'button', title);
  node.addEventListener('submit', event => {
    event.preventDefault();
    act(submit, () => handler(new FormData(node)));
  });
  return node;
}

function control(form, label, name, type, tag = 'input') {
  const wrapper = document.createElement('label');
  wrapper.textContent = label;
  form.prepend(wrapper);
  const input = element(wrapper, tag);
  if (type) input.type = type;
  input.name = name;
  input.required = true;
  return input;
}

function contributions(card, path, round, scans) {
  const eligible = scans.filter(scan => scan.completed_at && !scan.guest
    && new Date(scan.completed_at) >= new Date(round.created_at));
  if (!round.closed_at && eligible.length) {
    const share = form(card, 'ارسال به گزارش جمعی', async fields => {
      await api(path + '/contribution', 'PUT', {
        assessment_id: fields.get('assessment'), share_aggregate: fields.has('consent')
      });
    });
    control(share, 'با استفاده فقط در گزارش جمعی موافقم.', 'consent', 'checkbox');
    const select = control(share, 'ارزیابی واجد شرایط', 'assessment', null, 'select');
    for (const scan of eligible) {
      element(select, 'option', new Date(scan.completed_at).toLocaleString('fa-IR')).value = scan.id;
    }
  }
  button(card, 'لغو سهم پاسخ من', async () => {
    await api(path + '/contribution', 'DELETE');
    await load();
  });
}

async function showOrg(org, scans) {
  const root = element(workspace, 'article');
  const base = 'organizations/' + org.id;
  element(root, 'h2', org.name);
  if (org.role === 'owner') {
    const code = element(root, 'p');
    const invite = form(root, 'ساخت دعوت هفت‌روزه', async fields => {
      const result = await api(base + '/invitations', 'POST', {email: fields.get('email')});
      code.textContent = result.code;
      return 'کد را فقط به گیرندهٔ تعیین‌شده تحویل دهید.';
    });
    control(invite, 'ایمیل عضو', 'email', 'email');
    const members = await api(base + '/members');
    for (const member of members) {
      const row = element(root, 'p', member.email + ' ');
      if (member.role !== 'owner') {
        button(row, 'انتقال مالکیت', async () => {
          if (!window.confirm('مالکیت سازمان به این عضو منتقل شود؟')) return '';
          await api(base + '/transfer-owner', 'POST', {member_id: member.id});
          await load();
        });
        button(row, 'حذف عضویت', async () => {
          await api(base + '/members/' + member.id, 'DELETE');
          await load();
        });
      }
    }
    const create = form(root, 'شروع دور ارزیابی', async fields => {
      await api(base + '/rounds', 'POST', {title: fields.get('title')});
      await load();
    });
    control(create, 'عنوان دور', 'title', 'text').maxLength = 140;
  }
  button(root, 'نمایش روند ارزیابی‌های خودم', async () => {
    const history = await api(base + '/scan-history');
    const historyView = element(root, 'section', 'روند ارزیابی‌های قابل مقایسه');
    if (!history.series.length) element(historyView, 'p', 'حداقل دو ارزیابی هم‌سنج ثبت نشده است.');
    for (const series of history.series) {
      const line = element(historyView, 'ul');
      for (const point of series.points) {
        const name = new Date(point.completedAt).toLocaleDateString('fa-IR');
        element(line, 'li', [name, 'سلامت ' + (point.values.OHI ?? 'نامشخص'),
          'بلوغ ' + (point.values.OMI ?? 'نامشخص')].join(' · '));
      }
    }
  });
  for (const round of await api(base + '/rounds')) {
    const card = element(root, 'section');
    element(card, 'h3', round.title);
    const path = base + '/rounds/' + round.id;
    if (org.role === 'owner' && !round.closed_at) {
      button(card, 'بستن دور و محاسبه نتیجه جمعی', async () => {
        await api(path + '/close', 'POST');
        await load();
      });
    }
    const snapshot = await api(path + '/aggregate');
    element(card, 'p', aggregateLabels[snapshot.status]);
    for (const group of snapshot.cohorts) {
      const list = element(card, 'ul');
      for (const metric of group.metrics) {
        element(list, 'li', [metric.id, 'میانگین ' + metric.average,
          'دامنه اختلاف ' + metric.scoreSpread, 'پاسخ معتبر ' + metric.n].join(' · '));
      }
    }
    contributions(card, path, round, scans);
  }
}

async function load() {
  const [organizations, scans] = await Promise.all([api('organizations'), api('scan')]);
  workspace.replaceChildren();
  if (!organizations.length) element(workspace, 'p', 'هنوز به تیمی دسترسی ندارید.');
  for (const org of organizations) await showOrg(org, scans);
  invitation.hidden = false;
}

invitation.addEventListener('submit', event => {
  event.preventDefault();
  act(invitation.querySelector('button'), async () => {
    await api('organizations/invitations/accept', 'POST', {code: invitation.elements.code.value.trim()});
    invitation.reset();
    await load();
  });
});
load().catch(error => { status.textContent = error.message; });
