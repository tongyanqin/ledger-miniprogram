const store = require('../../utils/store');
const recordStore = store.createLocalRecordStore();

const CATEGORIES = {
  income: [
    { id: '其他', icon: '⊙', color: '#ff8a4c' },
    { id: '利息', icon: '¥', color: '#7b8494' },
    { id: '公积金', icon: '⌂', color: '#7b8494' },
    { id: '工资薪水', icon: '¥', color: '#7b8494' },
    { id: '红包', icon: '⊕', color: '#7b8494' },
    { id: '退税', icon: '↩', color: '#7b8494' },
    { id: '养老金', icon: '◷', color: '#7b8494' },
    { id: '学生收款', icon: '◈', color: '#7b8494' },
    { id: '全部', icon: '⊞', color: '#7b8494' }
  ],
  expense: [
    { id: '餐饮', icon: '♨', color: '#ff8a4c' },
    { id: '交通', icon: '➤', color: '#7b8494' },
    { id: '购物', icon: '◇', color: '#7b8494' },
    { id: '居家', icon: '⌂', color: '#7b8494' },
    { id: '娱乐', icon: '◐', color: '#7b8494' },
    { id: '医疗', icon: '✚', color: '#7b8494' },
    { id: '学习', icon: '▤', color: '#7b8494' },
    { id: '其他', icon: '⊙', color: '#7b8494' },
    { id: '全部', icon: '⊞', color: '#7b8494' }
  ],
  transfer: [
    { id: '转出', icon: '↗', color: '#8e7cf0' },
    { id: '转入', icon: '↙', color: '#8e7cf0' },
    { id: '信用卡还款', icon: '¥', color: '#7b8494' },
    { id: '全部', icon: '⊞', color: '#7b8494' }
  ],
  loan: [
    { id: '借出', icon: '↗', color: '#3fbf8f' },
    { id: '借入', icon: '↙', color: '#3fbf8f' },
    { id: '还款', icon: '↩', color: '#7b8494' },
    { id: '全部', icon: '⊞', color: '#7b8494' }
  ]
};

const TYPE_TABS = [
  { id: 'income', label: '收入' },
  { id: 'expense', label: '支出' },
  { id: 'transfer', label: '转账' },
  { id: 'loan', label: '借贷' }
];

const KEYBOARD = [
  ['1', '2', '3', '+'],
  ['4', '5', '6', '-'],
  ['7', '8', '9', '×'],
  ['¥', '0', '.', '=']
];

