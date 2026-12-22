const store = require('../../utils/store');

Page({
  data: {
    statusBarHeight: 20,
    from: '',
    types: []
  },

  onLoad(options) {
    const app = getApp();
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 20,
      from: (options && options.from) || '',
      types: store.ACCOUNT_GROUPS
    });
  },

  onBack() {
    wx.navigateBack();
  },

  onSelect(event) {
    const id = event.currentTarget.dataset.id;
    const from = this.data.from || '';
    wx.navigateTo({ url: '/pages/account-edit/account-edit?groupId=' + id + '&from=' + from });
  }
})
