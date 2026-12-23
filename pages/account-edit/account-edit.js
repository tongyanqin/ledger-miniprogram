const store = require('../../utils/store');
const recordStore = store.createLocalRecordStore();

const COLORS = ['#5b8dee', '#3fbf9f', '#ef5b5b', '#8e7cf0', '#4a90e2', '#f2a93b', '#f0b429', '#d4342e'];

Page({
  data: {
    statusBarHeight: 20,
    editingId: '',
    from: '',
    name: '',
    balance: '',
    groupId: 'cash',
    groups: [],
    groupIndex: 0,
    groupName: '现金',
    color: '#5b8dee',
    colors: COLORS,
    favorite: false,
    formError: '',
    submitting: false
  },

  onLoad(options) {
    const app = getApp();
    const opts = options || {};
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 20,
      groups: store.ACCOUNT_GROUPS,
      from: opts.from || ''
    });
    if (opts.id) {
      this.setData({ editingId: opts.id });
      Promise.all([recordStore.getAccountById(opts.id), recordStore.getAccountBalance(opts.id)]).then(values => {
        const acc = values[0].data;
        if (!acc) return;
        const current = values[1].data ? values[1].data.current : acc.balance;
        const idx = store.ACCOUNT_GROUPS.findIndex(g => g.id === acc.groupId);
        this.setData({
          name: acc.name,
          balance: (current < 0 ? '-' : '') + store.formatMoney(Math.abs(current)),
          groupId: acc.groupId,
          groupIndex: idx < 0 ? 0 : idx,
          groupName: idx < 0 ? '现金' : store.ACCOUNT_GROUPS[idx].name,
          color: acc.color || COLORS[0],
          favorite: !!acc.favorite
        });
      });
    } else if (opts.groupId) {
      const idx = store.ACCOUNT_GROUPS.findIndex(g => g.id === opts.groupId);
      const safe = idx < 0 ? 0 : idx;
      this.setData({
        groupId: store.ACCOUNT_GROUPS[safe].id,
        groupIndex: safe,
        groupName: store.ACCOUNT_GROUPS[safe].name,
        color: store.ACCOUNT_GROUPS[safe].color
      });
    }
  },

  onNameInput(event) {
    this.setData({ name: event.detail.value, formError: '' });
  },

  onBalanceInput(event) {
    this.setData({ balance: event.detail.value, formError: '' });
  },

  onGroupChange(event) {
    const idx = Number(event.detail.value);
    const group = this.data.groups[idx];
    this.setData({ groupIndex: idx, groupId: group.id, groupName: group.name, color: group.color });
  },

  onColorTap(event) {
    this.setData({ color: event.currentTarget.dataset.color });
  },

  onFavoriteChange(event) {
    this.setData({ favorite: !!event.detail.value });
  },

  onSave() {
    if (this.data.submitting) return;
    const name = (this.data.name || '').trim();
    if (!name) {
      this.setData({ formError: '请输入账户名称' });
      return;
    }
    const balance = this.data.balance === '' ? 0 : Number(this.data.balance);
    if (!Number.isFinite(balance)) {
      this.setData({ formError: '请输入有效余额' });
      return;
    }
    const payload = {
      name,
      balance,
      groupId: this.data.groupId,
      color: this.data.color,
      favorite: this.data.favorite
    };

    const request = this.data.editingId
      ? recordStore.updateAccount(this.data.editingId, payload)
      : recordStore.createAccount(payload);

    this.setData({ submitting: true, formError: '' });
    request.then(result => {
      this.setData({ submitting: false });
      if (result.error) {
        this.setData({ formError: result.error.message || '保存失败' });
        return;
      }
      wx.showToast({ title: '已保存', icon: 'success' });
      const fromTypePage = !this.data.editingId
        && (this.data.from === 'accounts' || this.data.from === 'add-record');
      setTimeout(() => wx.navigateBack({ delta: fromTypePage ? 2 : 1 }), 500);
    });
  },

  onRemove() {
    if (!this.data.editingId) return;
    wx.showModal({
      title: '删除账户',
      content: '确定删除这个账户吗？删除后不可恢复。',
      confirmColor: '#e5484d',
      success: res => {
        if (!res.confirm) return;
        recordStore.removeAccount(this.data.editingId).then(result => {
          if (result.error) return;
          wx.showToast({ title: '已删除', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 500);
        });
      }
    });
  },

  onBack() {
    wx.navigateBack();
  }
})
