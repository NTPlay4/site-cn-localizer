# 站点汉化助手 · Civitai / Nexus Mods

参考 [setube/github-chinese](https://github.com/setube/github-chinese) 的翻译逻辑制作的浏览器扩展，把 `civitai.red` 与 `www.nexusmods.com` 的**界面主要功能文案**翻译为简体中文。

## 实现思路

沿用原插件的核心链路：

```text
后台初始化 → 内容脚本按 URL 识别站点与页面类型
          → 合并词典（自定义 → 页面级 → 全局 → 正则）
          → 遍历 DOM + MutationObserver 监听渲染
          → 只写回文本节点与 aria-label / placeholder / title 属性
```

- 不新增、删除、替换 DOM 节点，避免破坏站点的前端框架渲染。
- civitai.red 图片卡片：把链接内的 `<img>` 设为不可拖拽、外层 `<a href>` 设为可拖拽，可直接把图片拖到标签栏或新窗口打开；仅在该站启用，并随动态插入的节点自动生效。
- civitai.red 广告位（`.ad-rXX` 系列，含配套关闭按钮）：通过 `src/civitai.css` 按外层容器 class 前缀整体隐藏，不依赖广告内部内容。
- 元素绑定词库：容易与用户内容重名的短词和标签词（如 `Free`、`Model`、`Pop`、`cat`）绑定到按钮、链接导航、标签页、菜单、徽章、选项等界面元素，只在其选择器匹配的元素/容器内翻译，普通正文里的同名英文保持原样。
- 防二次翻译：记录已写出的译文并跳过自身产生的 DOM 变更；译文不会再次作为原文查词，也不会被采集模块当作新原文。
- 页面框架把英文写回后，变动监听会重新翻译。
- 评论区、描述正文、代码块等用户内容在忽略区域内，不参与翻译。
- 已经是中文的文本会跳过，不会重复翻译。
- 站内跳转（SPA 路由切换）后自动重新识别页面类型，页面级词条持续生效。
- 关闭汉化时会还原已替换的原文；重新开启或点「重新翻译」时再替换。
- 支持 Shadow DOM 内的界面文本；批量变动去重，避免无意义的重复扫描。

## 采集对照表（自动抓取文本）

插件新增独立采集模块：浏览目标站点时，**自动把看到的英文界面文本抓下来**（翻译前的原文），存到扩展本地，供后期整理汉化词条。

- 采集范围：文本节点与 `aria-label` / `placeholder` / `title`；自动跳过中文、纯数字、链接、评论/描述等忽略区域；只记录翻译前的原文，汉化器写出的译文不会被再次采集。
- 默认跳过词库已有词条（全局/页面/CDN/自定义/元素绑定词条，以及正则命中的文本）。弹窗里新增「跳过词库已有词条」勾选开关；关闭后词库已有词条也会重新采集，并按已知界面文案绕过噪声过滤。
- 内置噪声过滤：用户名（如 `ntplay4`、`tehalex86`、驼峰 ID）、模型名（含 `LoRA` / `Style` / 版本号 / 方括号）、文件名、采样器名、品牌名、提示词片段等用户内容会被自动排除，只保留界面文案。
- 已把 `civitai.red` 实际页面采集到与后续整理的界面文案分批整理成内置词条（`src/locales/civitai-ui.js`、`civitai-ui2.js`、`civitai-ui3.js`），打开插件即可汉化，无需手动导入；用户名、模型名、文件名、歌曲名等用户内容保持原样。
- 每条记录含原文、出现次数、来源站点与页面类型。
- 弹窗里可开关「自动采集」，也可点「采集本页」手动抓取当前页。
- 点「采集对照表」打开独立页面：逐条填写中文译文，支持筛选、保存。
  - **导出词库 JSON**：把已翻译的词条导出为 `"原文": "译文"` 格式。
  - **导出对照表 CSV**：导出全部英文/中文对照，便于外部协作。
  - **导入对照表**：支持 JSON（`{"原文":"译文"}` 或二维数组）与 CSV（`英文,中文`），导入后回填译文，未采集过的会新增。
  - **应用到词库**：一键把采集表里的译文写入自定义词库，刷新目标页即生效。
  - **清空采集**：删除全部采集记录。

## CDN 翻译库自动更新

在「词库设置」页底部填入词库 JSON 直链，插件会定期拉取并按版本缓存到本地，无需重装插件即可更新翻译。

- 拉取时机：安装/更新、浏览器启动、按设定间隔（默认 12 小时，最小 30 分钟），也可点「立即更新」。
- 优先级：自定义词库 > CDN 词库 > 内置词条 > 正则规则。CDN 词条不会覆盖你在自定义词库里手填的译文。
- 缓存位置：`chrome.storage.local` 的 `remoteDict`，含版本、词条数、来源与更新时间，设置页可查看并清除。

**词库文件格式**（JSON，UTF-8）：

```json
{
  "version": "2026-12-19",
  "dictionary": { "English": "中文" },
  "attributes": { "aria-label 原文": "中文" },
  "regex": [ { "pattern": "(\\d+) plays", "replacement": "$1 次播放" } ],
  "bindings": [
    {
      "selector": "button, [role=\"button\"]",
      "dictionary": { "Free": "免费" },
      "attributes": { "More options": "更多选项" },
      "regex": [ { "pattern": "Badge (\\d+)", "replacement": "徽章 $1" } ]
    }
  ]
}
```

`version` 用于标记版本（任意字符串即可）；`dictionary` 是正文词条；`attributes` 是 `aria-label` / `placeholder` / `title` 词条；`regex` 是正则规则数组；`bindings` 是元素绑定数组。后四项均可省略。也支持更简单的**扁平格式**——直接写一个 `{"原文": "译文"}` 对象，例如：

```json
{ "Save image to collection": "保存图片到合集", "Unfollow": "取消关注" }
```

`bindings` 说明：

- `selector` 为 CSS 选择器，匹配目标元素本身或其祖先容器（等价于 `element.closest(selector)`）；`dictionary`、`attributes`、`regex` 的含义与顶层字段相同，但只在该选择器匹配的元素内生效。
- 绑定的词条不会在未匹配的位置按全局词条翻译，适合把 `Free`、`cat`、`Pop`、`Download` 等短词限定在按钮、导航、标签、徽章、选项里。
- 优先级：自定义 > CDN > 站点内置 > 共享内置。高优先级词库中的同名全局词条会覆盖低优先级的元素绑定词条；同一优先级内，命中的绑定词条优先。
- `bindings` 也可以写成对象形式：`{ "button": { "Free": "免费" } }`。

模板见 `release/dictionary-template.json`。文件上限 2MB，正则规则上限 200 条。把文件传到任意可直链的 CDN / 对象存储 / GitHub Raw，把链接填进设置页即可。

## 安装

适用于 Chrome、Edge 以及 **360 极速浏览器 X**（Chromium 132 内核，支持 Manifest V3）。

1. 打开浏览器扩展管理页（Chrome / Edge / 360 极速浏览器 X 均为 `chrome://extensions`），启用「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择本项目根目录。
3. 打开 `civitai.red` 或 `www.nexusmods.com`，页面界面文案会被替换。
4. 安装/更新时，已打开的标签页会自动注入；否则刷新页面即可。
5. 修改开关或词库后即时生效；关闭汉化会还原原文。

无需安装依赖、无需构建。重新生成图标：`node scripts/make-icons.js`。

> 360 极速浏览器 X 若从旧版（仅支持 MV2）升级，请使用新版客户端。自签名 CRX 可能被拦截，推荐用「加载已解压的扩展程序」方式安装。

## 打包

```bash
node scripts/pack.js
```

在 `release/` 生成两个发布包：

- `site-cn-localizer-0.7.4.zip`：解压后可用「加载已解压的扩展程序」安装
- `site-cn-localizer-0.7.4.crx`：自签名 CRX3，可拖入浏览器扩展页面安装
- `site-cn-localizer-comparison-filled.csv`：从实际采集表整理的中英对照表（已汉化项填好译文，用户内容标注为跳过），可通过「导入对照表」导入或留档。
- `dictionary-template.json`：CDN 翻译库文件格式模板。

首次打包会在 `scripts/pack-key.pem` 生成签名密钥，后续沿用同一密钥以保持扩展 ID 不变；该密钥已加入 `.gitignore`，不会提交到仓库，也不会写入发布包。当前扩展 ID：`odkejgkkffbiaegmameodbfpjhgobenj`。

## 目录结构

```text
manifest.json                 扩展清单与站点权限
icons/                        扩展图标
scripts/make-icons.js         无依赖图标生成脚本
src/
  background.js               默认值初始化与标签页注入
  civitai.css                 civitai 广告位（.ad-rXX）隐藏样式
  content.js                  内容脚本入口
  core/
    namespace.js              共享命名空间
    storage.js                设置与词库存储
    matcher.js                URL → 站点 / 页面类型
    dictionary.js             词典合并与查词
    link-drag.js              civitai 图片按链接拖动（拖到新窗口/标签栏）
    translator.js             DOM 遍历、属性翻译与变动监听
    collector.js              界面文本自动采集
    remote.js                 CDN 翻译库解析与缓存
  locales/
    shared.js                 两站共用词条、正则、属性、忽略规则
    civitai.js                civitai.red 词典
    civitai-ui.js             从实际页面采集整理的界面文案词条（第一批）
    civitai-ui2.js            第二批界面文案词条、标签绑定与计数/时间正则
    civitai-ui3.js            第三批界面文案、提示词标签/商店装饰绑定、速率限制与动态规则
    nexusmods.js              www.nexusmods.com 词典
    bindings.js               元素绑定：短词限定在界面控件内翻译
  ui/
    popup.html / popup.js     弹出页：状态、开关、重新翻译、采集入口
    options.html / options.js 设置页：自定义词库（含元素绑定）与忽略规则
    collector.html / .js      采集对照表页：查看、翻译、导入导出
tests/core.test.js            无依赖核心逻辑自测
tests/translator.test.js      翻译引擎自测（含元素绑定与防二次翻译）
tests/collector.test.js       采集模块自测（含跳过已有词条开关）
tests/remote.test.js          CDN 词库解析与合并自测
```

## 词条维护

内置词典按站点拆分，每站包含：

| 字段 | 作用 |
| --- | --- |
| `global` | 全站通用界面词条 |
| `scoped` | 按页面类型生效的词条，如 `modelDetail`、`modDetail` |
| `regex` | 正则规则，如 `Page 2 of 9` → `第 2 页，共 9 页` |
| `attributes` | `aria-label` / `placeholder` / `title` 的属性词条 |
| `bindings` | 元素绑定词条数组（选择器 + 文本/属性/正则词条），只在匹配元素/容器内翻译 |
| `ignore` | 不翻译的用户内容区域选择器 |

新增词条时，把英文原文作为键、中文译文作为值加入对应文件即可。查词会先按原文精确匹配，再按「去首尾空格、合并空白、忽略大小写」匹配。`src/locales/bindings.js` 默认把两站的单词词条（生成参数类技术词除外）绑定到按钮、导航、标签页、菜单、表单标签、徽章等界面元素；`civitai-ui2.js` 中的音乐流派与内容标签，以及 `civitai-ui3.js` 中的提示词/内容标签和商店装饰名称也使用独立绑定，避免在正文、模型名或歌曲名中误翻。

用户也可以在扩展的「词库设置」里写入自定义词库，格式为：

```json
{
  "Download": "下载",
  "Endorse this mod": "为这个模组点赞",
  "bindings": [
    {
      "selector": "button, [role=\"button\"]",
      "dictionary": { "Free": "免费" }
    }
  ]
}
```

自定义词条优先级最高，可覆盖内置词条；`bindings` 中的词条只在选择器匹配的元素/容器内生效。忽略规则每行一个 CSS 选择器。

## 覆盖范围

目前覆盖两站的主要功能界面：导航与搜索、筛选与排序、登录注册与账户、模型/模组列表与详情、下载与点赞、合集、评论入口、分页与状态提示等。`civitai.red` 还覆盖首页精选/排行榜分区、视频/音乐/3D 模型/文章/漫画/熔炉/商店/活动/拍卖等页面入口与操作文案，以及 `images` 的搜索与筛选、上传、图片操作与生成信息标签（`Prompt`、`Steps`、`Sampler`、`CFG Scale`、`Seed` 等）；第三批补充了提示词/内容标签、树农场与商店装饰名称、通知设置、应用审核、速率限制说明及动态计数/时长规则。模型描述、评论正文、歌曲名、用户名等用户生成内容不在翻译范围内。

两个站点都启用了反爬，词条以常见界面文案为基础整理，实际页面上如有未覆盖的文案，可通过自定义词库补充。

## 自测

```bash
node tests/core.test.js
node tests/translator.test.js
node tests/collector.test.js
node tests/remote.test.js
```

分别检查 URL 匹配、查词优先级、正则规则、中文跳过、元素绑定范围与自定义词库校验，文本节点/属性写回、绑定过滤与防二次翻译，采集模块的候选过滤、跳过已有词条开关、译文排除与加载竞态合并，以及 CDN 词库（含元素绑定）的解析与合并。

## 许可与参考

翻译逻辑参考 [setube/github-chinese](https://github.com/setube/github-chinese)（MIT）。本项目仅用于界面汉化，与相关站点无关联。
