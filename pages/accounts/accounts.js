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

  // 左滑手势运行时状态（不进 data，避免频繁 setData）
  _swipe: null,
  _swipeWidth: 150, // 两个操作按钮总宽（px），onLoad 按屏宽换算 300rpx

  onLoad() {
    const app = getApp();
    let swipeWidth = 150;
    try {
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      swipeWidth = 300 * info.windowWidth / 750;
    } catch (e) {}
    this._swipeWidth = swipeWidth;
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
            balanceText: (item.balance < 0 ? '-' : '') + store.formatMoney(Math.abs(item.balance)),
            offsetX: 0,
            swiping: false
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

  // ---------- 左滑手势 ----------
  _findItemIndex(id) {
    let gi = -1, ii = -1, offsetX = 0;
    this.data.groups.forEach((g, gIdx) => {
      g.items.forEach((it, iIdx) => {
        if (it.id === id) { gi = gIdx; ii = iIdx; offsetX = it.offsetX || 0; }
      });
    });
    return { gi, ii, offsetX };
  },

  _closeAllSwipes(exceptId) {
    const patches = {};
    this.data.groups.forEach((g, gIdx) => {
      g.items.forEach((it, iIdx) => {
        if (it.offsetX && it.id !== exceptId) {
          patches['groups[' + gIdx + '].items[' + iIdx + '].offsetX'] = 0;
          patches['groups[' + gIdx + '].items[' + iIdx + '].swiping'] = false;
        }
      });
    });
    if (Object.keys(patches).length) this.setData(patches);
  },

  onSwipeStart(event) {
    if (this.data.editing) return;
    const id = event.currentTarget.dataset.id;
    const { gi, ii, offsetX } = this._findItemIndex(id);
    if (gi < 0) return;
    this._closeAllSwipes(id);
    this._swipe = {
      id, gi, ii,
      startX: event.touches[0].clientX,
      startY: event.touches[0].clientY,
      base: offsetX,
      cur: offsetX,
      moved: false,
      horizontal: false
    };
  },

  onSwipeMove(event) {
    const s = this._swipe;
    if (!s) return;
    const touch = event.touches[0];
    const dx = touch.clientX - s.startX;
    const dy = touch.clientY - s.startY;
    if (!s.moved) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) <= Math.abs(dy)) return; // 判定为纵向滚动，不拦截
      s.moved = true;
      s.horizontal = true;
    }
    if (!s.horizontal) return;
    let next = s.base + dx;
    if (next > 0) next = 0;
    if (next < -this._swipeWidth) next = -this._swipeWidth;
    s.cur = next;
    this.setData({
      ['groups[' + s.gi + '].items[' + s.ii + '].offsetX']: next,
      ['groups[' + s.gi + '].items[' + s.ii + '].swiping']: true
    });
  },

  onSwipeEnd() {
    const s = this._swipe;
    this._swipe = null;
    if (!s || !s.moved) return;
    const target = s.cur < -this._swipeWidth / 2 ? -this._swipeWidth : 0;
    this.setData({
      ['groups[' + s.gi + '].items[' + s.ii + '].offsetX']: target,
      ['groups[' + s.gi + '].items[' + s.ii + '].swiping']: false
    });
    this._suppressTap = true; // 本次滑动结束，吞掉随后的点击避免误跳转
  },

  onSwipeEdit(event) {
    const id = event.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/account-edit/account-edit?id=' + id });
  },

  onSwipeDelete(event) {
    this.onRemoveAccount(event);
  },

  onOpenAccount(event) {
    if (this._suppressTap) { this._suppressTap = false; return; }
    if (this.data.editing) return;
    const id = event.currentTarget.dataset.id;
    const { gi, ii, offsetX } = this._findItemIndex(id);
    if (offsetX < 0) {
      // 当前行处于展开状态，点击先收起
      this.setData({
        ['groups[' + gi + '].items[' + ii + '].offsetX']: 0,
        ['groups[' + gi + '].items[' + ii + '].swiping']: false
      });
      return;
    }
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
