const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');

function makeElement(tag, attrs, children) {
  const el = {
    nodeType: 1, tagName: tag.toUpperCase(), nodeValue: null,
    attrs: attrs || {}, children: children || [], parentElement: null,
    getAttribute: function (name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; },
    setAttribute: function (name, value) { this.attrs[name] = value; },
    closest: function (selector) {
      let current = this;
      while (current) {
        if (/^[a-z]+$/i.test(selector) && current.tagName === selector.toUpperCase()) return current;
        const m = /^\[(class|id)\*="(.+)"\]$/.exec(selector);
        if (m && String(current.attrs[m[1]] || '').indexOf(m[2]) !== -1) return current;
        current = current.parentElement;
      }
      return null;
    },
    querySelectorAll: function () {
      const out = [];
      const visit = (node) => node.children.forEach((c) => { if (c.nodeType === 1) out.push(c); visit(c); });
      visit(this);
      return out;
    },
  };
  el.children.forEach((c) => { c.parentElement = el; });
  return el;
}
function makeText(value) { return { nodeType: 3, nodeValue: value, parentElement: null, children: [] }; }

const navText = makeText('Download');
const unknownText = makeText('Workspace overview');
const cnText = makeText('这是中文');
const numText = makeText('12345');
const searchInput = makeElement('input', { placeholder: 'Search models' });
const notificationsButton = makeElement('button', { 'aria-label': 'Notifications' });
const ignored = makeElement('div', { class: 'comment-body' }, [makeText('Comment text here')]);
const rootEl = makeElement('body', {}, [navText, unknownText, cnText, numText, searchInput, notificationsButton, ignored]);

const docStub = {
  readyState: 'complete', documentElement: rootEl,
  createTreeWalker: function (node, what, filter) {
    const nodes = [];
    const collect = (cur) => { if (cur.nodeType === 3) nodes.push(cur); cur.children.forEach(collect); };
    collect(node);
    let i = -1;
    return { nextNode: () => { i++; while (i < nodes.length) { if (!filter || filter.acceptNode(nodes[i]) === 1) return nodes[i]; i++; } return null; } };
  },
};
function linkDoc(node) {
  node.ownerDocument = docStub;
  (node.children || []).forEach(linkDoc);
}
linkDoc(rootEl);

const storageData = {};
const sandbox = {
  window: {}, URL: URL, console: console, document: docStub,
  location: { href: 'https://civitai.red/models/123' },
  NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
  setTimeout: setTimeout, clearTimeout: clearTimeout,
  chrome: {
    storage: { local: {
      get: function (defaults, cb) { cb(Object.assign({}, defaults, storageData)); },
      set: function (patch, cb) { Object.assign(storageData, patch); if (cb) cb(); },
    } },
  },
};
vm.createContext(sandbox);
[
  'src/core/namespace.js',
  'src/locales/shared.js',
  'src/locales/civitai.js',
  'src/locales/civitai-ui.js',
  'src/locales/civitai-ui2.js',
  'src/locales/civitai-ui3.js',
  'src/locales/bindings.js',
  'src/core/matcher.js',
  'src/core/dictionary.js',
  'src/core/collector.js',
].forEach((file) => vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file }));

const S = sandbox.window.SiteCN;
const ctx = S.match('https://civitai.red/models/123');
const dict = S.buildDictionary(ctx, {}, []);
const collector = new S.Collector(ctx, dict);

