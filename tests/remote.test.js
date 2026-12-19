const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');
const sandbox = { window: {}, chrome: {}, URL: URL, console: console };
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
  'src/core/remote.js',
].forEach((f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f }));

const S = sandbox.window.SiteCN;

// 扁平格式
const flat = S.parseRemoteDict(JSON.stringify({ 'Save image to collection': '保存图片到合集', 'Preview': '预览' }));
assert.strictEqual(flat.dictionary['Save image to collection'], '保存图片到合集');
assert.strictEqual(flat.dictionary['Preview'], '预览');
assert.strictEqual(flat.bindings.length, 0);

// 带版本包装格式（含元素绑定）
const wrapped = S.parseRemoteDict(JSON.stringify({
  version: '2026-12-19',
  dictionary: { 'Add to wishlist': '加入愿望单' },
  attributes: { 'Song options': '歌曲选项' },
  regex: [{ pattern: '(\\d+) plays', replacement: '$1 次播放' }],
  bindings: [{
    selector: 'button, [role="button"]',
    dictionary: { 'Quick save': '快速保存' },
    attributes: { 'Quick options': '快捷选项' },
    regex: [{ pattern: 'Badge (\\d+)', replacement: '徽章 $1' }],
  }],
}));
assert.strictEqual(wrapped.version, '2026-12-19');
assert.strictEqual(wrapped.dictionary['Add to wishlist'], '加入愿望单');
assert.strictEqual(wrapped.attributes['Song options'], '歌曲选项');
assert.strictEqual(wrapped.regex.length, 1);
assert.strictEqual(wrapped.bindings.length, 1);
assert.strictEqual(wrapped.bindings[0].selector, 'button, [role="button"]');
assert.strictEqual(wrapped.bindings[0].dictionary['Quick save'], '快速保存');
assert.strictEqual(wrapped.bindings[0].attributes['Quick options'], '快捷选项');
assert.strictEqual(wrapped.bindings[0].regex.length, 1);

// bindings 也支持对象格式（选择器 -> 词条映射）
const objectBindings = S.parseRemoteDict({
  dictionary: {},
  bindings: { 'button': { 'Free': '免费' } },
});
assert.strictEqual(objectBindings.bindings.length, 1);
assert.strictEqual(objectBindings.bindings[0].selector, 'button');
assert.strictEqual(objectBindings.bindings[0].dictionary['Free'], '免费');

// 非法值过滤
const dirty = S.parseRemoteDict(JSON.stringify({ 'Good': '好', 'Bad': 123, '': '空键' }));
assert.strictEqual(dirty.dictionary['Good'], '好');
assert.strictEqual(dirty.dictionary['Bad'], undefined);
assert.strictEqual(dirty.dictionary[''], undefined);

// 合并进词典：远程词条生效，自定义词条优先级更高
const ctx = S.match('https://civitai.red/');
const merged = S.buildDictionary(ctx, { 'Preview': '自定义预览' }, [], wrapped);
assert.strictEqual(S.lookup('Add to wishlist', merged), '加入愿望单');
assert.strictEqual(S.lookup('Preview', merged), '自定义预览');
assert.strictEqual(merged.attributes['Song options'], '歌曲选项');

// 远程元素绑定只在匹配元素内生效
const buttonStub = { closest: (selector) => (selector.indexOf('button') !== -1 ? {} : null) };
const plainStub = { closest: () => null };
assert.strictEqual(S.lookup('Quick save', merged, true, buttonStub), '快速保存');
assert.strictEqual(S.lookup('Quick save', merged, true, plainStub), null);
assert.strictEqual(S.lookup('Quick save', merged), '快速保存');
assert.strictEqual(S.lookupAttribute('Quick options', merged, buttonStub), '快捷选项');
assert.strictEqual(S.lookupAttribute('Quick options', merged, plainStub), null);
assert.strictEqual(S.lookup('Badge 2', merged, true, buttonStub), '徽章 2');
assert.strictEqual(S.lookup('Badge 2', merged, true, plainStub), null);

console.log('remote tests passed');
