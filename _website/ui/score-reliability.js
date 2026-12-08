"use strict";

window.showScoreReliability = function showScoreReliability(parent, metrics, element) {
  const relevant = metrics.filter(metric => metric.reliability);
  if (!relevant.length) return;
  const labels = {observed: 'مشاهده‌شده', conditional: 'مشروط', insufficient: 'اطلاعات ناکافی'};
  const states = {dk: 'نمی‌دانم', missing: 'بی‌پاسخ', na: 'نامرتبط اعلام‌شده', conflict: 'ناسازگار'};
  element(parent, 'h3', 'اعتبار شاخص‌های تصمیم');
  element(parent, 'p', 'بازه‌ها دامنهٔ پاسخ‌های ممکن‌اند. اطمینان مدل کیفیت پاسخ را خلاصه می‌کند. اعتبار آماری و تأیید میدانی سنجیده نشده‌اند. ارزیابی تک‌نفره و مبتنی بر خوداظهاری است.');
  const list = element(parent, 'ul');
  for (const {name, value, reliability} of relevant) {
    const coverage = reliability.evidence;
    const bounds = reliability.range;
    const row = element(list, 'li', [name, 'امتیاز مشاهده‌شده ' + (value ?? 'داده ناکافی'), labels[reliability.status],
      'پوشش وزنی ' + (coverage.weightedCoverage == null ? '—' : coverage.weightedCoverage + '٪'),
      coverage.valid + ' از ' + coverage.applicable + ' پاسخ معتبر',
      'نامعلوم ' + coverage.unknown + '، بی‌پاسخ ' + coverage.missing + '، نامرتبط ' + coverage.notApplicable,
      bounds ? 'بازهٔ ممکن ' + bounds.min + ' تا ' + bounds.max : null].filter(Boolean).join(' · '));
    if (reliability.unresolved.length) {
      const flags = element(row, 'ul');
      for (const item of reliability.unresolved) {
        const change = reliability.sensitivity?.find(estimate => estimate.id === item.id);
        element(flags, 'li', [item.id, states[item.status], item.question, change
          ? 'حساسیت تک‌عامل ' + change.atNormalizedMinimum + ' با پاسخ حداقل و ' + change.atNormalizedMaximum + ' با پاسخ حداکثر' : null]
          .filter(Boolean).join(' · '));
      }
    }
  }
};

window.showCapabilityEvidence = function showCapabilityEvidence(parent, needs, element) {
  const states = {registry_verified: 'تأییدشده در رجیستری برای صنعت', limited: 'پوشش محدود یا آزمایشی',
    unsupported: 'فاقد پوشش', unconfirmed: 'شواهد تناسب کافی نیست'};
  if (!needs.length) element(parent, 'p', 'نیاز دارای داده برای مقایسه ثبت نشده است.');
  for (const need of needs) {
    const sources = need.evidence?.length ? need.evidence : need.from;
    element(parent, 'h4', need.name);
    if (sources?.length) element(parent, 'p', sources.join('، '));
    const capabilities = need.candidates || need.capabilities || [];
    if (!capabilities.length) element(parent, 'p', 'قابلیت مرتبط در رجیستری ثبت نشده است.');
    const list = element(parent, 'ul');
    for (const item of capabilities) {
      element(list, 'li', [item.name, states[item.assessment] || item.statusLabel,
        item.limitation || item.limitations, item.prerequisites].filter(Boolean).join(' · '));
    }
  }
};
