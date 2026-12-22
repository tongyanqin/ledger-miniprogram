Component({
  data: {
    selected: 2,
    list: [
      { pagePath: '/pages/accounts/accounts', text: '账户', icon: 'wallet' },
      { pagePath: '/pages/plan/plan', text: '计划', icon: 'plan' },
      { pagePath: '/pages/index/index', text: '首页', icon: 'add' },
      { pagePath: '/pages/reports/reports', text: '报表', icon: 'chart' },
      { pagePath: '/pages/mine/mine', text: '我的', icon: 'user' }
    ]
  },
  methods: {
    switchTab(event) {
      const data = event.currentTarget.dataset;
      const url = data.path;
      if (!url) return;
      wx.switchTab({ url });
    },
    goHome() {
      wx.switchTab({ url: '/pages/index/index' });
    },
    goAdd() {
      wx.navigateTo({ url: '/pages/add-record/add-record' });
    }
  }
})
