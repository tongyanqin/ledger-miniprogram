try {
  require('@tencent-ai/workbuddy-analytics').init({ applicationId: '__WORKBUDDY_APPLICATION_ID__' });
} catch (_) {}

const store = require('./utils/store');

App({
  globalData: {
    appName: '日常账本',
    statusBarHeight: 20,
    navBarHeight: 44,
    safeBottom: 0
  },

  onLaunch() {
    const storeInstance = store.createLocalRecordStore();
    storeInstance.ensureSeeded();

    try {
      const systemInfo = wx.getSystemInfoSync();
      this.globalData.statusBarHeight = systemInfo.statusBarHeight || 20;
      const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : null;
      this.globalData.safeBottom = windowInfo && windowInfo.screenHeight && systemInfo.screenHeight
        ? Math.max(0, windowInfo.screenHeight - (systemInfo.safeArea ? systemInfo.safeArea.bottom : windowInfo.screenHeight))
        : 0;
    } catch (error) {
      // 使用默认值
    }
  }
})
