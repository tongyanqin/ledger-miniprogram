// 账本数据层：本地存储实现。金额以「分」为单位整数存储，展示时再转成元。
// 页面只调用本模块暴露的方法，后续上云可直接替换实现。
// 同时持久化记账页上次选择的选项（类型/分类/账户/标签/还款日）。

const RECORDS_KEY = 'mini-ledger-records-v2';
const ACCOUNT_ITEMS_KEY = 'mini-ledger-account-items-v3';
const PLANS_KEY = 'mini-ledger-plans-v1';
const SEEDED_KEY = 'mini-ledger-seeded-v2';
const LAST_OPTIONS_KEY = 'mini-ledger-last-options-v1';
const MY_SERVICES_KEY = 'mini-ledger-my-services-v1';
const CATEGORIES_KEY = 'mini-ledger-categories-v1';

const TYPES = ['expense', 'income', 'transfer', 'loan'];

// 默认分类：收入与支出可自定义管理，转账/借贷保持固定分类
const DEFAULT_CATEGORIES = {
  income: [
    { id: '其他', icon: '¥', color: '#ff8a4c' },
    { id: '利息', icon: '¥', color: '#ff8a4c' },
    { id: '公积金', icon: '⌂', color: '#ff8a4c' },
    { id: '工资薪水', icon: '¥', color: '#ff8a4c' },
    { id: '红包', icon: '⊕', color: '#ff8a4c' },
    { id: '退税', icon: '↩', color: '#ff8a4c' },
    { id: '养老金', icon: '◷', color: '#ff8a4c' },
    { id: '学生收款', icon: '◈', color: '#ff8a4c' },
    // 设计稿预置的更多收入类别
    { id: '兼职外快', icon: '◷', color: '#ff8a4c' },
    { id: '营业收入', icon: '◈', color: '#ff8a4c' },
    { id: '销售款', icon: '◇', color: '#ff8a4c' },
    { id: '退款返款', icon: '↩', color: '#ff8a4c' },
    { id: '报销款', icon: '▤', color: '#ff8a4c' },
    { id: '福利补贴', icon: '⊕', color: '#ff8a4c' },
    { id: '余额宝', icon: '¥', color: '#ff8a4c' },
    { id: '应收款', icon: '↗', color: '#ff8a4c' },
    { id: '生活费', icon: '☕', color: '#ff8a4c' }
  ],
  expense: [
    { id: '餐饮', icon: '♨', color: '#3fbf9f' },
    { id: '交通', icon: '➤', color: '#3fbf9f' },
    { id: '购物', icon: '◇', color: '#3fbf9f' },
    { id: '居家', icon: '⌂', color: '#3fbf9f' },
    { id: '娱乐', icon: '◐', color: '#3fbf9f' },
    { id: '医疗', icon: '✚', color: '#3fbf9f' },
    { id: '学习', icon: '▤', color: '#3fbf9f' },
    { id: '其他', icon: '⊙', color: '#3fbf9f' },
    // 设计稿类别管理页与记账网格中的更多支出类别
    { id: '医教', icon: '✚', color: '#3fbf9f' },
    { id: '投资', icon: '↗', color: '#3fbf9f' },
    { id: '人情', icon: '⊕', color: '#3fbf9f' },
    { id: '生意', icon: '◈', color: '#3fbf9f' },
    { id: '晚餐', icon: '♨', color: '#3fbf9f' },
    { id: '养老金', icon: '◷', color: '#3fbf9f' },
    { id: '消费保险', icon: '★', color: '#3fbf9f' },
    { id: '孝敬', icon: '☺', color: '#3fbf9f' },
    { id: '自行车', icon: '➤', color: '#3fbf9f' },
    { id: '医疗药品', icon: '✚', color: '#3fbf9f' },
    { id: '家庭生活费', icon: '⌂', color: '#3fbf9f' },
    { id: '住院费', icon: '✚', color: '#3fbf9f' },
    { id: '爸妈看病', icon: '☺', color: '#3fbf9f' },
    { id: '保险', icon: '⊕', color: '#3fbf9f' },
    { id: '网游电玩', icon: '◐', color: '#3fbf9f' },
    { id: '停车费', icon: '▤', color: '#3fbf9f' },
    { id: '过路过桥', icon: '➤', color: '#3fbf9f' },
    { id: '生活费', icon: '☕', color: '#3fbf9f' },
    { id: '税费手续费', icon: '¥', color: '#3fbf9f' }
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

const MANAGEABLE_CATEGORY_TYPES = ['income', 'expense'];

// 账户类型（新增账户时选择）
const ACCOUNT_GROUPS = [
  { id: 'cash', name: '现金', icon: '¥', color: '#5b8dee' },
  { id: 'credit', name: '信用卡', icon: '卡', color: '#3fbf9f' },
  { id: 'debit', name: '储蓄卡/借记卡', icon: '储', color: '#ef5b5b' },
  { id: 'network', name: '网络账户', icon: '网', color: '#8e7cf0' },
  { id: 'invest', name: '投资账户', icon: '投', color: '#4a90e2', desc: '证券账户、基金账户' },
  { id: 'receivable', name: '应收/应付', icon: '收', color: '#f2a93b' },
  { id: 'stored', name: '储值卡', icon: 'V', color: '#f0b429', desc: '购物卡、公交卡、饭卡' }
];

let idCounter = 0;

// 单条记录对各账户余额的影响（单位：分）。转账会同时影响转出与转入账户。
function recordBalanceEffects(row, resolveAccount) {
  const amount = Number(row.amount) || 0;
  const effects = [];
  if (row.type === 'transfer') {
    const from = resolveAccount(row.accountId, row.account);
    const to = resolveAccount(row.toAccountId, row.toAccount);
    if (from) effects.push({ accountId: from.id, delta: -amount, isIncome: false });
    if (to && (!from || to.id !== from.id)) effects.push({ accountId: to.id, delta: amount, isIncome: true });
    return effects;
  }
  const account = resolveAccount(row.accountId, row.account);
  if (!account) return effects;
  let delta = row.type === 'income' ? amount : -amount;
  if (row.type === 'loan' && (row.category === '借入' || row.category === '收款')) delta = amount;
  effects.push({ accountId: account.id, delta, isIncome: delta > 0 });
  return effects;
}

// 汇总所有流水对账户的净变动与逐笔明细
function buildBalanceContext(records, items) {
  const byId = {};
  const byName = {};
  items.forEach(item => {
    byId[item.id] = item;
    if (item.name) byName[item.name] = item;
  });
  const resolveAccount = (id, name) => {
    if (id && byId[id]) return byId[id];
    if (name && byName[name]) return byName[name];
    return null;
  };
  const stats = {};
  const flows = {};
  const ensure = id => {
    if (!stats[id]) {
      stats[id] = { net: 0, totalIn: 0, totalOut: 0 };
      flows[id] = [];
    }
  };
  records.forEach(row => {
    recordBalanceEffects(row, resolveAccount).forEach(effect => {
      ensure(effect.accountId);
      const stat = stats[effect.accountId];
      stat.net += effect.delta;
      if (effect.delta >= 0) stat.totalIn += Math.abs(effect.delta);
      else stat.totalOut += Math.abs(effect.delta);
      flows[effect.accountId].push({ row, delta: effect.delta, isIncome: effect.delta >= 0 });
    });
  });
  return { byId, byName, stats, flows };
}

function compareFlowAsc(a, b) {
  const ra = a.row;
  const rb = b.row;
  if (ra.date !== rb.date) return ra.date < rb.date ? -1 : 1;
  if ((ra.time || '') !== (rb.time || '')) return (ra.time || '') < (rb.time || '') ? -1 : 1;
  return (ra.createdAt || 0) - (rb.createdAt || 0);
}

function createLocalRecordStore() {
  return {
    // ---------- 记录 ----------
    list() {
      return safely(() => ({ data: readRecords(), error: null }));
    },

    getRecord(id) {
      return safely(() => {
        const target = readRecords().filter(item => item.id === String(id))[0] || null;
        return { data: target, error: null };
      });
    },

    create(payload) {
      return safely(() => {
        const row = toRow(payload, true);
        if (row.error) return { data: null, error: row.error };
        const now = Date.now();
        const record = Object.assign(
          { id: createId(now), createdAt: now, updatedAt: now },
          row.data
        );
        const records = readRecords();
        records.unshift(record);
        writeRecords(records);
        return { data: record, error: null };
      });
    },

    update(id, patch) {
      if (isInvalidId(id)) return Promise.resolve({ data: null, error: { code: 'INVALID_ID', message: '缺少记录 id' } });
      return safely(() => {
        const row = toRow(patch, false);
        if (row.error) return { data: null, error: row.error };
        const records = readRecords();
        const index = records.findIndex(item => item.id === String(id));
        if (index === -1) return { data: null, error: { code: 'NOT_FOUND', message: '记录不存在' } };
        const next = Object.assign({}, records[index], row.data, { updatedAt: Date.now() });
        records[index] = next;
        writeRecords(records);
        return { data: next, error: null };
      });
    },

    remove(id) {
      if (isInvalidId(id)) return Promise.resolve({ data: null, error: { code: 'INVALID_ID', message: '缺少记录 id' } });
      return safely(() => {
        const records = readRecords();
        const filtered = records.filter(item => item.id !== String(id));
        if (filtered.length === records.length) return { data: null, error: { code: 'NOT_FOUND', message: '记录不存在' } };
        writeRecords(filtered);
        return { data: { removed: 1 }, error: null };
      });
    },

    clear() {
      return safely(() => {
        wx.removeStorageSync(RECORDS_KEY);
        wx.removeStorageSync(ACCOUNT_ITEMS_KEY);
        wx.removeStorageSync(PLANS_KEY);
        wx.removeStorageSync(MY_SERVICES_KEY);
        wx.removeStorageSync(LAST_OPTIONS_KEY);
        wx.removeStorageSync(CATEGORIES_KEY);
        // 写入空集合并标记已初始化，避免重新编译后再次灌入演示数据
        writeRecords([]);
        writeAccountItems([]);
        writePlans([]);
        wx.setStorageSync(SEEDED_KEY, true);
        return { data: { cleared: true }, error: null };
      });
    },

    ensureSeeded() {
      return safely(() => {
        const seeded = wx.getStorageSync(SEEDED_KEY);
        const existing = wx.getStorageSync(RECORDS_KEY);
        if (!seeded && !Array.isArray(existing)) {
          writeRecords(buildDemoRecords());
          wx.setStorageSync(SEEDED_KEY, true);
        }
        if (!Array.isArray(wx.getStorageSync(ACCOUNT_ITEMS_KEY))) {
          const demoItems = buildDemoAccountItems();
          const ctx = buildBalanceContext(readRecords(), demoItems);
          // 账户 balance 存放期初余额，扣除演示流水影响后当前余额仍与设计稿一致
          demoItems.forEach(item => {
            const stat = ctx.stats[item.id];
            if (stat) item.balance = (Number(item.balance) || 0) - stat.net;
          });
          writeAccountItems(demoItems);
        }
        if (!Array.isArray(wx.getStorageSync(PLANS_KEY))) {
          writePlans(buildDemoPlans());
        }
        return { data: true, error: null };
      });
    },

    // ---------- 分类管理 ----------
    getCategories() {
      return safely(() => ({ data: readCategories(), error: null }));
    },

    setCategories(all) {
      return safely(() => {
        const current = readCategories();
        const src = isPlainObject(all) ? all : {};
        MANAGEABLE_CATEGORY_TYPES.forEach(type => {
          if (Array.isArray(src[type])) current[type] = normalizeCategoryList(src[type], type);
        });
        wx.setStorageSync(CATEGORIES_KEY, current);
        return { data: current, error: null };
      });
    },

    resetCategories(type) {
      return safely(() => {
        const current = readCategories();
        const types = type && MANAGEABLE_CATEGORY_TYPES.indexOf(type) >= 0 ? [type] : MANAGEABLE_CATEGORY_TYPES;
        types.forEach(t => { current[t] = cloneDefaultCategories(t); });
        wx.setStorageSync(CATEGORIES_KEY, current);
        return { data: current, error: null };
      });
    },

    // ---------- 账户 ----------
    getAccountGroups() {
      return Promise.resolve({ data: ACCOUNT_GROUPS, error: null });
    },

    // 分组聚合视图（供账户页展示/管理），余额含流水统计
    getAccounts() {
      return safely(() => {
        const items = readAccountItems();
        const ctx = buildBalanceContext(readRecords(), items);
        return { data: aggregateAccounts(items, ctx), error: null };
      });
    },

    // 扁平账户列表（供记账选账户），带分组名与统计后余额；常用优先
    getAccountList() {
      return safely(() => {
        const items = readAccountItems();
        const ctx = buildBalanceContext(readRecords(), items);
        const groupMap = {};
        ACCOUNT_GROUPS.forEach(g => { groupMap[g.id] = g.name; });
        const list = items.map(item => Object.assign({}, item, {
          balance: computedBalance(item, ctx),
          groupName: groupMap[item.groupId] || '其他'
        }));
        list.sort((a, b) => {
          if (!!a.favorite !== !!b.favorite) return a.favorite ? -1 : 1;
          const ga = ACCOUNT_GROUPS.findIndex(g => g.id === a.groupId);
          const gb = ACCOUNT_GROUPS.findIndex(g => g.id === b.groupId);
          if (ga !== gb) return ga - gb;
          return (a.order || 0) - (b.order || 0);
        });
        return { data: list, error: null };
      });
    },

    getAccountById(id) {
      return safely(() => {
        const target = readAccountItems().filter(item => item.id === String(id))[0] || null;
        return { data: target, error: null };
      });
    },

    // 账户当前余额统计（期初余额 + 关联流水净额）
    getAccountBalance(id) {
      return safely(() => {
        const ctx = buildBalanceContext(readRecords(), readAccountItems());
        const account = ctx.byId[String(id)];
        if (!account) return { data: null, error: null };
        const stat = ctx.stats[account.id] || { net: 0, totalIn: 0, totalOut: 0 };
        const opening = Number(account.balance) || 0;
        return {
          data: {
            opening,
            current: opening + stat.net,
            totalIn: stat.totalIn,
            totalOut: stat.totalOut
          },
          error: null
        };
      });
    },

    // 账户流水逐笔余额、月度余额统计（按时间正序累计）
    getAccountFlowSummary(id) {
      return safely(() => {
        const ctx = buildBalanceContext(readRecords(), readAccountItems());
        const account = ctx.byId[String(id)];
        if (!account) return { data: null, error: null };
        const stat = ctx.stats[account.id] || { net: 0, totalIn: 0, totalOut: 0 };
        const opening = Number(account.balance) || 0;
        let running = opening;
        const flows = (ctx.flows[account.id] || []).slice().sort(compareFlowAsc).map(flow => {
          running += flow.delta;
          return {
            row: flow.row,
            delta: flow.delta,
            isIncome: flow.delta >= 0,
            balanceAfter: running
          };
        });
        return {
          data: {
            account,
            opening,
            current: running,
            totalIn: stat.totalIn,
            totalOut: stat.totalOut,
            flows
          },
          error: null
        };
      });
    },

    createAccount(payload) {
      return safely(() => {
        const src = isPlainObject(payload) ? payload : {};
        const name = normalizeText(src.name, 24);
        if (!name) return { data: null, error: { code: 'INVALID_NAME', message: '请输入账户名称' } };
        const groupId = ACCOUNT_GROUPS.some(g => g.id === src.groupId) ? src.groupId : 'cash';
        const balance = normalizeSignedAmount(src.balance);
        if (balance === null) return { data: null, error: { code: 'INVALID_AMOUNT', message: '请输入有效余额' } };
        const group = ACCOUNT_GROUPS.filter(g => g.id === groupId)[0];
        const now = Date.now();
        const items = readAccountItems();
        const order = items.filter(it => it.groupId === groupId).length;
        const account = {
          id: createId(now), groupId, name, balance,
          color: normalizeText(src.color, 16) || group.color,
          icon: normalizeText(src.icon, 4) || group.icon,
          favorite: !!src.favorite, order, createdAt: now
        };
        items.push(account);
        writeAccountItems(items);
        return { data: account, error: null };
      });
    },

    updateAccount(id, patch) {
      if (isInvalidId(id)) return Promise.resolve({ data: null, error: { code: 'INVALID_ID', message: '缺少账户 id' } });
      return safely(() => {
        const items = readAccountItems();
        const index = items.findIndex(item => item.id === String(id));
        if (index === -1) return { data: null, error: { code: 'NOT_FOUND', message: '账户不存在' } };
        const src = isPlainObject(patch) ? patch : {};
        const next = Object.assign({}, items[index]);
        if (Object.prototype.hasOwnProperty.call(src, 'name')) {
          const name = normalizeText(src.name, 24);
          if (!name) return { data: null, error: { code: 'INVALID_NAME', message: '请输入账户名称' } };
          next.name = name;
        }
        if (Object.prototype.hasOwnProperty.call(src, 'groupId') && ACCOUNT_GROUPS.some(g => g.id === src.groupId)) {
          next.groupId = src.groupId;
        }
        if (Object.prototype.hasOwnProperty.call(src, 'balance')) {
          // 编辑页填写的是「当前余额」，扣掉已有流水净额后存为期初余额
          const currentBalance = normalizeSignedAmount(src.balance);
          if (currentBalance === null) return { data: null, error: { code: 'INVALID_AMOUNT', message: '请输入有效余额' } };
          const ctx = buildBalanceContext(readRecords(), items);
          const stat = ctx.stats[String(id)];
          next.balance = currentBalance - (stat ? stat.net : 0);
        }
        if (Object.prototype.hasOwnProperty.call(src, 'color')) next.color = normalizeText(src.color, 16) || next.color;
        if (Object.prototype.hasOwnProperty.call(src, 'icon')) next.icon = normalizeText(src.icon, 4) || next.icon;
        if (Object.prototype.hasOwnProperty.call(src, 'favorite')) next.favorite = !!src.favorite;
        next.updatedAt = Date.now();
        items[index] = next;
        writeAccountItems(items);
        return { data: next, error: null };
      });
    },

    removeAccount(id) {
      if (isInvalidId(id)) return Promise.resolve({ data: null, error: { code: 'INVALID_ID', message: '缺少账户 id' } });
      return safely(() => {
        const items = readAccountItems();
        const filtered = items.filter(item => item.id !== String(id));
        if (filtered.length === items.length) return { data: null, error: { code: 'NOT_FOUND', message: '账户不存在' } };
        writeAccountItems(filtered);
        return { data: { removed: 1 }, error: null };
      });
    },

    // 同组内上移/下移
    moveAccount(id, direction) {
      if (isInvalidId(id)) return Promise.resolve({ data: null, error: { code: 'INVALID_ID', message: '缺少账户 id' } });
      return safely(() => {
        const items = readAccountItems();
        const target = items.filter(it => it.id === String(id))[0];
        if (!target) return { data: null, error: { code: 'NOT_FOUND', message: '账户不存在' } };
        const siblings = items.filter(it => it.groupId === target.groupId).sort((a, b) => (a.order || 0) - (b.order || 0));
        const index = siblings.findIndex(it => it.id === String(id));
        const nextIndex = index + (direction === 'up' ? -1 : 1);
        if (nextIndex < 0 || nextIndex >= siblings.length) return { data: { moved: 0 }, error: null };
        const tmp = siblings[index];
        siblings[index] = siblings[nextIndex];
        siblings[nextIndex] = tmp;
        siblings.forEach((it, i) => { it.order = i; });
        writeAccountItems(items);
        return { data: { moved: 1 }, error: null };
      });
    },

    toggleFavorite(id) {
      if (isInvalidId(id)) return Promise.resolve({ data: null, error: { code: 'INVALID_ID', message: '缺少账户 id' } });
      return safely(() => {
        const items = readAccountItems();
        const target = items.filter(it => it.id === String(id))[0];
        if (!target) return { data: null, error: { code: 'NOT_FOUND', message: '账户不存在' } };
        target.favorite = !target.favorite;
        writeAccountItems(items);
        return { data: target, error: null };
      });
    },

    // ---------- 记账页上次选择的选项 ----------
    getLastOptions() {
      return safely(() => {
        const value = wx.getStorageSync(LAST_OPTIONS_KEY);
        return { data: isPlainObject(value) ? value : null, error: null };
      });
    },

    setLastOptions(payload) {
      return safely(() => {
        const src = isPlainObject(payload) ? payload : {};
        const categoriesByType = {};
        if (isPlainObject(src.categoriesByType)) {
          TYPES.forEach(type => {
            const name = normalizeText(src.categoriesByType[type], 24);
            if (name) categoriesByType[type] = name;
          });
        }
        const next = {
          formType: TYPES.indexOf(src.formType) >= 0 ? src.formType : 'income',
          category: normalizeText(src.category, 24),
          categoriesByType,
          tags: Array.isArray(src.tags) ? src.tags.slice(0, 6).map(tag => normalizeText(tag, 12)).filter(Boolean) : [],
          hasAccountSelection: !!src.hasAccountSelection,
          accountId: normalizeText(src.accountId, 40),
          accountName: normalizeText(src.accountName, 24),
          fromAccountId: normalizeText(src.fromAccountId, 40),
          fromName: normalizeText(src.fromName, 24),
          toAccountId: normalizeText(src.toAccountId, 40),
          toName: normalizeText(src.toName, 24),
          repayDate: typeof src.repayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(src.repayDate) ? src.repayDate : '',
          updatedAt: Date.now()
        };
        wx.setStorageSync(LAST_OPTIONS_KEY, next);
        return { data: next, error: null };
      });
    },

    // ---------- 计划（待办） ----------
    listPlans() {
      return safely(() => ({ data: readPlans(), error: null }));
    },

    getPlan(id) {
      return safely(() => {
        const target = readPlans().filter(item => item.id === String(id))[0] || null;
        return { data: target, error: null };
      });
    },

    createPlan(payload) {
      return safely(() => {
        const src = isPlainObject(payload) ? payload : {};
        const desc = normalizeText(src.desc, 100);
        if (!desc) return { data: null, error: { code: 'INVALID_DESC', message: '请输入待办描述' } };
        const now = Date.now();
        const plan = {
          id: createId(now),
          desc,
          kind: src.kind === 'income' ? 'income' : 'expense', // expense=应付, income=应收
          amount: src.amount === '' || src.amount == null ? null : normalizeAmount(src.amount),
          remind: !!src.remind,
          remindDate: normalizeDate(src.remindDate),
          remindTime: typeof src.remindTime === 'string' && /^\d{2}:\d{2}$/.test(src.remindTime) ? src.remindTime : nowTimeText(),
          done: false,
          createdAt: now,
          updatedAt: now
        };
        const plans = readPlans();
        plans.unshift(plan);
        writePlans(plans);
        return { data: plan, error: null };
      });
    },

    updatePlan(id, patch) {
      if (isInvalidId(id)) return Promise.resolve({ data: null, error: { code: 'INVALID_ID', message: '缺少计划 id' } });
      return safely(() => {
        const plans = readPlans();
        const index = plans.findIndex(item => item.id === String(id));
        if (index === -1) return { data: null, error: { code: 'NOT_FOUND', message: '计划不存在' } };
        const src = isPlainObject(patch) ? patch : {};
        const next = Object.assign({}, plans[index]);
        if (Object.prototype.hasOwnProperty.call(src, 'desc')) {
          const desc = normalizeText(src.desc, 100);
          if (!desc) return { data: null, error: { code: 'INVALID_DESC', message: '请输入待办描述' } };
          next.desc = desc;
        }
        if (Object.prototype.hasOwnProperty.call(src, 'kind')) next.kind = src.kind === 'income' ? 'income' : 'expense';
        if (Object.prototype.hasOwnProperty.call(src, 'amount')) {
          next.amount = src.amount === '' || src.amount == null ? null : normalizeAmount(src.amount);
        }
        if (Object.prototype.hasOwnProperty.call(src, 'remind')) next.remind = !!src.remind;
        if (Object.prototype.hasOwnProperty.call(src, 'remindDate')) next.remindDate = normalizeDate(src.remindDate);
        if (Object.prototype.hasOwnProperty.call(src, 'remindTime') && /^\d{2}:\d{2}$/.test(src.remindTime)) next.remindTime = src.remindTime;
        if (Object.prototype.hasOwnProperty.call(src, 'done')) next.done = !!src.done;
        next.updatedAt = Date.now();
        plans[index] = next;
        writePlans(plans);
        return { data: next, error: null };
      });
    },

    removePlan(id) {
      if (isInvalidId(id)) return Promise.resolve({ data: null, error: { code: 'INVALID_ID', message: '缺少计划 id' } });
      return safely(() => {
        const plans = readPlans();
        const filtered = plans.filter(item => item.id !== String(id));
        if (filtered.length === plans.length) return { data: null, error: { code: 'NOT_FOUND', message: '计划不存在' } };
        writePlans(filtered);
        return { data: { removed: 1 }, error: null };
      });
    },

    // 按时间范围统计未完成的计划：今天 / 近7天 / 近30天 / 今年
    // 每项返回 { count, totalText }，金额为应付合计（分）
    getPlanSummary() {
      return safely(() => {
        const plans = readPlans().filter(p => !p.done);
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const dayMs = 24 * 60 * 60 * 1000;
        const ranges = [
          [today.getTime(), today.getTime() + dayMs],
          [today.getTime(), today.getTime() + 7 * dayMs],
          [today.getTime(), today.getTime() + 30 * dayMs],
          [new Date(now.getFullYear(), 0, 1).getTime(), new Date(now.getFullYear() + 1, 0, 1).getTime()]
        ];
        const sum = range => {
          const inRange = plans.filter(p => {
            const t = dateTimeToMs(p.remindDate, p.remindTime);
            return t >= range[0] && t < range[1];
          });
          const expense = inRange.filter(p => p.kind === 'expense').reduce((s, p) => s + (p.amount || 0), 0);
          return {
            count: inRange.length,
            totalText: expense > 0 ? (expense / 100).toFixed(2) : ''
          };
        };
        return {
          data: {
            today: sum(ranges[0]),
            week: sum(ranges[1]),
            month: sum(ranges[2]),
            year: sum(ranges[3])
          },
          error: null
        };
      });
    }
  };
}

function safely(executor) {
  return Promise.resolve().then(executor).catch(error => ({
    data: null,
    error: { code: 'CLIENT_EXCEPTION', message: (error && error.message) || '本地存储读写失败' }
  }));
}

function toRow(source, isCreate) {
  const src = isPlainObject(source) ? source : {};
  const data = {};
  const hasOwn = key => Object.prototype.hasOwnProperty.call(src, key);

  const type = TYPES.indexOf(src.type) >= 0 ? src.type : 'expense';
  if (isCreate || hasOwn('type')) data.type = type;

  if (isCreate || hasOwn('amount')) {
    const amount = normalizeAmount(src.amount);
    if (amount === null) return { data: null, error: { code: 'INVALID_AMOUNT', message: '请输入有效金额' } };
    data.amount = amount;
  }
  if (isCreate || hasOwn('category')) data.category = normalizeText(src.category, 24) || '其他';
  if (isCreate || hasOwn('note')) data.note = normalizeText(src.note, 100);
  if (isCreate || hasOwn('date')) data.date = normalizeDate(src.date);
  if (isCreate || hasOwn('time')) {
    data.time = typeof src.time === 'string' && /^\d{2}:\d{2}$/.test(src.time) ? src.time : nowTimeText();
  }
  if (isCreate || hasOwn('account')) data.account = normalizeText(src.account, 24);
  if (isCreate || hasOwn('accountId')) data.accountId = normalizeText(src.accountId, 40);
  if (isCreate || hasOwn('tags')) {
    data.tags = Array.isArray(src.tags) ? src.tags.slice(0, 6).map(tag => normalizeText(tag, 12)).filter(Boolean) : [];
  }
  // 四类详情扩展字段（转账/借贷/来源/商家等），仅在提供时写入
  ['toAccount', 'borrower', 'repayDate', 'merchant', 'reimburse', 'source', 'person', 'bookName'].forEach(key => {
    if (isCreate || hasOwn(key)) data[key] = normalizeText(src[key], 40);
  });
  return { data, error: null };
}

function normalizeAmount(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  const cents = Math.round(number * 100);
  return cents > 0 && cents <= 10000000000 ? cents : null;
}

function normalizeSignedAmount(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const cents = Math.round(number * 100);
  return Math.abs(cents) <= 10000000000 ? cents : null;
}

function normalizeText(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function normalizeDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayText();
}

function readRecords() {
  const value = wx.getStorageSync(RECORDS_KEY);
  if (!Array.isArray(value)) return [];
  return value.filter(isValidRecord).sort((a, b) => {
    if (a.date !== b.date) return a.date > b.date ? -1 : 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

function writeRecords(records) {
  wx.setStorageSync(RECORDS_KEY, records);
}

function readAccountItems() {
  const value = wx.getStorageSync(ACCOUNT_ITEMS_KEY);
  return Array.isArray(value) ? value : buildDemoAccountItems();
}

function writeAccountItems(items) {
  wx.setStorageSync(ACCOUNT_ITEMS_KEY, items);
}

function readPlans() {
  const value = wx.getStorageSync(PLANS_KEY);
  return Array.isArray(value) ? value : [];
}

function writePlans(plans) {
  wx.setStorageSync(PLANS_KEY, plans);
}

function cloneDefaultCategories(type) {
  return (DEFAULT_CATEGORIES[type] || []).map(item => Object.assign({}, item, {
    builtin: item.id === '其他'
  }));
}

function normalizeCategoryList(list, type) {
  const baseColor = DEFAULT_CATEGORIES[type] && DEFAULT_CATEGORIES[type][0]
    ? DEFAULT_CATEGORIES[type][0].color : '#3fbf9f';
  const seen = {};
  const out = [];
  (Array.isArray(list) ? list : []).forEach(item => {
    const name = normalizeText(typeof item === 'string' ? item : (item && item.id), 10);
    if (!name || name === '全部' || seen[name]) return;
    seen[name] = true;
    const icon = normalizeText(item && item.icon, 4) || '⊙';
    const color = item && /^#[0-9a-fA-F]{6}$/.test(item.color) ? item.color : baseColor;
    out.push({ id: name, icon, color, builtin: name === '其他' });
  });
  if (!seen['其他']) out.push({ id: '其他', icon: '⊙', color: baseColor, builtin: true });
  return out.slice(0, 60);
}

function readCategories() {
  const stored = wx.getStorageSync(CATEGORIES_KEY);
  const out = {};
  TYPES.forEach(type => {
    if (MANAGEABLE_CATEGORY_TYPES.indexOf(type) >= 0 && isPlainObject(stored) && Array.isArray(stored[type])) {
      out[type] = normalizeCategoryList(stored[type], type);
    } else {
      out[type] = cloneDefaultCategories(type);
    }
  });
  return out;
}

// 将 remindDate + remindTime 转成毫秒时间戳用于范围统计
function dateTimeToMs(dateText, timeText) {
  const parts = typeof dateText === 'string' ? dateText.split('-') : [];
  const tp = typeof timeText === 'string' ? timeText.split(':') : [];
  const y = Number(parts[0]), m = Number(parts[1]), d = Number(parts[2]);
  const hh = Number(tp[0]) || 0, mm = Number(tp[1]) || 0;
  if (!y || !m || !d) return 0;
  return new Date(y, m - 1, d, hh, mm).getTime();
}

function isValidRecord(item) {
  return item && typeof item === 'object'
    && (typeof item.id === 'string' || typeof item.id === 'number')
    && TYPES.indexOf(item.type) >= 0
    && typeof item.amount === 'number' && Number.isFinite(item.amount) && item.amount > 0
    && typeof item.date === 'string'
    && typeof item.category === 'string';
}

function computedBalance(item, ctx) {
  const stat = ctx.stats[item.id];
  return (Number(item.balance) || 0) + (stat ? stat.net : 0);
}

function aggregateAccounts(items, ctx) {
  return ACCOUNT_GROUPS.map(group => {
    const rows = items.filter(item => item.groupId === group.id).sort((a, b) => (a.order || 0) - (b.order || 0));
    return {
      id: group.id,
      name: group.name,
      icon: group.icon,
      color: group.color,
      total: rows.reduce((sum, it) => sum + computedBalance(it, ctx), 0),
      items: rows.map(it => ({
        id: it.id,
        name: it.name,
        balance: computedBalance(it, ctx),
        color: it.color || group.color,
        icon: it.icon || group.icon,
        favorite: !!it.favorite,
        order: it.order || 0
      }))
    };
  });
}

function createId(timestamp) {
  idCounter = (idCounter + 1) % 1000000;
  return String(timestamp) + '-' + String(idCounter);
}

function isInvalidId(id) {
  if (typeof id === 'string') return id.trim() === '';
  if (typeof id === 'number') return !Number.isFinite(id);
  return true;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function pad(value) {
  return value < 10 ? '0' + String(value) : String(value);
}

function todayText() {
  const now = new Date();
  return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-');
}

function nowTimeText() {
  const now = new Date();
  return pad(now.getHours()) + ':' + pad(now.getMinutes());
}

// 演示账目：按当前月份生成，让日历/报表等页面有完整内容。
function buildDemoRecords() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const ym = year + '-' + pad(month);
  const iso = day => ym + '-' + pad(day);
  const maxDay = new Date(year, month, 0).getDate();

  const expenses = [
    [1, '房租', 680000, '09:12', '储蓄卡', ['固定']],
    [2, '餐饮', 7212, '12:30', '零钱通', []],
    [2, '交通', 400, '08:15', '零钱通', []],
    [3, '购物', 376600, '20:10', '信用卡', []],
    [3, '餐饮', 4400, '18:20', '零钱通', []],
    [4, '餐饮', 6800, '12:05', '零钱通', []],
    [5, '娱乐', 3132, '21:40', '信用卡', []],
    [5, '餐饮', 4400, '19:00', '零钱通', []],
    [7, '购物', 102440, '15:30', '信用卡', []],
    [8, '医疗', 11400, '10:00', '储蓄卡', []],
    [9, '餐饮', 8000, '12:45', '零钱通', []],
    [11, '购物', 855888, '16:20', '信用卡', []],
    [12, '交通', 70920, '07:50', '信用卡', []],
    [12, '购物', 11800, '16:20', '信用卡', []],
    [15, '餐饮', 4853, '12:18', '零钱通', []],
    [15, '学习', 12000, '20:00', '储蓄卡', []],
    [15, '娱乐', 2800, '22:10', '零钱通', []],
    [15, '交通', 3500, '09:30', '零钱通', []],
    [16, '餐饮', 1000, '13:00', '零钱通', []],
    [17, '购物', 2800, '14:00', '信用卡', []],
    [18, '餐饮', 7284, '12:17', '零钱通', ['午餐']],
    [18, '交通', 9000, '18:30', '零钱通', []]
  ];

  const incomes = [
    [1, '工资薪水', 598766, '10:00', '储蓄卡', []],
    [10, '利息', 92000, '09:00', '储蓄卡', []],
    [18, '红包', 1234, '11:20', '零钱通', []]
  ];

  const list = [];
  let index = 0;
  const base = new Date(year, month - 1, 18, 12, 0).getTime();
  // 演示流水关联到真实账户，保证点开账户能看到对应记账明细
  const accountRefs = {
    '零钱通': { id: 'demo-acc-0', name: '零钱通' },
    '储蓄卡': { id: 'demo-acc-9', name: '招行朝朝盈 1341' },
    '信用卡': { id: 'demo-acc-2', name: '信用卡0015' }
  };
  const refFor = label => accountRefs[label] || { id: '', name: label };

  expenses.forEach(row => {
    const day = Math.min(row[0], maxDay);
    const ref = refFor(row[4]);
    list.push({
      id: 'demo-e-' + (index++), type: 'expense', amount: row[2], category: row[1],
      note: '', date: iso(day), time: row[3], account: ref.name, accountId: ref.id, tags: row[5],
      createdAt: base - index * 60000, updatedAt: base - index * 60000
    });
  });
  incomes.forEach(row => {
    const day = Math.min(row[0], maxDay);
    const ref = refFor(row[4]);
    list.push({
      id: 'demo-i-' + (index++), type: 'income', amount: row[2], category: row[1],
      note: '', date: iso(day), time: row[3], account: ref.name, accountId: ref.id, tags: row[5],
      createdAt: base - index * 60000, updatedAt: base - index * 60000
    });
  });
  return list.sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : b.createdAt - a.createdAt));
}

// 演示账户：金额贴近设计稿（单位：分）
function buildDemoAccountItems() {
  const rows = [
    ['cash', '零钱通', 307108, '#5b8dee', true],

    ['credit', '招商银行DK 8888', -13800085, '#ef5b5b', false],
    ['credit', '信用卡0015', -533821, '#f0b429', true],
    ['credit', '中信银行信用卡', -400000, '#8e7cf0', false],
    ['credit', '交通银行信用卡', -150000, '#5b8dee', false],
    ['credit', '广发银行信用卡', -84000, '#4a90e2', false],
    ['credit', '浦发银行信用卡', -50600, '#3fbf9f', false],

    ['debit', '支付宝总资产', 4165150, '#3f9fe0', false],
    ['debit', '京东金融', 14566003, '#ef5b5b', false],
    ['debit', '招行朝朝盈 1341', 268926, '#d4342e', true],
    ['debit', '网商银行', 358054, '#8e7cf0', true],
    ['debit', '宝贝小金库', 5540037, '#d4342e', false],
    ['debit', '工商银行个人养老', 65200, '#ef5b5b', false],
    ['debit', '小包子理财金库', 45000, '#f2a93b', false],
    ['debit', '支付宝教育金', 1056274, '#3f9fe0', false],
    ['debit', '秦市民卡', 566700, '#3fbf9f', true],
    ['debit', '招商银行储蓄卡', 90000, '#ef5b5b', false],
    ['debit', '建设银行储蓄卡', 70000, '#3f9fe0', false],
    ['debit', '中国银行储蓄卡', 50000, '#ef5b5b', false],
    ['debit', '农业银行储蓄卡', 40000, '#f2a93b', false],
    ['debit', '交通银行储蓄卡', 30000, '#8e7cf0', false],

    ['network', '支付宝余额', 120000, '#3f9fe0', false],
    ['network', '微信零钱', 80000, '#3fbf9f', false],

    ['invest', '收益金', 3632500, '#f0b429', true],
    ['invest', '基金账户', 500000, '#4a90e2', false],
    ['invest', '证券账户', 200000, '#5b8dee', false],

    ['stored', '购物卡', 50000, '#f0b429', false],
    ['stored', '公交卡', 20000, '#3fbf9f', false]
  ];
  const now = Date.now();
  const counters = {};
  return rows.map((row, index) => {
    const groupId = row[0];
    counters[groupId] = (counters[groupId] || 0);
    const group = ACCOUNT_GROUPS.filter(g => g.id === groupId)[0];
    return {
      id: 'demo-acc-' + index,
      groupId, name: row[1], balance: row[2],
      color: row[3], icon: group ? group.icon : '¥',
      favorite: !!row[4], order: counters[groupId]++, createdAt: now - index * 1000
    };
  });
}

// 演示计划：日期相对今天生成，保证统计卡片始终有内容
function buildDemoPlans() {
  const now = new Date();
  const y = now.getFullYear();
  const mk = (dayOffset, desc, kind, cents, hhmm) => {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
    const date = [dt.getFullYear(), pad(dt.getMonth() + 1), pad(dt.getDate())].join('-');
    const created = now.getTime();
    return {
      id: 'demo-plan-' + dayOffset + '-' + desc.length,
      desc, kind, amount: cents, remind: true,
      remindDate: date, remindTime: hhmm,
      done: false, createdAt: created, updatedAt: created
    };
  };
  return [
    mk(3, '信用卡还款', 'expense', 5000085, '10:00'),
    mk(20, '花呗还款', 'expense', 4925, '09:00'),
    mk(60, '车辆保险续费', 'expense', 15000, '12:00')
  ];
}

module.exports = {
  createLocalRecordStore,
  ACCOUNT_GROUPS,
  DEFAULT_CATEGORIES,
  MANAGEABLE_CATEGORY_TYPES,
  formatMoney(cents) {
    return (Number(cents || 0) / 100).toFixed(2);
  },
  todayText,
  nowTimeText,
  pad
};
