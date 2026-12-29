const store = require('../../utils/store');
const recordStore = store.createLocalRecordStore();

const ICON_OPTIONS = [
  '¥', '♨', '➤', '◇', '⌂', '◐', '✚', '▤', '⊙', '⊕',
  '↩', '◷', '◈', '↗', '⊖', '★', '♪', '☕', '✈', '☺'
];

const COLOR_OPTIONS = {
  expense: ['#3fbf9f', '#5b8dee', '#8e7cf0', '#f0b429', '#ef5b5b', '#4a90e2'],
  income: ['#ff8a4c', '#f0b429', '#3fbf9f', '#5b8dee', '#8e7cf0', '#ef5b5b']
};

Page({
  data: {
    statusBarHeight: 20,
    navRightPad: 96,
    type: 'expense',
    typeColor: '#3fbf9f',
    colorOptions: COLOR_OPTIONS.expense,
    iconOptions: ICON_OPTIONS,
    categories: [],
    visibleList: [],
    showSearch: false,
    keyword: '',
    showMore: false,
    sortMode: 'default',
    showEditor: false,
    editingIndex: -1,
    editingBuiltin: false,
    draftName: '',
    draftIcon: '⊙',
    draftColor: '#3fbf9f',
    editorError: ''
  },

  onLoad(options) {
    const app = getApp();
    let navRightPad = 96;
    try {
      const cap = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect();
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      if (cap && info && info.windowWidth) {
        navRightPad = Math.max(96, Math.ceil(info.windowWidth - cap.left + 12));
      }
    } catch (e) {}
    const type = options && options.type === 'income' ? 'income' : 'expense';
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 20,
      navRightPad,
      type,
      typeColor: type === 'income' ? '#ff8a4c' : '#3fbf9f',
      colorOptions: COLOR_OPTIONS[type]
    });
    this.loadCategories();
  },

  onShow() {
    this.loadCategories();
  },

  loadCategories() {
    return recordStore.getCategories().then(result => {
      const all = result.data || store.DEFAULT_CATEGORIES;
      this._all = all;
      this.setData({ categories: all[this.data.type] || [] }, () => this._refreshVisible());
    });
  },

  _refreshVisible() {
    const keyword = (this.data.keyword || '').trim();
    let list = (this.data.categories || []).map((item, index) => Object.assign({}, item, { realIndex: index }));
    if (keyword) list = list.filter(item => item.id.indexOf(keyword) >= 0);
    this.setData({ visibleList: list });
  },

  _save(list, toastText) {
    const payload = {};
    payload[this.data.type] = list;
    return recordStore.setCategories(payload).then(() => {
      this._refreshVisible();
      if (toastText) wx.showToast({ title: toastText, icon: 'success' });
    });
  },

  onBack() {
    wx.navigateBack();
  },

  onTypeTap(event) {
    const type = event.currentTarget.dataset.type;
    if (type === this.data.type) return;
    this.setData({
      type,
      typeColor: type === 'income' ? '#ff8a4c' : '#3fbf9f',
      colorOptions: COLOR_OPTIONS[type],
      keyword: '',
      showSearch: false,
      showMore: false,
      sortMode: 'default'
    });
    this.loadCategories();
  },

  onToggleSearch() {
    const showSearch = !this.data.showSearch;
    this.setData({ showSearch, showMore: false, keyword: showSearch ? this.data.keyword : '' }, () => {
      if (!showSearch) this._refreshVisible();
    });
  },

  onSearchInput(event) {
    this.setData({ keyword: event.detail.value }, () => this._refreshVisible());
  },

  onToggleMore() {
    this.setData({ showMore: !this.data.showMore, showSearch: false });
  },

  onToggleSort() {
    const type = this.data.type;
    const list = (this.data.categories || []).slice();
    let sortMode = 'default';
    if (this.data.sortMode === 'default') {
      const defaults = (this._all && this._all[type]) || (store.DEFAULT_CATEGORIES[type] || []);
      const order = {};
      defaults.forEach((item, index) => { order[item.id] = index; });
      list.sort((a, b) => {
        const oa = order[a.id] === undefined ? 999 : order[a.id];
        const ob = order[b.id] === undefined ? 999 : order[b.id];
        if (oa !== ob) return oa - ob;
        return a.id.localeCompare(b.id, 'zh-CN');
      });
      sortMode = 'name';
    } else {
      const defaults = store.DEFAULT_CATEGORIES[type] || [];
      const order = {};
      defaults.forEach((item, index) => { order[item.id] = index; });
      list.sort((a, b) => {
        const oa = order[a.id] === undefined ? 999 : order[a.id];
        const ob = order[b.id] === undefined ? 999 : order[b.id];
        return oa - ob;
      });
    }
    this.setData({ categories: list, sortMode, showMore: false });
    this._save(list);
  },

  onResetDefault() {
    wx.showModal({
      title: '恢复默认分类',
      content: '将重置当前类型的分类列表，已添加的自定义类别会被移除，已记录的流水不受影响。',
      confirmColor: '#ff8a3d',
      success: res => {
        if (!res.confirm) return;
        recordStore.resetCategories(this.data.type).then(() => {
          this.setData({ showMore: false, sortMode: 'default', keyword: '' });
          this.loadCategories().then(() => wx.showToast({ title: '已恢复默认', icon: 'success' }));
        });
      }
    });
  },

  onAddCategory() {
    this.setData({
      showEditor: true,
      editingIndex: -1,
      editingBuiltin: false,
      draftName: '',
      draftIcon: '⊙',
      draftColor: this.data.typeColor,
      editorError: '',
      showMore: false
    });
  },

  onEditCategory(event) {
    const index = Number(event.currentTarget.dataset.index);
    const item = (this.data.categories || [])[index];
    if (!item) return;
    this.setData({
      showEditor: true,
      editingIndex: index,
      editingBuiltin: !!item.builtin,
      draftName: item.id,
      draftIcon: item.icon || '⊙',
      draftColor: item.color || this.data.typeColor,
      editorError: ''
    });
  },

  onCloseEditor() {
    this.setData({ showEditor: false, editorError: '' });
  },

  onDraftName(event) {
    this.setData({ draftName: event.detail.value, editorError: '' });
  },

  onPickIcon(event) {
    this.setData({ draftIcon: event.currentTarget.dataset.icon });
  },

  onPickColor(event) {
    this.setData({ draftColor: event.currentTarget.dataset.color });
  },

  onConfirmCategory() {
    const name = (this.data.draftName || '').trim();
    if (!name) {
      this.setData({ editorError: '请输入类别名称' });
      return;
    }
    if (name === '全部') {
      this.setData({ editorError: '“全部”为保留入口，请使用其他名称' });
      return;
    }
    const list = (this.data.categories || []).slice();
    const index = this.data.editingIndex;
    if (index >= 0 && list[index] && list[index].builtin && name !== list[index].id) {
      this.setData({ editorError: '「其他」为系统保留类别，名称不可修改' });
      return;
    }
    if (list.some((item, i) => item.id === name && i !== index)) {
      this.setData({ editorError: '该类别已存在' });
      return;
    }
    const item = {
      id: name,
      icon: this.data.draftIcon || '⊙',
      color: this.data.draftColor || this.data.typeColor,
      builtin: name === '其他' || (index >= 0 && !!list[index].builtin)
    };
    if (index >= 0) list[index] = item;
    else list.push(item);
    this.setData({ showEditor: false, editorError: '', categories: list });
    this._save(list, '已保存');
  },

  onDeleteCategory() {
    const index = this.data.editingIndex;
    const item = (this.data.categories || [])[index];
    if (!item || item.builtin) return;
    wx.showModal({
      title: '删除类别',
      content: '删除「' + item.id + '」后，已有流水仍会保留原分类名。',
      confirmColor: '#e5484d',
      success: res => {
        if (!res.confirm) return;
        const list = (this.data.categories || []).slice();
        list.splice(index, 1);
        this.setData({ showEditor: false, categories: list });
        this._save(list, '已删除');
      }
    });
  }
});
