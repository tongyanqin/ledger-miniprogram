const store = require('../../utils/store');
const recordStore = store.createLocalRecordStore();

Page({
  data: {
    statusBarHeight: 20,
    showAmount: true,
    editing: false,
    netAssetText: '0.00',
    totalAssetText: '0.00',
    totalDebtText: '0.00',
    groups: []
  },

  onLoad() {
    const app = getApp();
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 20 });
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
    this.loadAccounts();
  },

  loadAccounts() {
    recordStore.getAccounts().then(result => {
      const groups = Array.isArray(result.data) ? result.data : [];
      let totalAsset = 0;
      let totalDebt = 0;
      const viewGroups = groups.map(group => {
        if (group.total >= 0) totalAsset += group.total; else totalDebt += -group.total;
        return {
          id: group.id,
          name: group.name,
          count: group.items.length,
          icon: group.icon,
          color: group.color,
          totalText: (group.total < 0 ? '-' : '') + store.formatMoney(Math.abs(group.total)),
          negative: group.total < 0,
          expanded: this.data.editing ? true : !!this.data.groups.filter(g => g.id === group.id && g.expanded)[0],
          items: group.items.map(item => ({
            id: item.id,
            name: item.name,
            color: item.color,
            icon: item.icon,
            favorite: item.favorite,
            balanceText: (item.balance < 0 ? '-' : '') + store.formatMoney(Math.abs(item.balance))
          }))
        };
      });
      this.setData({
        groups: viewGroups,
        netAssetText: store.formatMoney(totalAsset - totalDebt),
        totalAssetText: store.formatMoney(totalAsset),
        totalDebtText: store.formatMoney(totalDebt)
      });
    });
  },

  toggleAmount() {
    this.setData({ showAmount: !this.data.showAmount });
  },

  toggleGroup(event) {
    const id = event.currentTarget.dataset.id;
    const groups = this.data.groups.map(group => {
      if (group.id === id) group.expanded = !group.expanded;
      return group;
    });
    this.setData({ groups });
  },

  onAdd() {
    wx.navigateTo({ url: '/pages/account-type/account-type?from=accounts' });
  },

  onManage() {
    this.setData({ editing: true }, () => this.loadAccounts());
  },

  onDone() {
    this.setData({ editing: false }, () => this.loadAccounts());
  },

  onOpenAccount(event) {
    if (this.data.editing) return;
    const id = event.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/account-detail/account-detail?id=' + id });
  },

  onEditAccount(event) {
    const id = event.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/account-edit/account-edit?id=' + id });
  },

  onRemoveAccount(event) {
    const id = event.currentTarget.dataset.id;
    const name = event.currentTarget.dataset.name || '该账户';
    wx.showModal({
      title: '删除账户',
      content: '确定删除「' + name + '」吗？删除后不可恢复。',
      confirmColor: '#e5484d',
      success: res => {
        if (!res.confirm) return;
        recordStore.removeAccount(id).then(result => {
          if (result.error) {
            wx.showToast({ title: result.error.message, icon: 'none' });
            return;
          }
          wx.showToast({ title: '已删除', icon: 'success' });
          this.loadAccounts();
        });
      }
    });
  },

  onSortAccount(event) {
    const id = event.currentTarget.dataset.id;
    wx.showActionSheet({
      itemList: ['上移', '下移'],
      success: res => {
        const direction = res.tapIndex === 0 ? 'up' : 'down';
        recordStore.moveAccount(id, direction).then(result => {
          if (result.error) return;
          this.loadAccounts();
        });
      }
    });
  }
})
