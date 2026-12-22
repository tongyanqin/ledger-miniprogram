const store = require('../../utils/store');
const recordStore = store.createLocalRecordStore();

const RANGE_TABS = ['全部', '年', '月', '更多'];
const DIM_TABS = ['趋势', '大类', '小类', '成员', '账户', '商家', '标签'];

Page({
  data: {
    statusBarHeight: 20,
    rangeTabs: RANGE_TABS,
    rangeIndex: 2,
    dimTabs: DIM_TABS,
    dimIndex: 0,
    monthLabel: '',
    monthText: '',
    year: '',
    totalCount: 0,
    totalExpenseText: '0.00',
    dailyRows: [],
    selectedPoint: null,
    canvasWidth: 0,
    canvasHeight: 0
  },

  onLoad() {
    const app = getApp();
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 20 });
    const now = new Date();
    this.year = now.getFullYear();
    this.month = now.getMonth() + 1;
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 });
    }
    this.loadReport();
  },

  onRangeTap(event) {
    const index = Number(event.currentTarget.dataset.index);
    if (event.currentTarget.dataset.label === '更多') {
      wx.showToast({ title: '更多筛选敬请期待', icon: 'none' });
      return;
    }
    this.setData({ rangeIndex: index });
    this.loadReport();
  },

  onFilter() {
    wx.showToast({ title: '筛选功能敬请期待', icon: 'none' });
  },

  onDimTap(event) {
    const index = Number(event.currentTarget.dataset.index);
    if (index >= 4) {
      wx.showToast({ title: '该维度敬请期待', icon: 'none' });
      return;
    }
    this.setData({ dimIndex: index });
    if (index === 1) {
      this.loadCategoryBreakdown();
    } else {
      this.loadReport();
    }
  },

  prevMonth() {
    this.month -= 1;
    if (this.month < 1) { this.month = 12; this.year -= 1; }
    this.loadReport();
  },

  nextMonth() {
    this.month += 1;
    if (this.month > 12) { this.month = 1; this.year += 1; }
    this.loadReport();
  },

  loadReport() {
    recordStore.list().then(result => {
      const records = Array.isArray(result.data) ? result.data : [];
      const monthKey = this.year + '-' + store.pad(this.month);
      const monthExpenses = records.filter(item => item.date.slice(0, 7) === monthKey && item.type === 'expense');
      const total = monthExpenses.reduce((sum, item) => sum + item.amount, 0);
      const byDay = {};
      monthExpenses.forEach(item => {
        const day = parseInt(item.date.slice(8, 10), 10);
        if (!byDay[day]) byDay[day] = { count: 0, amount: 0 };
        byDay[day].count += 1;
        byDay[day].amount += item.amount;
      });

      const dailyRows = Object.keys(byDay)
        .map(day => Number(day))
        .sort((a, b) => b - a)
        .map(day => ({
          day,
          dateText: this.year + '年' + this.month + '月' + day + '日',
          count: byDay[day].count,
          amountText: store.formatMoney(byDay[day].amount)
        }));

      const daysInMonth = new Date(this.year, this.month, 0).getDate();
      const series = [];
      for (let d = 1; d <= daysInMonth; d += 1) {
        series.push(byDay[d] ? byDay[d].amount : 0);
      }
      this.series = series;
      this.dailyAverage = daysInMonth > 0 ? Math.round(total / daysInMonth) : 0;

      const peakIndex = series.reduce((best, value, index) => (value > series[best] ? index : best), 0);
      const selectedPoint = series[peakIndex] > 0 ? {
        dateText: this.year + '年' + this.month + '月' + (peakIndex + 1) + '日',
        amountText: store.formatMoney(series[peakIndex])
      } : { dateText: this.year + '年' + this.month + '月', amountText: store.formatMoney(0) };

      this.setData({
        monthLabel: this.year + '/' + store.pad(this.month),
        monthText: store.pad(this.month),
        year: this.year,
        totalCount: monthExpenses.length,
        totalExpenseText: store.formatMoney(total),
        dailyRows,
        selectedPoint,
        dimIndex: 0
      }, () => {
        this.drawChart();
      });
    });
  },

  loadCategoryBreakdown() {
    recordStore.list().then(result => {
      const records = Array.isArray(result.data) ? result.data : [];
      const monthKey = this.year + '-' + store.pad(this.month);
      const totals = {};
      records.forEach(item => {
        if (item.date.slice(0, 7) !== monthKey || item.type !== 'expense') return;
        totals[item.category] = (totals[item.category] || 0) + item.amount;
      });
      const rows = Object.keys(totals).map(name => ({
        day: name.charAt(0),
        dateText: name,
        count: 1,
        amountText: store.formatMoney(totals[name])
      })).sort((a, b) => Number(b.amountText) - Number(a.amountText));
      this.setData({ dailyRows: rows, dimIndex: 1 });
    });
  },

  drawChart() {
    const query = wx.createSelectorQuery().in(this);
    query.select('#trendCanvas').fields({ node: true, size: true }).exec(res => {
      if (!res || !res[0] || !res[0].node) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getSystemInfoSync().pixelRatio || 2;
      const width = res[0].width;
      const height = res[0].height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);

      const series = this.series || [];
      if (!series.length) return;
      const max = Math.max.apply(null, series.concat([1]));
      const padTop = 20;
      const padBottom = 24;
      const padLeft = 8;
      const padRight = 8;
      const chartW = width - padLeft - padRight;
      const chartH = height - padTop - padBottom;
      const xAt = i => padLeft + (chartW * i) / (series.length - 1 || 1);
      const yAt = v => padTop + chartH - (v / max) * chartH;

      ctx.clearRect(0, 0, width, height);

      // 网格虚线
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#eef0f5';
      ctx.lineWidth = 1;
      for (let g = 1; g <= 4; g += 1) {
        const y = padTop + (chartH * g) / 5;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 日均虚线
      const avgY = yAt(this.dailyAverage || 0);
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = '#ffb38a';
      ctx.beginPath();
      ctx.moveTo(padLeft, avgY);
      ctx.lineTo(width - padRight, avgY);
      ctx.stroke();
      ctx.setLineDash([]);

      // 面积填充
      const gradient = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
      gradient.addColorStop(0, 'rgba(53, 179, 137, 0.28)');
      gradient.addColorStop(1, 'rgba(53, 179, 137, 0.02)');
      ctx.beginPath();
      ctx.moveTo(xAt(0), yAt(series[0]));
      series.forEach((v, i) => ctx.lineTo(xAt(i), yAt(v)));
      ctx.lineTo(xAt(series.length - 1), padTop + chartH);
      ctx.lineTo(xAt(0), padTop + chartH);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();

      // 折线
      ctx.beginPath();
      ctx.moveTo(xAt(0), yAt(series[0]));
      series.forEach((v, i) => ctx.lineTo(xAt(i), yAt(v)));
      ctx.strokeStyle = '#35b389';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 峰值点
      const peakIndex = series.reduce((best, v, i) => (v > series[best] ? i : best), 0);
      ctx.beginPath();
      ctx.arc(xAt(peakIndex), yAt(series[peakIndex]), 5, 0, Math.PI * 2);
      ctx.fillStyle = '#35b389';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }
})
