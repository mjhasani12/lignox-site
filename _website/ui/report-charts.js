/* Visual adapters for the Scan report contract. This module does not score assessments. */
window.renderReportCharts = function renderReportCharts(root, data) {
  function palette() {
    const styles = typeof getComputedStyle === 'function' ? getComputedStyle(root) : null;
    const value = (name, fallback) => styles?.getPropertyValue(name).trim() || fallback;
    return {
      ink: value('--app-text', '#17120f'),
      muted: value('--app-muted', '#4b4135'),
      line: value('--app-line', '#c4b498'),
      gold: value('--app-gold', '#9b6a23')
    };
  }

  const updateTheme = [];
  function chart(title, height, option) {
    const figure = document.createElement('figure');
    const label = document.createElement('figcaption');
    label.textContent = title;
    const plot = document.createElement('div');
    plot.style.height = height + 'px';
    figure.append(label, plot);
    root.append(figure);
    const instance = echarts.init(plot);
    const applyTheme = () => {
      const colors = palette();
      const axis = actual => actual && ({
        ...actual, nameTextStyle: {color: colors.muted},
        axisLabel: {color: colors.muted}, axisLine: {lineStyle: {color: colors.line}},
        splitLine: {lineStyle: {color: colors.line}}
      });
      const radar = option.radar && ({
        ...option.radar, axisName: {color: colors.muted},
        axisLine: {lineStyle: {color: colors.line}},
        splitLine: {lineStyle: {color: colors.line}},
        splitArea: {show: false}
      });
      instance.setOption({
        animation: false, aria: {enabled: true}, textStyle: {color: colors.ink}, ...option,
        ...(option.xAxis && {xAxis: axis(option.xAxis)}),
        ...(option.yAxis && {yAxis: axis(option.yAxis)}),
        ...(radar && {radar}),
        tooltip: {...option.tooltip, renderMode: "richText"}
      });
    };
    applyTheme();
    updateTheme.push(applyTheme);
    return instance;
  }

  const charts = [];
  const domainScores = data.domainScores.filter(domain => domain.value !== null);
  const gold = palette().gold;
  const groups = data.radarGroups?.length ? data.radarGroups : [{name: 'رادار حوزه‌های قابل امتیازدهی'}];
  for (const group of groups) {
    const scores = group.domains ? domainScores.filter(domain => group.domains.includes(domain.id)) : domainScores;
    if (scores.length < 3) continue;
    charts.push(chart(group.name, group.domains ? 300 : 480, {
      radar: {radius: '56%', indicator: scores.map(domain => ({name: domain.name, max: 100}))},
      series: [{type: 'radar', data: [{value: scores.map(domain => domain.value)}],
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
    charts.push(chart('بازه پیشنهادی اقدام', 330, {
      grid: {left: '20%', right: '12%', bottom: 55},
      xAxis: {type: 'value', max: data.radarGroups?.length ? Math.max(...timeline.map(action => action.window[1])) : 90, name: 'روز', nameLocation: 'center', nameGap: 30},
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
  const themeChanged = () => updateTheme.forEach(update => update());
  window.addEventListener?.('lignox:theme', themeChanged);
  const resize = new ResizeObserver(() => {
    if (!root.isConnected) {
      charts.forEach(item => item.dispose());
      resize.disconnect();
      window.removeEventListener?.('lignox:theme', themeChanged);
    } else {
      charts.forEach(item => item.resize());
    }
  });
  resize.observe(root);
  return () => {
    window.removeEventListener?.('lignox:theme', themeChanged);
    resize.disconnect();
    charts.forEach(item => item.dispose());
  };
};
