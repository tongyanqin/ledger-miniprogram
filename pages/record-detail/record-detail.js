const store = require('../../utils/store');
const recordStore = store.createLocalRecordStore();

const TYPE_TITLE = {
  income: '收入',
  expense: '支出',
  transfer: '转账',
  loan: '借贷'
};

const CATEGORY_STYLE = {
  '餐饮': { icon: '♨', color: '#3fbf9f' },
  '交通': { icon: '➤', color: '#8e7cf0' },
  '购物': { icon: '◇', color: '#f0b429' },
  '居家': { icon: '⌂', color: '#5b8dee' },
  '娱乐': { icon: '◐', color: '#8e7cf0' },
  '医疗': { icon: '✚', color: '#ef5b5b' },
  '学习': { icon: '▤', color: '#5b8dee' },
  '工资薪水': { icon: '¥', color: '#4caf9d' },
  '利息': { icon: '¥', color: '#7b8494' },
  '红包': { icon: '⊕', color: '#ff8a4c' },
  '其他': { icon: '¥', color: '#ff8a4c' },
  '转出': { icon: '⇄', color: '#6a7fc0' },
  '转入': { icon: '⇄', color: '#6a7fc0' },
  '转账': { icon: '⇄', color: '#6a7fc0' },
  '投资': { icon: '↗', color: '#6a7fc0' },
  '赎回': { icon: '↩', color: '#6a7fc0' },
  '存钱': { icon: '¥', color: '#6a7fc0' },
  '取钱': { icon: '¥', color: '#6a7fc0' },
  '信用卡还款': { icon: '¥', color: '#6a7fc0' },
  '借出': { icon: '¥', color: '#6a7fc0' },
  '借入': { icon: '¥', color: '#6a7fc0' },
  '还款': { icon: '↩', color: '#6a7fc0' },
  '收款': { icon: '¥', color: '#6a7fc0' }
};

function formatDateTime(dateText, timeText) {
  const d = (dateText || '').replace(/-/g, '/');
  return (d || '----/--/--') + ' ' + (timeText || '--:--');
}

function formatTimestamp(ts) {
  const d = ts ? new Date(ts) : new Date();
  const pad = n => String(n).padStart(2, '0');
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('/') + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function buildRows(record) {
  const type = record.type || 'expense';
  const timeText = formatDateTime(record.date, record.time);
  const accountText = record.account || '不使用账户';

  if (type === 'income') {
    return [
      { label: '时间', value: timeText },
      { label: '收款账户', value: accountText },
      { label: '收款人', value: record.person || '自己' },
      { label: '商家', value: record.merchant || '无商家' },
      { label: '报销', value: record.reimburse || '非报销' }
    ];
  }
  if (type === 'transfer') {
    return [
      { label: '时间', value: timeText },
      { label: '转出账户', value: accountText },
      { label: '转入账户', value: record.toAccount || '--' }
    ];
  }
  if (type === 'loan') {
    return [
      { label: '时间', value: timeText },
      { label: '借款方', value: record.borrower || '--' },
      { label: '付款账户', value: accountText },
      { label: '还款日', value: record.repayDate || '--' }
    ];
  }
  return [
    { label: '时间', value: timeText },
    { label: '付款账户', value: accountText },
    { label: '消费人', value: record.person || '自己' },
    { label: '商家', value: record.merchant || '无商家' },
    { label: '报销', value: record.reimburse || '非报销' }
  ];
}

Page({
  data: {
    statusBarHeight: 20,
    recordId: '',
    title: '详情',
    heroIcon: '¥',
    heroColor: '#ff8a4c',
    heroLabel: '其他',
    amountText: '0.00',
    isIncome: false,
    rows: [],
    sourceText: '手工录入',
    noteText: '无备注',
    hasNote: false,
    bookName: '日常账本',
    person: '自己',
    createdText: '',
    fourthText: '更多',
    loading: true
  },

  onLoad(options) {
    const app = getApp();
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 20,
      recordId: (options && options.id) || ''
    });
  },

  onShow() {
    if (this.data.recordId) this.loadDetail(this.data.recordId);
  },

  loadDetail(id) {
    this.setData({ loading: true });
    recordStore.getRecord(id).then(result => {
      const record = result.data;
      if (!record) {
        this.setData({ loading: false });
        wx.showToast({ title: '记录不存在', icon: 'none' });
        return;
      }
      const type = record.type || 'expense';
      const style = CATEGORY_STYLE[record.category]
        || (type === 'income' ? { icon: '¥', color: '#ff8a4c' } : { icon: '⊙', color: '#ff8a4c' });
      const money = store.formatMoney(record.amount || 0);
      const amountText = type === 'income'
        ? '+' + money
        : (type === 'transfer' ? money : '-' + money);
      const fourthText = (type === 'transfer' || type === 'loan') ? '迁移' : '更多';
      const heroLabel = (type === 'transfer') ? '转账' : (record.category || '其他');

      this.setData({
        title: TYPE_TITLE[type] || '详情',
        heroIcon: style.icon,
        heroColor: style.color,
        heroLabel,
        amountText,
        isIncome: type === 'income',
        rows: buildRows(record),
        sourceText: record.source || '手工录入',
        noteText: record.note || '无备注',
        hasNote: !!record.note,
        bookName: record.bookName || '日常账本',
        person: record.person || '自己',
        createdText: formatDateTime((record.date || '').replace(/-/g, '/'), record.time),
        fourthText,
        loading: false
      });
    });
  },

  onEdit() {
    if (!this.data.recordId) return;
    wx.navigateTo({ url: '/pages/add-record/add-record?id=' + this.data.recordId });
  },

  onCopy() {
    if (!this.data.recordId) return;
    recordStore.getRecord(this.data.recordId).then(result => {
      const record = result.data;
      if (!record) return;
      // store.create 的 amount 以「元」为单位，而记录里的 amount 是「分」，需先换算
      const payload = Object.assign({}, record, { amount: store.formatMoney(record.amount || 0) });
      delete payload.id;
      delete payload.createdAt;
      delete payload.updatedAt;
      recordStore.create(payload).then(res => {
        if (res.error || !res.data) {
          wx.showToast({ title: '复制失败', icon: 'none' });
          return;
        }
        wx.showToast({ title: '已复制', icon: 'success' });
        setTimeout(() => {
          wx.redirectTo({ url: '/pages/record-detail/record-detail?id=' + res.data.id });
        }, 450);
      });
    });
  },

  onDelete() {
    if (!this.data.recordId) return;
    wx.showModal({
      title: '删除记录',
      content: '确定删除这条记录吗？删除后不可恢复。',
      confirmColor: '#ff6c39',
      success: res => {
        if (!res.confirm) return;
        recordStore.remove(this.data.recordId).then(result => {
          if (result.error) {
            wx.showToast({ title: '删除失败', icon: 'none' });
            return;
          }
          wx.showToast({ title: '已删除', icon: 'success' });
          const pages = getCurrentPages();
          setTimeout(() => {
            if (pages.length > 1) wx.navigateBack();
            else wx.reLaunch({ url: '/pages/index/index' });
          }, 450);
        });
      }
    });
  },

  onFourth() {
    if (this.data.fourthText === '迁移') {
      wx.showToast({ title: '迁移功能敬请期待', icon: 'none' });
      return;
    }
    wx.showActionSheet({
      itemList: ['迁移到其他账本', '设为报销', '复制记录'],
      success: res => {
        if (res.tapIndex === 2) this.onCopy();
        else wx.showToast({ title: '功能敬请期待', icon: 'none' });
      },
      fail: () => {}
    });
  },

  onBack() {
    wx.navigateBack();
  }
})