(async function () {
  await collector.load();
  assert.strictEqual(collector.skipKnown, true, '默认开启跳过词库已有词条');

  // 默认开启：词库已有词条（含元素绑定与正则命中）不再采集，未知界面文案仍可采集
  collector.scan();
  let store = collector.store;
  assert.ok(store['workspace overview'], '应采集词库中不存在的界面文本');
  assert.strictEqual(store['download'], undefined, '词库已有词条不应再采集');
  assert.strictEqual(store['search models'], undefined, '词库已有属性词条不应再采集');
  assert.strictEqual(store['notifications'], undefined, '词库已有属性词条不应再采集');
  assert.strictEqual(store['这是中文'], undefined, '不应采集中文');
  assert.strictEqual(store['12345'], undefined, '不应采集纯数字');
  assert.strictEqual(store['comment text here'], undefined, '不应采集忽略区域文本');
  assert.strictEqual(store['workspace overview'].translation, '', '译文默认空');
  assert.strictEqual(store['workspace overview'].count, 1);

  // 关闭勾选开关：词库已有词条恢复采集，且按已知界面文案绕过噪声过滤
  collector.skipKnown = false;
  collector.store = {};
  collector.scan();
  store = collector.store;
  assert.ok(store['download'], '关闭后应采集词库已有词条');
  assert.ok(store['search models'], '关闭后应采集词库已有属性词条');
  assert.ok(store['notifications'], '关闭后应采集词库已有属性词条');
  assert.strictEqual(store['notifications'].source, 'attr');
  assert.strictEqual(store['notifications'].count, 1);
  assert.strictEqual(store['这是中文'], undefined, '关闭跳过开关仍不应采集中文');
  assert.strictEqual(store['comment text here'], undefined, '关闭跳过开关仍不应采集忽略区域');

  // add 直接过滤：默认跳过，关闭开关后允许
  collector.skipKnown = true;
  collector.store = {};
  collector.add('Notifications', 'text');
  collector.add('Workspace overview', 'text');
  assert.strictEqual(collector.store['notifications'], undefined);
  assert.ok(collector.store['workspace overview']);
  collector.skipKnown = false;
  collector.add('Notifications', 'text');
  assert.ok(collector.store['notifications'], '关闭开关后已知词条可直接采集');

  // 开关关闭时，已知词条绕过噪声过滤；未知噪声仍应被过滤
  collector.store = {};
  collector.add('ntplay4', 'text');
  collector.add('RisingV', 'text');
  collector.add('tehalex86', 'text');
  collector.add("ntplay4's Avatar", 'attr');
  collector.add('UnrealVision_00015.png', 'text');
  collector.add('Anima LoRA 38 (krkrl)', 'text');
  collector.add('euler_ancestral', 'text');
  collector.add('Adobe Photoshop', 'text');
  assert.strictEqual(Object.keys(collector.store).length, 0, '噪声不应被采集');
  collector.add('Notifications', 'attr');
  collector.add('Search category', 'attr');
  assert.strictEqual(Object.keys(collector.store).length, 2, '已知界面文案应可采集');

  // 元素绑定词条、标签词、正则命中文本都算“已在词库”
  collector.skipKnown = true;
  collector.store = {};
  collector.add('cat', 'text');
  collector.add('Free', 'text');
  collector.add('to collection', 'text');
  collector.add('12 views', 'text');
  assert.strictEqual(Object.keys(collector.store).length, 0, '绑定词条/正则命中词条应被跳过');

  // 汉化器写出的译文即使不含中文，也不应被采集（不把译文当新原文）
  collector.store = {};
  const translatedNode = makeText('Rendered notice');
  const translatedAttrEl = makeElement('input', { placeholder: 'Rendered search' });
  collector.translator = {
    isTranslatedText: (node) => node === translatedNode,
    isTranslatedAttr: (el, name) => el === translatedAttrEl && name === 'placeholder',
  };
  collector.collectText(translatedNode);
  collector.collectElement(translatedAttrEl);
  assert.strictEqual(Object.keys(collector.store).length, 0, '汉化器写出的译文不应被采集');
  collector.translator = null;
  collector.collectText(translatedNode);
  collector.collectElement(translatedAttrEl);
  assert.ok(collector.store['rendered notice'], '普通英文节点仍可采集');
  assert.ok(collector.store['rendered search'], '普通英文属性仍可采集');

  // 关闭自动采集后不再写入
  collector.enabled = false;
  collector.store = {};
  collector.add('Workspace overview', 'text');
  assert.strictEqual(Object.keys(collector.store).length, 0);

  // load 完成前由翻译回调写入的条目不应被持久化数据覆盖
  const raceCollector = new S.Collector(ctx, dict);
  raceCollector.add('Workspace overview', 'text');
  storageData[S.COLLECTOR_STORE_KEY] = {
    'workspace overview': { text: 'Workspace overview', count: 2, sites: ['nexusmods'], pageTypes: ['modSearch'], source: 'text', translation: '已有译文' },
    'old label': { text: 'Old label', count: 1, sites: ['civitai'], pageTypes: ['home'], source: 'text', translation: '' },
  };
  await raceCollector.load();
  assert.strictEqual(raceCollector.store['workspace overview'].count, 3);
  assert.deepStrictEqual(Array.from(raceCollector.store['workspace overview'].sites).sort(), ['civitai', 'nexusmods']);
  assert.strictEqual(raceCollector.store['workspace overview'].translation, '已有译文');
  assert.ok(raceCollector.store['old label'], '已持久化的旧采集记录应保留');

  console.log('collector tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
