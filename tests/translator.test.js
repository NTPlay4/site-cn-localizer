const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');

function matchCompound(el, selector) {
  let s = selector.trim();
  if (!s) return false;
  // 轻量 DOM 桩不解析后代选择器，只处理本测试需要的复合选择器
  if (/\s/.test(s.replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"/g, ''))) return false;
  const tagMatch = /^([a-z][a-z0-9]*)/i.exec(s);
  if (tagMatch) {
    if (el.tagName !== tagMatch[1].toUpperCase()) return false;
    s = s.slice(tagMatch[0].length);
  }
  const re = /\[([^\]]+)\]/g;
  let m;
  let attrs = 0;
  while ((m = re.exec(s))) {
    attrs++;
    const body = m[1].trim();
    let mm = /^([\w-]+)\*="([^"]*)"$/.exec(body);
    if (mm) {
      if (String(el.getAttribute(mm[1]) || '').indexOf(mm[2]) === -1) return false;
      continue;
    }
    mm = /^([\w-]+)="([^"]*)"$/.exec(body);
    if (mm) {
      if (el.getAttribute(mm[1]) !== mm[2]) return false;
      continue;
    }
    mm = /^([\w-]+)$/.exec(body);
    if (mm) {
      if (el.getAttribute(mm[1]) === null) return false;
      continue;
    }
    return false;
  }
  if (s.replace(/\[[^\]]*\]/g, '').trim()) return false;
  return !!tagMatch || attrs > 0;
}

function makeElement(tag, attrs, children) {
  const el = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    nodeValue: null,
    attrs: attrs || {},
    children: children || [],
    parentElement: null,
    getAttribute: function (name) {
      return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
    },
    setAttribute: function (name, value) { this.attrs[name] = value; },
    closest: function (selector) {
      const parts = String(selector).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      let current = this;
      while (current) {
        for (let i = 0; i < parts.length; i++) {
          if (matchCompound(current, parts[i])) return current;
        }
        current = current.parentElement;
      }
      return null;
    },
    querySelectorAll: function () {
      const out = [];
      const visit = function (node) {
        node.children.forEach(function (child) {
          if (child.nodeType === 1) out.push(child);
          visit(child);
        });
      };
      visit(this);
      return out;
    },
  };
  el.children.forEach(function (child) { child.parentElement = el; });
  return el;
}

function makeText(value) {
  return { nodeType: 3, nodeValue: value, parentElement: null, children: [] };
}

const navText = makeText('Download');
const navButton = makeElement('button', {}, [navText]);
const searchInput = makeElement('input', { placeholder: 'Search models' });
const commentText = makeText('Download');
const ignoredBox = makeElement('div', { class: 'comment-body' }, [commentText]);
const promptText = makeText('Prompt');
const userText = makeText('User written text');
const metaBox = makeElement('div', { class: 'markdown-body' }, [promptText, userText]);
const plainFreeText = makeText('Free');
const plainCatText = makeText('cat');
const plainBox = makeElement('div', { class: 'plain-text' }, [plainFreeText, plainCatText]);
const tagCatText = makeText('cat');
const tagButton = makeElement('button', {}, [tagCatText]);
const pageRoot = makeElement('body', {}, [navButton, searchInput, ignoredBox, metaBox, plainBox, tagButton]);

const documentStub = {
  readyState: 'complete',
  title: 'Models',
  documentElement: pageRoot,
  addEventListener: function () {},
  createTreeWalker: function (node, what, filter) {
    const nodes = [];
    const collect = function (current) {
      if (current.nodeType === 3) nodes.push(current);
      current.children.forEach(collect);
    };
    collect(node);
    let index = -1;
    return {
      nextNode: function () {
        index++;
        while (index < nodes.length) {
          const candidate = nodes[index];
          if (filter.acceptNode(candidate) === 1) return candidate;
          index++;
        }
        return null;
      },
    };
  },
};

function linkDoc(node) {
  node.ownerDocument = documentStub;
  (node.children || []).forEach(linkDoc);
}
linkDoc(pageRoot);

const sandbox = {
  window: {},
  chrome: {},
  URL: URL,
  console: console,
  location: { href: 'https://civitai.red/models/12345' },
  document: documentStub,
  NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 },
  MutationObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
  queueMicrotask: queueMicrotask,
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
  'src/core/link-drag.js',
  'src/core/translator.js',
].forEach(function (file) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file });
});

const S = sandbox.window.SiteCN;
const ctx = S.match('https://civitai.red/models/12345');
const translator = new S.Translator(ctx, S.buildDictionary(ctx, {}, []));
translator.run();

assert.strictEqual(navText.nodeValue, '下载');
assert.strictEqual(searchInput.getAttribute('placeholder'), '搜索模型');
assert.strictEqual(commentText.nodeValue, 'Download');
assert.strictEqual(promptText.nodeValue, '提示词');
assert.strictEqual(documentStub.title, '模型');
// 元素绑定：界面控件内的短词/标签词正常翻译，普通正文/用户内容里的同名英文保持原样
assert.strictEqual(plainFreeText.nodeValue, 'Free');
assert.strictEqual(plainCatText.nodeValue, 'cat');
assert.strictEqual(tagCatText.nodeValue, '猫');
assert.strictEqual(translator.count >= 2, true);

