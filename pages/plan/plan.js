const store = require('../../utils/store');
const recordStore = store.createLocalRecordStore();

const CARD_META = [
  { key: 'today', name: '今天', color: '#ef5b5b' },
  { key: 'week', name: '近7天', color: '#ff8a3d' },
  { key: 'month', name: '近30天', color: '#5b8dee' },
  { key: 'year', name: '今年', color: '#3fbf9f' }
];

function dateTimeToMs(dateText, timeText) {
  const parts = typeof dateText === 'string' ? dateText.split('-') : [];
  const tp = typeof timeText === 'string' ? timeText.split(':') : [];
  const y = Number(parts[0]), m = Number(parts[1]), d = Number(parts[2]);
  const hh = Number(tp[0]) || 0, mm = Number(tp[1]) || 0;
  if (!y || !m || !d) return 0;
  return new Date(y, m - 1, d, hh, mm).getTime();
}

Page({
  data: {
    statusBarHeight: 20,
    stats: [],
    visiblePlans: [],
    activeKey: '',
    sectionTitle: '全部计划'
  },

  onLoad() {
    const app = getApp();
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 20 });
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
    this.loadData();
  },

  loadData() {
    Promise.all([recordStore.getPlanSummary(), recordStore.listPlans()]).then(([summaryRes, listRes]) => {
      const summary = summaryRes.data || {};
      const stats = CARD_META.map(meta => Object.assign({}, meta, {
        count: (summary[meta.key] && summary[meta.key].count) || 0,
        totalText: (summary[meta.key] && summary[meta.key].totalText) || ''
      }));
      this._allPlans = Array.isArray(listRes.data) ? listRes.data : [];
      this.setData({ stats }, () => this.applyFilter());
    });
  },

  // 根据当前选中的卡片筛选计划列表
  applyFilter() {
    const plans = (this._allPlans || []).slice().sort((a, b) => {
      const ta = dateTimeToMs(a.remindDate, a.remindTime);
      const tb = dateTimeToMs(b.remindDate, b.remindTime);
      return ta - tb;
    });
    const key = this.data.activeKey;
    const range = this._rangeFor(key);
    const visible = range
      ? plans.filter(p => {
          const t = dateTimeToMs(p.remindDate, p.remindTime);
          return t >= range[0] && t < range[1];
        })
      : plans;
    const view = visible.map(p => Object.assign({}, p, {
      amountText: p.amount ? store.formatMoney(p.amount) : ''
    }));
    const meta = CARD_META.filter(m => m.key === key)[0];
    this.setData({
      visiblePlans: view,
      sectionTitle: meta ? meta.name + '的计划' : '全部计划'
    });
  },

  _rangeFor(key) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayMs = 24 * 60 * 60 * 1000;
    if (key === 'today') return [today.getTime(), today.getTime() + dayMs];
    if (key === 'week') return [today.getTime(), today.getTime() + 7 * dayMs];
    if (key === 'month') return [today.getTime(), today.getTime() + 30 * dayMs];
    if (key === 'year') return [new Date(now.getFullYear(), 0, 1).getTime(), new Date(now.getFullYear() + 1, 0, 1).getTime()];
    return null;
  },

  onCardTap(event) {
    const key = event.currentTarget.dataset.key;
    // 再次点击同一卡片取消筛选
    const next = this.data.activeKey === key ? '' : key;
    this.setData({ activeKey: next }, () => this.applyFilter());
  },

  onToggleDone(event) {
    const id = event.currentTarget.dataset.id;
    const target = this.data.visiblePlans.filter(p => p.id === id)[0];
    if (!target) return;
    recordStore.updatePlan(id, { done: !target.done }).then(result => {
      if (result.error) return;
      this.loadData();
    });
  },

  onPlanTap(event) {
    const id = event.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/add-plan/add-plan?id=' + id });
  },

  onAdd() {
    wx.navigateTo({ url: '/pages/add-plan/add-plan' });
  }
})
