const store = require('../../utils/store');
const recordStore = store.createLocalRecordStore();

const CATEGORY_STYLE = {
  '餐饮': { icon: '♨', color: '#5b8dee' },
  '交通': { icon: '➤', color: '#8e7cf0' },
  '购物': { icon: '◇', color: '#f0b429' },
  '居家': { icon: '⌂', color: '#3fbf9f' },
  '娱乐': { icon: '◐', color: '#8e7cf0' },
  '医疗': { icon: '✚', color: '#ef5b5b' },
  '学习': { icon: '▤', color: '#5b8dee' },
  '工资薪水': { icon: '¥', color: '#4CAF9D' },
  '利息': { icon: '¥', color: '#7b8494' },
  '红包': { icon: '⊕', color: '#ff8a4c' },
  '转出': { icon: '↗', color: '#8e7cf0' },
  '转入': { icon: '↙', color: '#8e7cf0' },
  '转账': { icon: '↗', color: '#8e7cf0' },
  '信用卡还款': { icon: '¥', color: '#7b8494' },
  '借出': { icon: '↗', color: '#3fbf8f' },
  '借入': { icon: '↙', color: '#3fbf8f' },
  '还款': { icon: '↩', color: '#7b8494' }
};

function styleFor(row) {
  if (CATEGORY_STYLE[row.category]) return CATEGORY_STYLE[row.category];
  if (row.type === 'income') return { icon: '¥', color: '#4CAF9D' };
  return { icon: '⊙', color: '#ff8a4c' };
}

function signedAmount(row) {
  return row.type === 'income' ? row.amount : -row.amount;
}

function compareRows(a, b) {
  if (a.date !== b.date) return a.date > b.date ? -1 : 1;
  if (a.time !== b.time) return (a.time || '') > (b.time || '') ? -1 : 1;
  return (b.createdAt || 0) - (a.createdAt || 0);
}

