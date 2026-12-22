const MY_SERVICES_KEY = 'mini-ledger-my-services-v1';

// 全部可用服务（key 唯一）
const ALL_SERVICES = [
  { key: 'quick', label: '速记', symbol: '✎', color: '#ff5b5b', route: '/pages/add-record/add-record', tab: false },
  { key: 'detail', label: '明细', symbol: '≡', color: '#35bf8f', route: '/pages/reports/reports', tab: true },
  { key: 'calendar', label: '日历', symbol: '▦', color: '#ff9f43', route: '/pages/reports/reports', tab: true },
  { key: 'cycle', label: '周期账', symbol: '◷', color: '#8e7cf0', route: '/pages/plan/plan', tab: true },
  { key: 'refund', label: '退款', symbol: '↩', color: '#3f8ff0' },
  { key: 'reimburse', label: '报销', symbol: '¥', color: '#3f8ff0' },
  { key: 'import', label: '导入', symbol: '⇩', color: '#ff9f43' },
  { key: 'export', label: '导出', symbol: '⇧', color: '#ff5b5b' },
  { key: 'trash', label: '回收站', symbol: '⌫', color: '#8e7cf0' },
  { key: 'budget', label: '预算', symbol: '▤', color: '#35bf8f', route: '/pages/index/index', tab: true },
  { key: 'settings', label: '记账设置', symbol: '⚙', color: '#3f8ff0', route: '/pages/mine/mine', tab: true },
  { key: 'ai', label: 'AI助手', symbol: '✦', color: '#3b5bdb' },
  { key: 'mortgage', label: '房贷计算', symbol: '⌂', color: '#35bf8f' },
  { key: 'exchange', label: '汇率计算', symbol: '⇄', color: '#ff9f43' }
];

const DEFAULT_MY_KEYS = ['quick', 'detail', 'calendar', 'cycle'];

function serviceByKey(key) {
  return ALL_SERVICES.filter(item => item.key === key)[0] || null;
}

Page({
  data: {
    statusBarHeight: 20,
    editing: false,
    editText: '编辑',
    myServices: [],
    ledgerServices: [
      'quick', 'refund', 'cycle', 'detail', 'calendar',
      'reimburse', 'import', 'export', 'trash', 'budget',
      'settings', 'ai'
    ].map(serviceByKey).filter(Boolean),
    otherServices: ['mortgage', 'exchange'].map(serviceByKey).filter(Boolean)
  },

  onLoad() {
    const app = getApp();
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 20 });
    this.loadMyServices();
  },

  loadMyServices() {
    let keys = DEFAULT_MY_KEYS.slice();
    try {
      const saved = wx.getStorageSync(MY_SERVICES_KEY);
      if (Array.isArray(saved)) keys = saved;
    } catch (err) { /* 使用默认 */ }
    const myServices = keys.map(serviceByKey).filter(Boolean);
    this.setData({ myServices });
  },

  onToggleEdit() {
    const editing = !this.data.editing;
    this.setData({ editing, editText: editing ? '完成' : '编辑' });
  },

  // 我的服务：移除
  onRemoveMy(event) {
    if (!this.data.editing) return;
    const key = event.currentTarget.dataset.key;
    const keys = this.data.myServices.map(item => item.key).filter(item => item !== key);
    wx.setStorageSync(MY_SERVICES_KEY, keys);
    this.loadMyServices();
  },

  // 账本/其他服务：编辑态下添加到我的服务
  onAddMy(event) {
    if (!this.data.editing) return;
    const key = event.currentTarget.dataset.key;
    const keys = this.data.myServices.map(item => item.key);
    if (keys.indexOf(key) >= 0) {
      wx.showToast({ title: '已在我的服务', icon: 'none' });
      return;
    }
    keys.push(key);
    wx.setStorageSync(MY_SERVICES_KEY, keys);
    this.loadMyServices();
    wx.showToast({ title: '已添加', icon: 'success' });
  },

  onServiceTap(event) {
    if (this.data.editing) return;
    const key = event.currentTarget.dataset.key;
    const service = serviceByKey(key);
    if (!service) return;
    if (service.route) {
      if (service.tab) {
        wx.switchTab({ url: service.route });
      } else {
        wx.navigateTo({ url: service.route });
      }
      return;
    }
    wx.showToast({ title: service.label + ' 敬请期待', icon: 'none' });
  },

  onBack() {
    wx.navigateBack();
  }
})
