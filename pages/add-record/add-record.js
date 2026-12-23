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
    { id: '转账', icon: '⊖', color: '#6a7fc0' },
    { id: '投资', icon: '↗', color: '#6a7fc0' },
    { id: '赎回', icon: '↩', color: '#6a7fc0' },
    { id: '存钱', icon: '¥', color: '#6a7fc0' },
    { id: '取钱', icon: '¥', color: '#6a7fc0' }
  ],
  loan: [
    { id: '借入', icon: '¥', color: '#6a7fc0' },
    { id: '借出', icon: '¥', color: '#6a7fc0' },
    { id: '还款', icon: '↩', color: '#6a7fc0' },
    { id: '收款', icon: '¥', color: '#6a7fc0' }
  ]
};

const TYPE_TABS = [
  { id: 'income', label: '收入' },
  { id: 'expense', label: '支出' },
  { id: 'transfer', label: '转账' },
  { id: 'loan', label: '借贷' }
];

const KEYBOARD = [
  '1', '2', '3', '+', '⌫',
  '4', '5', '6', '-', '再记',
  '7', '8', '9', '×',
  '¥', '0', '.', '='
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
    sortBy: 'default',
    // 转账/借贷双账户
    isPairType: false,
    fromName: '',
    fromAccountId: '',
    toName: '',
    toAccountId: '',
    accountPickerTarget: 'single',
    accountPickerTitle: '选择账户',
    repayDate: ''
  },

  onLoad(options) {
    const app = getApp();
    this._presetAccountId = (options && options.accountId) || '';
    this._presetAccountName = options && options.accountName ? decodeURIComponent(options.accountName) : '';
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 20,
      categories: CATEGORIES.income,
      date: (options && options.date) || store.todayText(),
      time: store.nowTimeText(),
      accountId: this._presetAccountId,
      accountName: this._presetAccountName || '不使用账户',
      accountSelected: !!this._presetAccountId
    });
    if (options && options.id) {
      this.setData({ editingId: options.id });
      this.loadRecord(options.id);
    }
  },

  onShow() {
    this.loadAccounts();
  },

  // 记录当前选项，供下次进入记账页自动恢复
  _remember() {
    const d = this.data;
    const categoriesByType = Object.assign({}, this._categoryMemory || {}, {
      [d.formType]: d.category
    });
    this._categoryMemory = categoriesByType;
    recordStore.setLastOptions({
      formType: d.formType,
      category: d.category,
      categoriesByType,
      tags: d.tags || [],
      hasAccountSelection: true,
      accountId: d.accountId || '',
      accountName: d.accountName || '',
      fromAccountId: d.fromAccountId || '',
      fromName: d.fromName || '',
      toAccountId: d.toAccountId || '',
      toName: d.toName || '',
      repayDate: d.repayDate || ''
    });
  },

  // ---------- 账户选择与选项记忆 ----------
  loadAccounts() {
    return Promise.all([recordStore.getAccountList(), recordStore.getLastOptions()]).then(values => {
      const result = values[0];
      const saved = values[1].data || null;
      const list = (Array.isArray(result.data) ? result.data : []).map(item => Object.assign({}, item, {
        balanceFmt: store.formatMoney(Math.abs(item.balance || 0))
      }));
      const byId = {};
      const byName = {};
      list.forEach(item => { byId[item.id] = item; if (item.name) byName[item.name] = item; });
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

      if (!this.data.editingId) {
        this._categoryMemory = saved && saved.categoriesByType ? Object.assign({}, saved.categoriesByType) : {};
        const savedType = saved && TYPE_TABS.some(t => t.id === saved.formType) ? saved.formType : 'income';
        const categories = CATEGORIES[savedType] || CATEGORIES.income;
        const rememberedCategory = this._categoryMemory[savedType];
        patch.formType = savedType;
        patch.isPairType = savedType === 'transfer' || savedType === 'loan';
        patch.categories = categories;
        patch.category = rememberedCategory && categories.some(c => c.id === rememberedCategory)
          ? rememberedCategory : categories[0].id;
        if (saved && Array.isArray(saved.tags) && saved.tags.length) patch.tags = saved.tags.slice(0, 6);
        if (saved && saved.repayDate) patch.repayDate = saved.repayDate;

        // 单账户优先级：页面显式预选 > 上次选择 > 常用账户
        const preset = this._presetAccountId ? byId[this._presetAccountId] : null;
        if (preset) {
          patch.accountId = preset.id;
          patch.accountName = preset.name;
          patch.accountSelected = true;
        } else if (saved && saved.hasAccountSelection) {
          const remembered = saved.accountId ? byId[saved.accountId] : byName[saved.accountName];
          if (remembered) {
            patch.accountId = remembered.id;
            patch.accountName = remembered.name;
            patch.accountSelected = true;
          } else if (!saved.accountId) {
            patch.accountId = '';
            patch.accountName = '不使用账户';
            patch.accountSelected = true;
          } else if (favoriteAccounts[0]) {
            patch.accountId = favoriteAccounts[0].id;
            patch.accountName = favoriteAccounts[0].name;
            patch.accountSelected = true;
          }
        } else if (favoriteAccounts[0]) {
          patch.accountId = favoriteAccounts[0].id;
          patch.accountName = favoriteAccounts[0].name;
          patch.accountSelected = true;
        }

        // 双账户优先级：上次选择 > 默认常用账户
        const savedFrom = saved && (byId[saved.fromAccountId] || byName[saved.fromName]);
        const savedTo = saved && (byId[saved.toAccountId] || byName[saved.toName]);
        const defaultFrom = favoriteAccounts[0] || list[0];
        const defaultTo = list.filter(item => item.name.indexOf('招行朝朝盈') >= 0)[0]
          || favoriteAccounts[1] || list[1] || defaultFrom;
        const from = savedFrom || defaultFrom;
        const to = savedTo || defaultTo;
        if (from) { patch.fromName = from.name; patch.fromAccountId = from.id; }
        if (to) { patch.toName = to.name; patch.toAccountId = to.id; }
      }

      this.setData(patch, () => {
        if (!this.data.editingId) this._remember();
      });
    }).catch(error => {
      console.error('loadAccounts failed', error);
    });
  },

  onAccountTap() {
    this.setData({
      showAccountPicker: true,
      accountPickerTarget: 'single',
      accountPickerTitle: '选择账户',
      accountSearch: '',
      sortBy: 'default',
      filteredAccounts: this.data.accountList
    });
  },

  onPairAccountTap(event) {
    const target = event.currentTarget.dataset.side || 'from';
    const title = this.data.formType === 'transfer'
      ? (target === 'from' ? '选择转出账户' : '选择转入账户')
      : (target === 'from' ? '选择借款方/对方账户' : '选择收付款账户');
    this.setData({
      showAccountPicker: true,
      accountPickerTarget: target,
      accountPickerTitle: title,
      accountSearch: '',
      sortBy: 'default',
      filteredAccounts: this.data.accountList
    });
  },

  onPairSwap() {
    this.setData({
      fromName: this.data.toName,
      fromAccountId: this.data.toAccountId,
      toName: this.data.fromName,
      toAccountId: this.data.fromAccountId
    }, () => this._remember());
  },

  onPairTagTap() {
    wx.showActionSheet({
      itemList: ['自己', '家人', '商家', '报销', '清除标签'],
      success: res => {
        if (res.tapIndex === 4) {
          this.setData({ tags: [] }, () => this._remember());
          return;
        }
        const tag = ['自己', '家人', '商家', '报销'][res.tapIndex];
        this.setData({ tags: [tag] }, () => this._remember());
      },
      fail: () => {}
    });
  },

  onRepayDateChange(event) {
    this.setData({ repayDate: event.detail.value }, () => this._remember());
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
    const target = this.data.accountPickerTarget;
    if (target === 'single') this._presetAccountId = '';
    this.setData(
      target === 'from'
        ? { fromName: name, fromAccountId: id, showAccountPicker: false }
        : (target === 'to'
          ? { toName: name, toAccountId: id, showAccountPicker: false }
          : { accountId: id, accountName: name, accountSelected: true, showAccountPicker: false }),
      () => this._remember()
    );
  },

  onAddAccount() {
    wx.navigateTo({ url: '/pages/account-type/account-type?from=add-record' });
  },

  loadRecord(id) {
    recordStore.list().then(result => {
      if (result.error || !Array.isArray(result.data)) return;
      const target = result.data.filter(item => item.id === id)[0];
      if (!target) return;
      const formType = target.type || 'expense';
      const categories = CATEGORIES[formType] || CATEGORIES.expense;
      const pairPatch = formType === 'transfer'
        ? {
          fromName: target.account || '',
          fromAccountId: target.accountId || '',
          toName: target.toAccount || ''
        }
        : (formType === 'loan' ? {
          fromName: target.borrower || '',
          toName: target.account || '',
          toAccountId: target.accountId || '',
          repayDate: target.repayDate || ''
        } : {});
      this.setData(Object.assign({
        formType,
        isPairType: formType === 'transfer' || formType === 'loan',
        categories,
        category: target.category,
        amountInput: store.formatMoney(target.amount),
        amountDisplay: store.formatMoney(target.amount),
        note: target.note,
        date: target.date,
        time: target.time || store.nowTimeText(),
        accountId: target.accountId || '',
        accountName: target.account || '不使用账户'
      }, pairPatch));
    });
  },

  onTypeTap(event) {
    const type = event.currentTarget.dataset.type;
    const categories = CATEGORIES[type] || CATEGORIES.expense;
    const rememberedCategory = (this._categoryMemory || {})[type];
    this.setData({
      formType: type,
      isPairType: type === 'transfer' || type === 'loan',
      categories,
      category: rememberedCategory && categories.some(c => c.id === rememberedCategory)
        ? rememberedCategory : categories[0].id,
      formError: ''
    }, () => this._remember());
  },

  onCategoryTap(event) {
    this.setData({ category: event.currentTarget.dataset.name, formError: '' }, () => this._remember());
  },

  onKeyTap(event) {
    const key = event.currentTarget.dataset.key;
    if (key === '⌫') { this.onBackspace(); return; }
    if (key === '再记') { this.onSaveAgain(); return; }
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
    this.setData({ tags }, () => this._remember());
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
      time: this.data.time
    };
    if (this.data.formType === 'transfer') {
      payload.account = this.data.fromName || '';
      payload.accountId = this.data.fromAccountId || '';
      payload.toAccount = this.data.toName || '';
    } else if (this.data.formType === 'loan') {
      payload.account = this.data.toName || '';
      payload.accountId = this.data.toAccountId || '';
      payload.borrower = this.data.fromName || '';
      payload.repayDate = this.data.repayDate || '';
    } else {
      payload.account = hasAccount ? this.data.accountName : '';
      payload.accountId = this.data.accountId;
    }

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
      this._remember();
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
