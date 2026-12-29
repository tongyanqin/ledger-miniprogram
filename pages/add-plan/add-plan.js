const store = require('../../utils/store');
const recordStore = store.createLocalRecordStore();

function toSlash(dateText) {
  return (typeof dateText === 'string' ? dateText : '').replace(/-/g, '/');
}

Page({
  data: {
    statusBarHeight: 20,
    navRightPad: 96,
    editingId: '',
    desc: '',
    kind: 'expense', // expense=应付, income=应收
    kindText: '应付',
    amount: '',
    remind: true,
    remindDate: '',
    remindDateText: '',
    remindTime: '',
    formError: '',
    submitting: false
  },

  onLoad(options) {
    const app = getApp();
    const opts = options || {};
    const today = store.todayText();
    const nowTime = store.nowTimeText();
    let navRightPad = 96;
    try {
      const cap = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect();
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      if (cap && info && info.windowWidth) {
        navRightPad = Math.max(96, Math.ceil(info.windowWidth - cap.left + 16));
      }
    } catch (e) {}
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 20,
      navRightPad,
      remindDate: today,
      remindDateText: toSlash(today),
      remindTime: nowTime,
      editingId: opts.id || ''
    });
    if (opts.id) {
      recordStore.getPlan(opts.id).then(result => {
        const plan = result.data;
        if (!plan) return;
        this.setData({
          desc: plan.desc || '',
          kind: plan.kind || 'expense',
          kindText: plan.kind === 'income' ? '应收' : '应付',
          amount: plan.amount ? store.formatMoney(plan.amount) : '',
          remind: !!plan.remind,
          remindDate: plan.remindDate || today,
          remindDateText: toSlash(plan.remindDate || today),
          remindTime: plan.remindTime || nowTime
        });
      });
    }
  },

  onDescInput(event) {
    this.setData({ desc: event.detail.value, formError: '' });
  },

  onAmountInput(event) {
    this.setData({ amount: event.detail.value, formError: '' });
  },

  onToggleKind() {
    const next = this.data.kind === 'expense' ? 'income' : 'expense';
    this.setData({ kind: next, kindText: next === 'income' ? '应收' : '应付' });
  },

  onRemindChange(event) {
    this.setData({ remind: !!event.detail.value });
  },

  onDateChange(event) {
    const value = event.detail.value;
    this.setData({ remindDate: value, remindDateText: toSlash(value) });
  },

  onTimeChange(event) {
    this.setData({ remindTime: event.detail.value });
  },

  onSave() {
    if (this.data.submitting) return;
    const desc = (this.data.desc || '').trim();
    if (!desc) {
      this.setData({ formError: '请输入待办描述' });
      return;
    }
    const amountRaw = (this.data.amount || '').trim();
    if (amountRaw && !Number.isFinite(Number(amountRaw))) {
      this.setData({ formError: '请输入有效金额' });
      return;
    }
    const payload = {
      desc,
      kind: this.data.kind,
      amount: amountRaw || '',
      remind: this.data.remind,
      remindDate: this.data.remindDate,
      remindTime: this.data.remindTime
    };
    const request = this.data.editingId
      ? recordStore.updatePlan(this.data.editingId, payload)
      : recordStore.createPlan(payload);

    this.setData({ submitting: true, formError: '' });
    request.then(result => {
      this.setData({ submitting: false });
      if (result.error) {
        this.setData({ formError: result.error.message || '保存失败' });
        return;
      }
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 500);
    });
  },

  onCancel() {
    wx.navigateBack();
  }
})