Page({
  data: {
    statusBarHeight: 20,
    typeTabs: TYPE_TABS,
    formType: 'income',
    categories: [],
    category: '其他',
    amountInput: '',
    amountDisplay: '0.00',
    note: '',
    tags: [],
    date: '',
    time: '',
    keyboard: KEYBOARD,
    editingId: '',
    formError: '',
    submitting: false,
    // 账户选择
    accountId: '',
    accountName: '不使用账户',
    accountSelected: false,
    accountList: [],
    favoriteAccounts: [],
    groupedAccounts: [],
    showAccountPicker: false,
    accountSearch: '',
    filteredAccounts: [],
    sortBy: 'default'
  },

  onLoad(options) {
    const app = getApp();
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 20,
      categories: CATEGORIES.income,
      date: (options && options.date) || store.todayText(),
      time: store.nowTimeText(),
      accountId: (options && options.accountId) || '',
      accountName: options && options.accountName ? decodeURIComponent(options.accountName) : '不使用账户',
      accountSelected: !!(options && options.accountId)
    });
    if (options && options.id) {
      this.setData({ editingId: options.id });
      this.loadRecord(options.id);
    }
  },

  onShow() {
    this.loadAccounts();
  },

  // ---------- 账户选择 ----------
  loadAccounts() {
    recordStore.getAccountList().then(result => {
      const list = (Array.isArray(result.data) ? result.data : []).map(item => Object.assign({}, item, {
        balanceFmt: store.formatMoney(Math.abs(item.balance || 0))
      }));
      const favoriteAccounts = list.filter(item => item.favorite);
      const groupOrder = [];
      list.forEach(item => {
        if (groupOrder.indexOf(item.groupId) === -1) groupOrder.push(item.groupId);
      });
      const groupedAccounts = groupOrder.map(gid => {
        const items = list.filter(item => item.groupId === gid);
        return { id: gid, name: items[0].groupName, items };
      });
      const patch = { accountList: list, favoriteAccounts, groupedAccounts, filteredAccounts: list };
      if (!this.data.editingId && !this.data.accountSelected && !this.data.accountId) {
        const defaultAccount = favoriteAccounts[0];
        if (defaultAccount) {
          patch.accountId = defaultAccount.id;
          patch.accountName = defaultAccount.name;
        }
      } else if (this.data.accountId && !this.data.editingId) {
        const preset = list.filter(item => item.id === this.data.accountId)[0];
        if (preset) patch.accountName = preset.name;
      }
      this.setData(patch);
    });
  },

  onAccountTap() {
    this.setData({ showAccountPicker: true, accountSearch: '', sortBy: 'default', filteredAccounts: this.data.accountList });
  },

  onCloseAccountPicker() {
    this.setData({ showAccountPicker: false });
  },

  onAccountSearch(event) {
    const keyword = (event.detail.value || '').trim().toLowerCase();
    const list = this.data.accountList.filter(item => {
      return !keyword || (item.name || '').toLowerCase().indexOf(keyword) >= 0
        || (item.groupName || '').toLowerCase().indexOf(keyword) >= 0;
    });
    this.setData({ accountSearch: event.detail.value || '', filteredAccounts: list });
  },

  onSortChange() {
    const sortBy = this.data.sortBy === 'default' ? 'balance' : 'default';
    const list = this.data.filteredAccounts.slice();
    if (sortBy === 'balance') list.sort((a, b) => b.balance - a.balance);
    this.setData({ sortBy, filteredAccounts: list });
  },

  onSelectAccount(event) {
    const id = event.currentTarget.dataset.id || '';
    const name = event.currentTarget.dataset.name || '不使用账户';
    this.setData({ accountId: id, accountName: name, accountSelected: true, showAccountPicker: false });
  },

  onAddAccount() {
    wx.navigateTo({ url: '/pages/account-type/account-type?from=add-record' });
  },

  loadRecord(id) {
    recordStore.list().then(result => {
      if (result.error || !Array.isArray(result.data)) return;
      const target = result.data.filter(item => item.id === id)[0];
      if (!target) return;
      const categories = CATEGORIES[target.type] || CATEGORIES.expense;
      this.setData({
        formType: target.type,
        categories,
        category: target.category,
        amountInput: store.formatMoney(target.amount),
        amountDisplay: store.formatMoney(target.amount),
        note: target.note,
        date: target.date,
        time: target.time || store.nowTimeText(),
        accountId: target.accountId || '',
        accountName: target.account || '不使用账户'
      });
    });
  },

  onTypeTap(event) {
    const type = event.currentTarget.dataset.type;
    const categories = CATEGORIES[type] || CATEGORIES.expense;
    this.setData({ formType: type, categories, category: categories[0].id, formError: '' });
  },

  onCategoryTap(event) {
    this.setData({ category: event.currentTarget.dataset.name, formError: '' });
  },

  onKeyTap(event) {
    const key = event.currentTarget.dataset.key;
    let expr = this.data.amountInput;
    let display = expr;

    if (key === '¥') {
      expr = '';
      display = '0.00';
    } else if (key === '=') {
      const value = this.evaluate(expr);
      if (value === null) {
        this.setData({ formError: '算式无效' });
        return;
      }
      expr = String(Math.round(value * 100) / 100);
      display = Number(expr).toFixed(2);
    } else if (key === '×') {
      expr += '*';
      display = expr;
    } else {
      expr += key;
      display = expr;
    }

    this.setData({ amountInput: expr, amountDisplay: display, formError: '' });
  },

  onBackspace() {
    const expr = this.data.amountInput.slice(0, -1);
    this.setData({ amountInput: expr, amountDisplay: expr === '' ? '0.00' : expr, formError: '' });
  },

  evaluate(expression) {
    if (typeof expression !== 'string' || expression.trim() === '') return null;
    if (!/^[0-9+\-*/.\s]+$/.test(expression)) return null;

    // 手写四则运算求值（小程序禁用 Function/eval），支持优先级与括号外的正负号
    const cleaned = expression.replace(/\s+/g, '');
    const tokens = cleaned.match(/(\d+\.?\d*|\.\d+|[+\-*/])/g);
    if (!tokens || tokens.join('') !== cleaned) return null;

    let pos = 0;
    const parsePrimary = () => {
      const token = tokens[pos];
      if (token === '+' || token === '-') {
        pos += 1;
        const value = parsePrimary();
        return value === null ? null : (token === '-' ? -value : value);
      }
      const num = Number(token);
      if (!Number.isFinite(num)) return null;
      pos += 1;
      return num;
    };
    const parseTerm = () => {
      let value = parsePrimary();
      if (value === null) return null;
      while (tokens[pos] === '*' || tokens[pos] === '/') {
        const op = tokens[pos++];
        const right = parsePrimary();
        if (right === null) return null;
        if (op === '*') value *= right;
        else {
          if (right === 0) return null;
          value /= right;
        }
      }
      return value;
    };
    const parseExpr = () => {
      let value = parseTerm();
      if (value === null) return null;
      while (tokens[pos] === '+' || tokens[pos] === '-') {
        const op = tokens[pos++];
        const right = parseTerm();
        if (right === null) return null;
        value = op === '+' ? value + right : value - right;
      }
      return value;
    };

    const result = parseExpr();
    if (pos !== tokens.length || result === null || !Number.isFinite(result)) return null;
    return result;
  },

  onNoteInput(event) {
    this.setData({ note: event.detail.value });
  },

  onTimeChange(event) {
    this.setData({ time: event.detail.value });
  },

  toggleTag(event) {
    const tag = event.currentTarget.dataset.tag;
    const tags = this.data.tags.slice();
    const index = tags.indexOf(tag);
    if (index >= 0) tags.splice(index, 1); else tags.push(tag);
    this.setData({ tags });
  },

  save(goAgain) {
    if (this.data.submitting) return;
    const value = this.evaluate(this.data.amountInput);
    if (value === null || value <= 0) {
      this.setData({ formError: '请输入有效金额' });
      return;
    }

    const hasAccount = !!this.data.accountId;
    const payload = {
      type: this.data.formType,
      amount: value,
      category: this.data.category,
      note: this.data.note,
      tags: this.data.tags,
      date: this.data.date,
      time: this.data.time,
      account: hasAccount ? this.data.accountName : '',
      accountId: this.data.accountId
    };

    const request = this.data.editingId === ''
      ? recordStore.create(payload)
      : recordStore.update(this.data.editingId, payload);

    this.setData({ submitting: true, formError: '' });
    request.then(result => {
      this.setData({ submitting: false });
      if (result.error) {
        this.setData({ formError: result.error.message || '保存失败' });
        return;
      }
      wx.showToast({ title: '已保存', icon: 'success' });
      if (goAgain) {
        this.setData({ amountInput: '', amountDisplay: '0.00', note: '', tags: [], editingId: '' });
      } else {
        setTimeout(() => wx.navigateBack(), 500);
      }
    });
  },

  onSave() {
    this.save(false);
  },

  onSaveAgain() {
    this.save(true);
  },

  onBack() {
    wx.navigateBack();
  },

  onFeature(event) {
    const name = event.currentTarget.dataset.name || '功能';
    wx.showToast({ title: name + ' 敬请期待', icon: 'none' });
  }
})