Page({
  data: {
    statusBarHeight: 20,
    accountId: '',
    accountName: '账户详情',
    accountTitle: '账户详情',
    subtitle: '',
    balanceText: '0.00',
    totalInText: '0.00',
    totalOutText: '0.00',
    months: [],
    chartLabels: ['1月', '3月', '5月', '7月', '9月', '11月']
  },

  onLoad(options) {
    const app = getApp();
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 20,
      accountId: (options && options.id) || ''
    });
  },

  onShow() {
    this.loadDetail();
  },

  loadDetail() {
    const id = this.data.accountId;
    Promise.all([recordStore.getAccountById(id), recordStore.list()]).then(values => {
      const account = values[0].data;
      const allRecords = Array.isArray(values[1].data) ? values[1].data : [];
      if (!account) {
        wx.showToast({ title: '账户不存在', icon: 'none' });
        return;
      }
      const matched = allRecords.filter(row => {
        return row.accountId ? row.accountId === id : row.account === account.name;
      }).sort(compareRows);

      const byMonth = {};
      matched.forEach(row => {
        const key = row.date.slice(0, 7);
        if (!byMonth[key]) byMonth[key] = [];
        byMonth[key].push(row);
      });

      let running = Number(account.balance) || 0;
      const monthDelta = {};
      const keys = Object.keys(byMonth).sort().reverse();
      const months = keys.map((key, monthIndex) => {
        const monthRows = byMonth[key].slice().sort(compareRows);
        const monthEnd = running;
        let inflow = 0;
        let outflow = 0;
        const rows = monthRows.map(row => {
          if (row.type === 'income') inflow += row.amount; else outflow += row.amount;
          const style = styleFor(row);
          const balanceAfter = running;
          running -= signedAmount(row);
          return {
            id: row.id,
            title: row.note || row.category || '其他',
            icon: style.icon,
            color: style.color,
            timeText: row.date.slice(5).replace('-', '/') + ' ' + (row.time || ''),
            accountText: row.account || account.name,
            amountText: (row.type === 'income' ? '+' : '-') + store.formatMoney(row.amount),
            isIncome: row.type === 'income',
            balanceText: store.formatMoney(balanceAfter)
          };
        });
        monthDelta[key] = inflow - outflow;
        const parts = key.split('-');
        return {
          key,
          month: Number(parts[1]),
          year: parts[0],
          inText: store.formatMoney(inflow),
          outText: store.formatMoney(outflow),
          balanceText: store.formatMoney(monthEnd),
          expanded: monthIndex === 0,
          rows
        };
      });

      const totalIn = matched.reduce((sum, row) => sum + (row.type === 'income' ? row.amount : 0), 0);
      const totalOut = matched.reduce((sum, row) => sum + (row.type === 'income' ? 0 : row.amount), 0);

      const tail = account.name.match(/(\d{3,6})$/);
      const group = store.ACCOUNT_GROUPS.filter(item => item.id === account.groupId)[0];
      const titleName = tail ? account.name.slice(0, tail.index).trim() : account.name;
      const subtitle = tail ? tail[1] : (group ? group.name : '');

      this.series = [];
      const now = new Date();
      let chartBalance = running;
      for (let i = 11; i >= 0; i -= 1) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = date.getFullYear() + '-' + store.pad(date.getMonth() + 1);
        chartBalance += monthDelta[key] || 0;
        this.series.push(chartBalance);
      }

      this.setData({
        accountName: account.name,
        accountTitle: titleName,
        subtitle,
        balanceText: store.formatMoney(Number(account.balance) || 0),
        totalInText: store.formatMoney(totalIn),
        totalOutText: store.formatMoney(totalOut),
        months
      }, () => this.drawChart());
    });
  },

  drawChart() {
    const query = wx.createSelectorQuery().in(this);
    query.select('#trendCanvas').fields({ node: true, size: true }).exec(res => {
      if (!res || !res[0] || !res[0].node) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getSystemInfoSync().pixelRatio || 2;
      const width = res[0].width;
      const height = res[0].height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const series = this.series || [];
      if (!series.length) return;
      const min = Math.min.apply(null, series);
      const max = Math.max.apply(null, series);
      const span = Math.max(max - min, Math.abs(max) * 0.2, 1);
      const padTop = 18;
      const padBottom = 18;
      const padLeft = 6;
      const padRight = 6;
      const chartW = width - padLeft - padRight;
      const chartH = height - padTop - padBottom;
      const bottomValue = min - span * 0.12;
      const xAt = i => padLeft + (chartW * i) / (series.length - 1 || 1);
      const yAt = v => padTop + chartH - ((v - bottomValue) / (span * 1.24)) * chartH;

      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      [0.25, 0.55, 0.85].forEach(ratio => {
        const y = padTop + chartH * ratio;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      const path = () => {
        ctx.beginPath();
        ctx.moveTo(xAt(0), yAt(series[0]));
        for (let i = 1; i < series.length; i += 1) {
          const px = xAt(i - 1);
          const py = yAt(series[i - 1]);
          const cx = xAt(i);
          const cy = yAt(series[i]);
          ctx.quadraticCurveTo(px, py, (px + cx) / 2, (py + cy) / 2);
        }
        ctx.lineTo(xAt(series.length - 1), yAt(series[series.length - 1]));
      };

      path();
      ctx.lineTo(width - padRight, height);
      ctx.lineTo(padLeft, height);
      ctx.closePath();
      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, 'rgba(255,255,255,0.32)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.fill();

      path();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(xAt(series.length - 1), yAt(series[series.length - 1]), 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    });
  },

  toggleMonth(event) {
    const index = Number(event.currentTarget.dataset.index);
    const months = this.data.months.map((item, i) => Object.assign({}, item, { expanded: i === index ? !item.expanded : false }));
    this.setData({ months });
  },

  onBack() {
    wx.navigateBack();
  },

  onMore() {
    wx.showActionSheet({
      itemList: ['编辑账户', '删除账户'],
      success: res => {
        if (res.tapIndex === 0) this.onEdit();
        if (res.tapIndex === 1) this.onRemove();
      }
    });
  },

  onEdit() {
    wx.navigateTo({ url: '/pages/account-edit/account-edit?id=' + this.data.accountId });
  },

  onRemove() {
    wx.showModal({
      title: '删除账户',
      content: '确定删除「' + this.data.accountName + '」吗？删除后不可恢复。',
      confirmColor: '#e5484d',
      success: res => {
        if (!res.confirm) return;
        recordStore.removeAccount(this.data.accountId).then(result => {
          if (result.error) {
            wx.showToast({ title: result.error.message, icon: 'none' });
            return;
          }
          wx.showToast({ title: '已删除', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 500);
        });
      }
    });
  },

  onAddRecord() {
    wx.navigateTo({
      url: '/pages/add-record/add-record?accountId=' + this.data.accountId
        + '&accountName=' + encodeURIComponent(this.data.accountName)
    });
  },

  onRecordTap(event) {
    const id = event.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: '/pages/record-detail/record-detail?id=' + id });
  }
});
