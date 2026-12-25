const store = require('../../utils/store');
const recordStore = store.createLocalRecordStore();

Page({
  data: {
    statusBarHeight: 20,
    recordCount: 0,
    totalIncomeText: '0.00',
    totalExpenseText: '0.00'
  },

  onLoad() {
    const app = getApp();
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 20 });
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 4 });
    }
    this.loadSummary();
  },

  loadSummary() {
    recordStore.list().then(result => {
      if (result.error || !Array.isArray(result.data)) return;
      const all = result.data;
      let income = 0;
      let expense = 0;
      all.forEach(item => {
        if (item.type === 'income') income += item.amount;
        else if (item.type === 'expense') expense += item.amount;
      });
      this.setData({
        recordCount: all.length,
        totalIncomeText: store.formatMoney(income),
        totalExpenseText: store.formatMoney(expense)
      });
    });
  },

  onItem(event) {
    const key = event.currentTarget.dataset.key;
    if (key === 'clear') {
      this.handleClear();
      return;
    }
    wx.showToast({ title: '「' + key + '」敬请期待', icon: 'none' });
  },

  handleClear() {
    wx.showModal({
      title: '清空所有数据',
      content: '本机保存的账目、账户、计划、服务设置与上次选择都将被删除，且不可恢复。确定继续吗？',
      confirmText: '清空',
      confirmColor: '#ff4d4f',
      success: result => {
        if (!result.confirm) return;
        recordStore.clear().then(clearResult => {
          if (clearResult.error) {
            wx.showToast({ title: clearResult.error.message || '清空失败', icon: 'none' });
            return;
          }
          wx.showToast({ title: '已清空', icon: 'success' });
          this.loadSummary();
          setTimeout(() => wx.reLaunch({ url: '/pages/index/index' }), 600);
        });
      }
    });
  }
})
