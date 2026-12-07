/* Visual adapters for the Scan report contract. This module does not score assessments. */
window.renderReportCharts = function renderReportCharts(root, data) {
  function chart(title, height, option) {
    const figure = document.createElement('figure');
    const label = document.createElement('figcaption');
    label.textContent = title;
    const plot = document.createElement('div');
    plot.style.height = height + 'px';
    figure.append(label, plot);
    root.append(figure);
    const instance = echarts.init(plot);
    instance.setOption({animation: false, aria: {enabled: true}, ...option,
      tooltip: {...option.tooltip, renderMode: "richText"}});
    return instance;
  }

  const charts = [];
  const domainScores = data.domainScores.filter(domain => domain.value !== null);
  const gold = '#9b6a23';
  if (domainScores.length >= 3) {
    charts.push(chart('رادار حوزه‌های قابل امتیازدهی', 480, {
      radar: {radius: '56%', indicator: domainScores.map(domain => ({name: domain.name, max: 100}))},
      series: [{type: 'radar', data: [{value: domainScores.map(domain => domain.value)}],
        itemStyle: {color: gold}, areaStyle: {opacity: 0.18}}],
      tooltip: {}
    }));
  }
  if (domainScores.length) {
    charts.push(chart('نقشه حرارتی حوزه‌ها', Math.max(220, domainScores.length * 22 + 60), {
      grid: {left: '38%', right: '8%', top: 10, bottom: 60},
      xAxis: {type: 'category', data: ['امتیاز']},
      yAxis: {type: 'category', data: domainScores.map(domain => domain.name)},
      visualMap: {min: 0, max: 100, orient: 'horizontal', left: 'center', bottom: 0,
        dimension: 2, inRange: {color: ['#f5d9bb', '#99702d', '#26211a']}},
      series: [{type: 'heatmap', data: domainScores.map((domain, i) => [0, i, domain.value]),
        label: {show: true, color: '#fff', textBorderColor: '#17120f', textBorderWidth: 3}}],
      tooltip: {}
    }));
  }
  const {necessity, readiness} = data.erpMatrix;
  if (necessity !== null && readiness !== null) {
    charts.push(chart('ماتریس ضرورت و آمادگی ERP', 330, {
      xAxis: {type: 'value', min: 0, max: 100, name: 'ضرورت', nameLocation: 'center', nameGap: 25},
      yAxis: {type: 'value', min: 0, max: 100, name: 'آمادگی'},
      series: [{type: 'scatter', symbolSize: 13, data: [[necessity, readiness]],
        itemStyle: {color: gold}, markLine: {silent: true, symbol: 'none',
          data: [...data.erpThresholds.necessity.map(xAxis => ({xAxis})),
            ...data.erpThresholds.readiness.map(yAxis => ({yAxis}))]}}],
      tooltip: {trigger: 'item'}
    }));
  }
  const timeline = data.timeline.slice(0, 7);
  if (timeline.length) {
    charts.push(chart('بازه پیشنهادی اقدام تا ۹۰ روز', 330, {
      grid: {left: '20%', right: '12%', bottom: 55},
      xAxis: {type: 'value', max: 90, name: 'روز', nameLocation: 'center', nameGap: 30},
      yAxis: {type: 'category', data: timeline.map(action => action.id), inverse: true},
      series: [
        {type: 'bar', stack: 'window', silent: true, itemStyle: {color: 'transparent'},
          data: timeline.map(action => action.window[0])},
        {type: 'bar', stack: 'window', itemStyle: {color: gold},
          data: timeline.map(action => action.window[1] - action.window[0])}
      ],
      tooltip: {trigger: 'axis', formatter: points => {
        const action = timeline[points[0].dataIndex];
        return action.id + ' · ' + action.window.join(' تا ');
      }}
    }));
  }
  if (data.gap) {
    charts.push(chart('بلوغ سازمانی در مقایسه با هدف اعلام‌شده', 260, {
      xAxis: {type: 'category', data: ['امتیاز فعلی', 'هدف اعلام‌شده']},
      yAxis: {type: 'value', min: 0, max: 100},
      series: [{type: 'bar', itemStyle: {color: gold}, data: [data.gap.actual, data.gap.target]}],
      tooltip: {}
    }));
  }
  if (!charts.length) {
    const notice = document.createElement('p');
    notice.textContent = 'دادهٔ کافی برای ترسیم نمودار وجود ندارد.';
    root.append(notice);
  }
  const resize = new ResizeObserver(() => {
    if (!root.isConnected) {
      charts.forEach(item => item.dispose());
      resize.disconnect();
    } else {
      charts.forEach(item => item.resize());
    }
  });
  resize.observe(root);
  return () => {
    resize.disconnect();
    charts.forEach(item => item.dispose());
  };
};
