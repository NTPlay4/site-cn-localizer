const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');
const files = [
  'src/core/namespace.js',
  'src/core/storage.js',
  'src/locales/shared.js',
  'src/locales/civitai.js',
  'src/locales/civitai-ui.js',
  'src/locales/civitai-ui2.js',
  'src/locales/civitai-ui3.js',
  'src/locales/nexusmods.js',
  'src/locales/bindings.js',
  'src/core/matcher.js',
  'src/core/dictionary.js',
];

const sandbox = { window: {}, chrome: {}, URL: URL, console: console };
vm.createContext(sandbox);
files.forEach(function (file) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file });
});

const S = sandbox.window.SiteCN;

function matchSimple(el, selector) {
  let s = selector.trim();
  if (!s) return false;
  if (/\s/.test(s.replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"/g, ''))) return false;
  const tag = /^([a-z][a-z0-9]*)/i.exec(s);
  if (tag) {
    if (el.tagName !== tag[1].toUpperCase()) return false;
    s = s.slice(tag[0].length);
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
  return !!tag || attrs > 0;
}

function makeEl(tag, attrs) {
  return {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    attrs: attrs || {},
    getAttribute: function (name) {
      return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
    },
    setAttribute: function (name, value) { this.attrs[name] = value; },
    closest: function (selector) {
      const parts = String(selector).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      for (let i = 0; i < parts.length; i++) if (matchSimple(this, parts[i])) return this;
      return null;
    },
  };
}

assert.strictEqual(S.match('https://civitai.red/').pageType, 'home');
assert.strictEqual(S.match('https://civitai.red/models/12345').pageType, 'modelDetail');
assert.strictEqual(S.match('https://civitai.red/search?query=lora').pageType, 'search');
assert.strictEqual(S.match('https://civitai.red/videos').pageType, 'videos');
assert.strictEqual(S.match('https://civitai.red/leaderboard/overall').pageType, 'leaderboard');
assert.strictEqual(S.match('https://civitai.red/3d-models').pageType, 'models3d');
assert.strictEqual(S.match('https://www.nexusmods.com/mods/skyrimspecialedition/12345').pageType, 'modDetail');
assert.strictEqual(S.match('https://www.nexusmods.com/mods/skyrimspecialedition').pageType, 'gameMods');
assert.strictEqual(S.match('https://example.com/').site, null);

const ctx = S.match('https://civitai.red/models/12345');
const dict = S.buildDictionary(ctx, { Download: '自定义下载' }, ['#my-bio']);

assert.strictEqual(S.lookup('Download', dict), '自定义下载');
assert.strictEqual(S.lookup('  download  ', dict), '自定义下载');
assert.strictEqual(S.lookup('Page 2 of 9', dict), '第 2 页，共 9 页');
assert.strictEqual(S.lookup('这是中文', dict), null);
assert.strictEqual(S.lookup('Completely unknown text', dict), null);
assert.strictEqual(dict.attributes['Search models'], '搜索模型');
assert.ok(dict.ignore.indexOf('[class*="comment"]') !== -1);
assert.ok(dict.ignore.indexOf('#my-bio') !== -1);

const imagesDict = S.buildDictionary(S.match('https://civitai.red/images'), {}, []);
assert.strictEqual(S.lookup('Search images...', imagesDict), '搜索图片...');
assert.strictEqual(S.lookup('Copy generation data', imagesDict), '复制生成信息');
assert.strictEqual(S.lookup('12 views', imagesDict), '12 次浏览');
assert.strictEqual(imagesDict.inline['Prompt'], '提示词');

const homeDict = S.buildDictionary(S.match('https://civitai.red/'), {}, []);
assert.strictEqual(S.lookup('Featured Images', homeDict), '精选图片');
assert.strictEqual(S.lookup('Top Creators', homeDict), '顶尖创作者');
assert.strictEqual(S.lookup('Search category', dict), '搜索分类');
assert.strictEqual(S.lookup('Notifications', dict), '通知');
assert.strictEqual(S.lookup('Members get 2x', dict), '会员享 2 倍');
assert.strictEqual(S.lookup('Holiday Tree Farm', dict), '圣诞树农场');
assert.strictEqual(dict.attributes['More create options'], '更多创作选项');
// 采集表 (2) 新增词条与按钮中英混杂修复
assert.strictEqual(S.lookup('to collection', dict), '到合集');
assert.strictEqual(S.lookup('Save image', dict), '保存图片');
assert.strictEqual(S.lookup('Add to wishlist', dict), '加入愿望单');
assert.strictEqual(S.lookup('Unfollow', dict), '取消关注');
assert.strictEqual(S.lookup('What\'s a remix gallery?', dict), '什么是二次创作画廊？');
// 用户名 / 模型名 / 文件名不应被翻译
assert.strictEqual(S.lookup('ntplay4', dict), null);
assert.strictEqual(S.lookup('UnrealVision_00015.png', dict), null);
assert.strictEqual(S.lookup('Anima LoRA 38 (krkrl)', dict), null);

const nexusDict = S.buildDictionary(S.match('https://www.nexusmods.com/mods/skyrimspecialedition/12345'), {}, []);
assert.strictEqual(S.lookup('Endorse this mod', nexusDict), '为这个模组点赞');
assert.strictEqual(S.lookup('5 endorsements', nexusDict), '5 次点赞');

// 元素绑定：短词、标签词只在匹配的元素/容器内翻译，普通正文中的同名英文不翻译
const buttonEl = makeEl('button');
const plainEl = makeEl('div', { class: 'plain-text' });
const badgeEl = makeEl('span', { class: 'm_5add502a mantine-Badge-label' });

assert.strictEqual(S.lookup('Download', homeDict, true, buttonEl), '下载');
assert.strictEqual(S.lookup('Download', homeDict, true, plainEl), null, '普通正文中的单词不应被全局翻译');
assert.strictEqual(S.lookup('Download', homeDict), '下载', '无元素上下文的查词仍可读取词条');
assert.strictEqual(S.lookup('cat', dict, true, badgeEl), '猫');
assert.strictEqual(S.lookup('cat', dict, true, buttonEl), '猫');
assert.strictEqual(S.lookup('cat', dict, true, plainEl), null, '内容标签不应在普通正文中翻译');
assert.strictEqual(S.lookup('cat', dict), '猫', '无元素上下文时仍可读取绑定词条');
assert.strictEqual(S.lookup('Free', dict, true, plainEl), null);
assert.strictEqual(S.lookup('Free', dict, true, buttonEl), '免费');

assert.strictEqual(S.lookup('8m 30s', dict), '8 分 30 秒');
// 第三批 CSV：界面短语与动态状态/计数/署名规则
assert.strictEqual(S.lookup('Suggested Resources', dict), '推荐资源');
assert.strictEqual(S.lookup('Edit image', dict), '编辑图片');
assert.strictEqual(S.lookup('Reorder hubs', dict), '调整枢纽顺序');
assert.strictEqual(S.lookup('Show images', dict), '显示图片');
assert.strictEqual(S.lookup('Hubs | Civitai', dict), '枢纽 | Civitai');
assert.strictEqual(S.lookup('Article share links per hour', dict), '每小时文章分享链接');
assert.strictEqual(S.lookup('a month ago', dict), '1 个月前');
assert.strictEqual(S.lookup('17 hours', dict), '17 小时');
assert.strictEqual(S.lookup('24 / page', dict), '每页 24 条');
assert.strictEqual(S.lookup('Beacon: Unlocks at 40,000 Creator Score', dict), 'Beacon：达到 40,000 创作者积分解锁');
assert.strictEqual(S.lookup('Flame: Earned before launch', dict), 'Flame：上线前已获得');
assert.strictEqual(S.lookup('Image posted by ntplay4', dict), '图片由 ntplay4 发布');
assert.strictEqual(S.lookup('Read review by someuser', dict), '阅读 someuser 的评价');
assert.strictEqual(S.lookup('All proceeds go to @Yibania10', dict), '全部收益归 @Yibania10');
assert.strictEqual(S.lookup('Followers (22)', dict), '粉丝（22）');
assert.strictEqual(S.lookup('Following (165)', dict), '正在关注（165）');
assert.strictEqual(S.lookup('Reached 1,000 followers.', dict), '达到 1,000 位粉丝。');
assert.strictEqual(S.lookup('Hidden (31)', dict), '已隐藏（31）');
assert.strictEqual(S.lookup('Common 50%', dict), '普通 50%');
assert.strictEqual(S.lookup('Hash', dict, true, plainEl), '哈希', '生成元数据技术词保持全局生效');
// 提示词标签与商店装饰名只绑定在标签/徽章/按钮/选项等界面控件内
assert.strictEqual(S.lookup('long sleeves', dict, true, badgeEl), '长袖');
assert.strictEqual(S.lookup('long sleeves', dict, true, plainEl), null, '提示词标签不应在普通正文中翻译');
assert.strictEqual(S.lookup('blush', dict, true, badgeEl), '脸红');
assert.strictEqual(S.lookup('blush', dict, true, plainEl), null);
assert.strictEqual(S.lookup('Cinematic Shot ✨', dict, true, buttonEl), '电影感镜头 ✨');
assert.strictEqual(S.lookup('Cinematic Shot ✨', dict, true, plainEl), null);
assert.strictEqual(S.lookup('Amethyst Gem', dict, true, buttonEl), '紫水晶宝石');
assert.strictEqual(S.lookup('Amethyst Gem', dict, true, plainEl), null);
assert.strictEqual(S.lookup('Buy Amethyst Gem', dict, true, plainEl), '购买紫水晶宝石');
assert.strictEqual(S.lookup('Buy CivBot Bauble', dict, true, plainEl), '购买 CivBot 球饰');
assert.strictEqual(S.lookup('Black Twintails', dict, true, buttonEl), '黑色双马尾');
// 歌曲名、模型名等用户内容与露骨性相关标签不收录、不翻译
assert.strictEqual(S.lookup('Chasing the Afterglow', dict), null);
assert.strictEqual(S.lookup('Against All Odds I Fucked Up Again', dict), null);
assert.strictEqual(S.lookup('Tamamo no mae (Fate Grand Order)', dict), null);
assert.strictEqual(S.lookup('paizuri', dict, true, badgeEl), null);

// 高优先级自定义全局词条可覆盖内置绑定词条
const customFreeDict = S.buildDictionary(ctx, { Free: '自定义免费' }, [], null);
assert.strictEqual(S.lookup('Free', customFreeDict, true, plainEl), '自定义免费');
assert.strictEqual(S.lookup('Free', customFreeDict, true, buttonEl), '自定义免费');

// 自定义 bindings：文本/属性/正则都只在选择器匹配时生效
const customBound = S.parseCustomDict(JSON.stringify({
  bindings: [{
    selector: 'button',
    dictionary: { Download: '按钮下载', 'Fresh action': '新操作' },
    attributes: { 'Search models': '按钮搜索' },
    regex: [{ pattern: 'Item (\\d+)', replacement: '项目 $1' }],
  }],
}));
const boundDict = S.buildDictionary(ctx, customBound, [], null);
assert.strictEqual(S.lookup('Download', boundDict, true, buttonEl), '按钮下载');
assert.strictEqual(S.lookup('Download', boundDict, true, plainEl), null);
assert.strictEqual(S.lookup('Fresh action', boundDict, true, buttonEl), '新操作');
assert.strictEqual(S.lookup('Fresh action', boundDict, true, plainEl), null);
assert.strictEqual(S.lookup('Item 3', boundDict, true, buttonEl), '项目 3');
assert.strictEqual(S.lookup('Item 3', boundDict, true, plainEl), null);
assert.strictEqual(S.lookupAttribute('Search models', boundDict, buttonEl), '按钮搜索');
assert.strictEqual(S.lookupAttribute('Search models', boundDict, plainEl), null);
assert.strictEqual(S.lookupAttribute('Search models', dict, plainEl), '搜索模型', '全局属性词条保持生效');

// 无效选择器不应抛错
const brokenEl = { closest: function () { throw new Error('bad selector'); } };
assert.strictEqual(S.lookup('Download', homeDict, true, brokenEl), null);

// 是否已在词库（含绑定词条与正则命中）
assert.strictEqual(S.hasDictionaryEntry('Download', dict), true);
assert.strictEqual(S.hasDictionaryEntry('cat', dict), true);
assert.strictEqual(S.hasDictionaryEntry('Notifications', dict), true);
assert.strictEqual(S.hasDictionaryEntry('12 views', dict), true);
assert.strictEqual(S.hasDictionaryEntry('Fresh action', boundDict), true);
assert.strictEqual(S.hasDictionaryEntry('Item 3', boundDict), true);
assert.strictEqual(S.hasDictionaryEntry('Completely unknown text', dict), false);

// 自定义词库校验与计数
assert.throws(function () { S.parseCustomDict('{ "Bad": 1 }'); }, /译文必须是字符串/);
assert.throws(function () { S.parseCustomDict('{ "bindings": "nope" }'); }, /bindings/);
assert.strictEqual(Object.keys(S.parseCustomDict('{ "bindings": [] }')).length, 0);
assert.strictEqual(
  S.countDictEntries({ Download: '下载', bindings: [{ selector: 'button', dictionary: { Free: '免费', Paid: '付费' } }] }),
  3
);

console.log('core tests passed');
