Page({
  data: {
    statusBarHeight: 20,
    plans: [
      { id: '1', name: '每月储蓄计划', target: 500000, saved: 320000, color: '#ff6c39' },
      { id: '2', name: '旅行基金', target: 1000000, saved: 450000, color: '#8e7cf0' }
    ]
  },

  onLoad() {
    const app = getApp();
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 20 });
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
    const plans = this.data.plans.map(plan => Object.assign({}, plan, {
      targetText: (plan.target / 100).toFixed(2),
      savedText: (plan.saved / 100).toFixed(2),
      percent: Math.min(100, Math.round((plan.saved / plan.target) * 100))
    }));
    this.setData({ plans });
  },

  onAdd() {
    wx.showToast({ title: '新建计划 敬请期待', icon: 'none' });
  }
})
