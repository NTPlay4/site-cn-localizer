// 元素绑定词条：把容易与用户内容重名的短词限定在按钮、链接导航、标签页、菜单、表单标签等界面控件内，
// 避免“Free / Model / All / Pop”等单词在提示词、模型名或描述正文中被胡乱翻译。
(function (S) {
  var UI_SELECTOR = [
    'button',
    '[role="button"]',
    '[role="tab"]',
    '[role="menuitem"]',
    '[role="option"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="switch"]',
    '[role="link"]',
    'nav a',
    '[role="navigation"] a',
    'header a',
    'footer a',
    '[class*="sticky"] a',
    'label',
    'legend',
    'summary',
    'th',
    'option',
    '[class*="mantine-Button"]',
    '[class*="mantine-Tab"]',
    '[class*="mantine-NavLink"]',
    '[class*="mantine-Menu"]',
    '[class*="mantine-Breadcrumbs"]',
    '[class*="mantine-Badge"]',
    '[class*="mantine-Pill"]',
    '[class*="mantine-Chip"]',
    '[class*="mantine-Tag"]',
    '[class*="mantine-Select-option"]'
  ].join(', ');

  // 生成参数/技术字段保持全局匹配，其余单词词条默认绑定到界面控件。
  var GLOBAL_SINGLE_EXCEPTIONS = {
    controlnet: true,
    hypernetwork: true,
    checkpoint: true,
    upscaler: true,
    wildcard: true,
    sampler: true,
    seed: true,
    steps: true,
    prompt: true,
    'negative prompt': true,
    'cfg scale': true,
    cfg: true,
    img2img: true,
    txt2img: true,
    txt2vid: true,
    img2vid: true,
    vid2vid: true,
    ref2vid: true,
    paintover: true,
    workflow: true,
    qty: true,
    api: true,
    hash: true,
    tensors: true,
    height: true,
    width: true,
    denoise: true,
    engine: true,
    wildcards: true,
    inpainting: true
  };

  function createUiBinding(dict) {
    if (!dict) return null;
    var merged = Object.assign({}, (S.shared && S.shared.global) || {}, dict.global || {});
    var dictionary = {};
    Object.keys(merged).forEach(function (key) {
      var trimmed = key.trim();
      if (!trimmed || /\s/.test(trimmed)) return;
      if (GLOBAL_SINGLE_EXCEPTIONS[trimmed.toLowerCase()]) return;
      dictionary[key] = merged[key];
    });
    if (!Object.keys(dictionary).length) return null;
    return { selector: UI_SELECTOR, dictionary: dictionary };
  }

  ['civitai', 'nexusmods'].forEach(function (site) {
    var dict = S.dictionaries && S.dictionaries[site];
    if (!dict) return;
    var binding = createUiBinding(dict);
    if (binding) dict.bindings = (dict.bindings || []).concat([binding]);
  });
})(window.SiteCN);