// 关闭汉化后恢复原文
translator.restore();
assert.strictEqual(navText.nodeValue, 'Download');
assert.strictEqual(searchInput.getAttribute('placeholder'), 'Search models');
assert.strictEqual(promptText.nodeValue, 'Prompt');
assert.strictEqual(tagCatText.nodeValue, 'cat');
assert.strictEqual(documentStub.title, 'Models');
assert.strictEqual(translator.count, 0);

// 重新翻译仍生效，且普通正文中的同名英文仍不会被误翻译
translator.run();
assert.strictEqual(navText.nodeValue, '下载');
assert.strictEqual(tagCatText.nodeValue, '猫');
assert.strictEqual(plainFreeText.nodeValue, 'Free');
assert.strictEqual(plainCatText.nodeValue, 'cat');

// SPA 站内跳转后重新匹配页面类型并重建词典
sandbox.location.href = 'https://civitai.red/images';
translator.checkRoute();
assert.strictEqual(translator.ctx.pageType, 'images');
assert.strictEqual(S.lookup('Upload Image', translator.dict), '上传图片');

// 防止二次翻译：已产出的译文不会被再次当作原文翻译，也不会作为新原文上报给采集模块
const zedText = makeText('Zed');
const zedButton = makeElement('button', {}, [zedText]);
const clonedText = makeText('Qux');
const clonedButton = makeElement('button', {}, [clonedText]);
const attrInput = makeElement('input', { placeholder: 'Zed' });
pageRoot.children.push(attrInput, zedButton, clonedButton);
[attrInput, zedButton, clonedButton].forEach(function (el) {
  el.parentElement = pageRoot;
  linkDoc(el);
});

const custom = { Zed: 'Qux', Qux: 'Quux' };
const pTranslator = new S.Translator(ctx, S.buildDictionary(ctx, custom, []));
pTranslator.customDict = custom;
const seen = [];
pTranslator.onSource = function (text, kind) { seen.push({ text: text, kind: kind }); };
pTranslator.run();

assert.strictEqual(attrInput.getAttribute('placeholder'), 'Qux');
assert.strictEqual(zedText.nodeValue, 'Qux');
assert.strictEqual(clonedText.nodeValue, 'Qux', '已产出的译文不应再被翻译成下一层');
assert.strictEqual(pTranslator.isTranslatedText(zedText), true);
assert.strictEqual(pTranslator.isTranslatedAttr(attrInput, 'placeholder'), true);
assert.ok(seen.some(function (item) { return item.text === 'Zed'; }), '原文应上报给采集模块');
assert.ok(seen.some(function (item) { return item.text === 'Zed' && item.kind === 'attr'; }), '属性原文应带 attr 来源');
assert.strictEqual(seen.some(function (item) { return item.text === 'Qux'; }), false, '译文不应作为原文上报');
assert.strictEqual(seen.some(function (item) { return item.text === 'Download'; }), false, '忽略区域不应上报为原文');

const firstCount = pTranslator.count;
pTranslator.run();
assert.strictEqual(attrInput.getAttribute('placeholder'), 'Qux');
assert.strictEqual(zedText.nodeValue, 'Qux');
assert.strictEqual(clonedText.nodeValue, 'Qux');
assert.strictEqual(pTranslator.count, firstCount, '重复运行不应产生新的二次翻译');

pTranslator.restore();
assert.strictEqual(attrInput.getAttribute('placeholder'), 'Zed');
assert.strictEqual(zedText.nodeValue, 'Zed');
assert.strictEqual(clonedText.nodeValue, 'Qux');
assert.strictEqual(pTranslator.count, 0);

pTranslator.run();
assert.strictEqual(attrInput.getAttribute('placeholder'), 'Qux');
assert.strictEqual(zedText.nodeValue, 'Qux');
assert.strictEqual(clonedText.nodeValue, 'Qux');

// civitai 图片卡片：链接内的图片不可拖拽，外层链接可拖拽；非链接图片不受影响
const cardImg = makeElement('img', { src: 'https://image.civitai.com/card.jpeg' });
const cardLink = makeElement('a', { href: '/images/152170130' }, [cardImg]);
const plainImg = makeElement('img', { src: 'https://image.civitai.com/plain.jpeg' });
pageRoot.children.push(cardLink, plainImg);
[cardLink, plainImg].forEach(function (el) {
  el.parentElement = pageRoot;
  linkDoc(el);
});
const linkFix = new S.LinkDragFix(S.match('https://civitai.red/images'));
linkFix.start();
assert.strictEqual(cardImg.getAttribute('draggable'), 'false', '链接内图片应设为不可拖拽');
assert.strictEqual(cardLink.getAttribute('draggable'), 'true', '外层链接应可拖拽');
assert.strictEqual(plainImg.getAttribute('draggable'), null, '非链接图片不应被改动');
const nexusLinkFix = new S.LinkDragFix(S.match('https://www.nexusmods.com/mods/skyrimspecialedition/12345'));
nexusLinkFix.start();
assert.strictEqual(plainImg.getAttribute('draggable'), null, '非 civitai 站点不应启用');

console.log('translator tests passed');
