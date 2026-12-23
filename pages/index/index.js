const store = require('../../utils/store');
const recordStore = store.createLocalRecordStore();

const BUDGET_CENTS = 2050000; // 月预算 20500.00 元

const FLOW_STYLE = {
  '餐饮': { icon: '♨', color: '#3fbf9f' },
  '交通': { icon: '➤', color: '#8e7cf0' },
  '购物': { icon: '◇', color: '#f0b429' },
  '居家': { icon: '⌂', color: '#5b8dee' },
  '娱乐': { icon: '◐', color: '#8e7cf0' },
  '医疗': { icon: '✚', color: '#ef5b5b' },
  '学习': { icon: '▤', color: '#5b8dee' },
  '工资薪水': { icon: '¥', color: '#ff8a4c' },
  '利息': { icon: '¥', color: '#ff8a4c' },
  '红包': { icon: '⊕', color: '#ff8a4c' },
  '其他': { icon: '⊙', color: '#ff8a4c' }
};

function accountLabel(name) {
  if (!name) return '不使用账户';
  const tail = name.match(/(\d{3,6})$/);
  return tail ? name.slice(0, tail.index).trim() + '(' + tail[1] + ')' : name;
}

Page({
  data: {
    statusBarHeight: 20,
    monthLabel: '',
    expenseText: '0.00',
    incomeText: '0.00',
    budgetText: '',
    calendarDays: [],
    weekLabels: ['一', '二', '三', '四', '五', '六', '日'],
    flowGroups: [],
    budgetTotalText: store.formatMoney(BUDGET_CENTS),
    budgetUsedText: '0.0%',
    budgetProgress: 0,
    promoVisible: true,
    shortcuts: [
      { key: 'quick', label: '速记', symbol: '✎', color: '#ff5b5b' },
      { key: 'detail', label: '明细', symbol: '≡', color: '#3fbf8f' },
      { key: 'calendar', label: '日历', symbol: '▦', color: '#ff9f43' },
      { key: 'cycle', label: '周期账', symbol: '◷', color: '#8e7cf0' },
      { key: 'all', label: '全部', symbol: '⊞', color: '#9aa5b5' }
    ],
    viewState: 'loading',
    errorMessage: ''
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
      this.getTabBar().setData({ selected: 2 });
    }
    this.loadDashboard();
  },

  loadDashboard() {
    this.setData({ viewState: 'loading', errorMessage: '' });
    recordStore.list().then(result => {
      if (result.error) {
        this.setData({ viewState: 'error', errorMessage: result.error.message || '读取失败' });
        return;
      }
      const records = Array.isArray(result.data) ? result.data : [];
      this.renderMonth(records);
      this.setData({ viewState: 'ready' });
    });
  },

  renderMonth(records) {
    const monthKey = this.year + '-' + store.pad(this.month);
    let income = 0;
    let expense = 0;
    const daily = {};

    records.forEach(item => {
      if (item.date.slice(0, 7) !== monthKey) return;
      const day = parseInt(item.date.slice(8, 10), 10);
      if (!daily[day]) daily[day] = { income: 0, expense: 0 };
      if (item.type === 'income') {
        income += item.amount;
        daily[day].income += item.amount;
      } else if (item.type === 'expense') {
        expense += item.amount;
        daily[day].expense += item.amount;
      }
    });

    const daysInPrev = new Date(this.year, this.month - 1, 0).getDate();
    const daysInCurrent = new Date(this.year, this.month, 0).getDate();
    const firstWeekday = new Date(this.year, this.month - 1, 1).getDay();
    const startOffset = firstWeekday === 0 ? 6 : firstWeekday - 1;
    const todayStr = store.todayText();

    const cells = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ key: 'p' + i, day: daysInPrev - startOffset + 1 + i, dim: true, incomeText: '', expenseText: '', isToday: false });
    }
    for (let d = 1; d <= daysInCurrent; d += 1) {
      const info = daily[d] || { income: 0, expense: 0 };
      const dateStr = monthKey + '-' + store.pad(d);
      cells.push({
        key: 'c' + d,
        day: d,
        dim: false,
        dateStr,
        isToday: dateStr === todayStr,
        incomeText: info.income > 0 ? store.formatMoney(info.income) : '',
        expenseText: info.expense > 0 ? store.formatMoney(info.expense) : ''
      });
    }
    const totalCells = Math.ceil((startOffset + daysInCurrent) / 7) * 7;
    let nextDay = 1;
    while (cells.length < totalCells) {
      cells.push({ key: 'n' + nextDay, day: nextDay, dim: true, incomeText: '', expenseText: '', isToday: false });
      nextDay += 1;
    }

    const overspend = expense - BUDGET_CENTS;
    const budgetText = overspend > 0
      ? '支出月预算超支 ' + store.formatMoney(overspend)
      : '本月预算剩余 ' + store.formatMoney(-overspend);
    const usedPercent = Math.round((expense / BUDGET_CENTS) * 1000) / 10;

    // 按日期分组的记账流水，供首页下拉查看
    const monthRecords = records.filter(item => item.date.slice(0, 7) === monthKey).sort((a, b) => {
      if (a.date !== b.date) return a.date > b.date ? -1 : 1;
      if (a.time !== b.time) return (a.time || '') > (b.time || '') ? -1 : 1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
    const groupMap = {};
    monthRecords.forEach(row => {
      if (!groupMap[row.date]) groupMap[row.date] = { income: 0, expense: 0, rows: [] };
      const group = groupMap[row.date];
      if (row.type === 'income') group.income += row.amount;
      if (row.type === 'expense') group.expense += row.amount;
      const style = FLOW_STYLE[row.category]
        || (row.type === 'income' ? { icon: '¥', color: '#ff8a4c' } : { icon: '⊙', color: '#ff8a4c' });
      group.rows.push({
        id: row.id,
        title: row.note || row.category || '其他',
        icon: style.icon,
        color: style.color,
        metaText: (row.time || '') + ' · ' + accountLabel(row.account) + ' · 自己',
        amountText: (row.type === 'income' ? '+' : '-') + store.formatMoney(row.amount),
        isIncome: row.type === 'income'
      });
    });
    const weekNames = ['日', '一', '二', '三', '四', '五', '六'];
    const flowGroups = Object.keys(groupMap).sort().reverse().map(date => {
      const group = groupMap[date];
      const weekday = new Date(date + 'T00:00:00').getDay();
      const summary = [];
      if (group.income) summary.push('收' + store.formatMoney(group.income));
      if (group.expense) summary.push('支' + store.formatMoney(group.expense));
      return {
        key: date,
        dateText: date.slice(5).replace('-', '/') + ' 周' + weekNames[weekday],
        summaryText: summary.join(' '),
        rows: group.rows
      };
    });

    this.setData({
      monthLabel: this.year + '/' + store.pad(this.month),
      expenseText: store.formatMoney(expense),
      incomeText: store.formatMoney(income),
      budgetText,
      calendarDays: cells,
      flowGroups,
      budgetUsedText: usedPercent + '%',
      budgetProgress: Math.min(100, usedPercent)
    });
  },

  handleRetry() {
    this.loadDashboard();
  },

  prevMonth() {
    this.month -= 1;
    if (this.month < 1) { this.month = 12; this.year -= 1; }
    this.loadDashboard();
  },

  nextMonth() {
    this.month += 1;
    if (this.month > 12) { this.month = 1; this.year += 1; }
    this.loadDashboard();
  },

  openAdd() {
    wx.navigateTo({ url: '/pages/add-record/add-record' });
  },

  onShortcut(event) {
    const key = event.currentTarget.dataset.key;
    if (key === 'quick') {
      this.openAdd();
    } else if (key === 'detail' || key === 'calendar') {
      wx.switchTab({ url: '/pages/reports/reports' });
    } else if (key === 'all') {
      wx.navigateTo({ url: '/pages/services/services' });
    } else {
      wx.showToast({ title: '更多功能敬请期待', icon: 'none' });
    }
  },

  onDayTap(event) {
    const dateStr = event.currentTarget.dataset.date;
    if (!dateStr) return;
    wx.navigateTo({ url: '/pages/add-record/add-record?date=' + dateStr });
  },

  onRecordTap(event) {
    const id = event.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: '/pages/record-detail/record-detail?id=' + id });
  },

  closePromo() {
    this.setData({ promoVisible: false });
  },

  onHeaderAction(event) {
    const action = event.currentTarget.dataset.action;
    const labels = { save: '省钱计划', theme: '切换主题', search: '搜索', more: '更多设置' };
    wx.showToast({ title: (labels[action] || '功能') + ' 敬请期待', icon: 'none' });
  }
})
