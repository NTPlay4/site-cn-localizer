(function (S) {
  const ATTRS = ['aria-label', 'placeholder', 'title'];
  const STORE_KEY = 'collectedStrings';
  const MAX_TEXT = 160;

  // 文件名 / 采样器 / 品牌 / 技术标识符 —— 这些不是界面文案
  const NOISE_RE = [
    /\.(png|jpe?g|gif|webp|mp4|webm|mov|txt|json|svg|zip|safetensors|ckpt|pt|bin)$/i,
    /^(euler|euler_ancestral|dpm_2|dpmpp_2m|er_sde|heun|sgm_uniform|simple|ddim|unipc|karras|exponential|normal|beta|lms|beta)$/i,
    /^(google|github|reddit|discord|instagram|tiktok|twitch|youtube|openai|chatgpt|midjourney|adobe|microsoft|meta|nvidia|amazon|apple|canva|capcut|krita|blender|unity|unreal|comfyui|fooocus|invoke|photopea|picsart|veed|figma|sketch|davinci|hitfilm|topaz|wondershare|bandcamp|vimeo|soundcloud|flux|pony|sdxl|illustrious|anima|krea|qwen|wan|kolors|mochi|sora|veo|hidream|lumina|reve|dreamina|ideogram|minimax)$/i,
    /^(adobe (photoshop|premiere|lightroom|aftereffects|firefly)|stable diffusion|midjourney|chatgpt|google imagefx|stable video diffusion|microsoft|black forest labs|tencent|alibaba|byte ?dance)$/i,
    /^(fp16|fp32|fp8|bf16|nf4|int4|int8|gguf|onnx|safetensor|pickletensor|core ml|diffusers|jpeg|png|webp|mp4|txt2img|img2img|txt2vid|img2vid|vid2vid|ref2vid|api|url|id|utc|qty|llm|ai|gguf|mxfp8|nvfp4)$/i,
  ];

  // 只采集像界面文案的短文本；已知的用户名/模型名/文件名等噪声直接排除
  function isCandidate(text, dict, skipKnown) {
    if (!text) return false;
    const t = String(text).trim();
    if (!t || t.length > MAX_TEXT) return false;
    if (!/[A-Za-z]/.test(t)) return false;
    if (/[\u3400-\u9fff\uf900-\ufaff]/.test(t)) return false;
    if (/^[\d\W_]+$/.test(t)) return false; // 纯数字或符号
    if (/^(https?:\/\/|\/)/.test(t)) return false; // 链接
    if (/[{};]/.test(t) || /var\(--|@media|function\s*\(/.test(t)) return false; // 内联样式/脚本
    if (t.indexOf(' ') === -1 && t.length < 3) return false; // 过短的无意义片段

    const key = t.replace(/\s+/g, ' ').toLowerCase();

    // 已经在词库（全局/页面/CDN/自定义/元素绑定/正则）里的词条：
    // 开启“跳过已有词条”时不再采集；关闭时视为界面文案，绕过噪声过滤。
    if (dict && S.hasDictionaryEntry && S.hasDictionaryEntry(t, dict)) {
      return skipKnown !== true;
    }

    // 含标点、逗号分隔的长句多为提示词片段或用户描述
    if (/[,，]/.test(t) && t.length > 40) return false;
    if (/[=+]/.test(t) || /\b\d{4,}\b/.test(t)) return false; // 参数 / 长数字编号

    for (let i = 0; i < NOISE_RE.length; i++) {
      if (NOISE_RE[i].test(t)) return false;
    }

    // 头像 / remix 等 aria-label
    if (/'s\s+(avatar|remix)\b/i.test(t)) return false;

    // 模型名特征：方括号、版本号、多级括号、tree/creator 等品牌词组合
    if (/[\[\]]/.test(t)) return false;
    if (/\b(v?\d+\.\d+|\d+b\b|fp\d|int\d)\b/i.test(t)) return false;
    if (/\b(style|lora|checkpoint|workflows?|turbo|illustrious|anima|krea2?|flux|pony|sdxl|qwen|wan|mochi|kolors|niji|realism|dramatic|lighting|slider)\b/i.test(t)) return false;

    // 用户名 / ID 特征：单个无空格词，含数字、下划线或驼峰式大小写，且不在词典中
    if (t.indexOf(' ') === -1) {
      if (/[_\d]/.test(t)) return false;             // ntplay4 / tehalex86 / circlestone_labs
      if (/[a-z][A-Z]/.test(t)) return false;         // RisingV / FreijaFoxy
      if (/^[A-Z][a-z]+[A-Z][a-z]+$/.test(t)) return false; // TeeKay / EvanGray
    }

    return true;
  }

  function Collector(ctx, dict) {
    this.ctx = ctx;
    this.dict = dict;
    this.enabled = true;
    this.skipKnown = true;
    this.translator = null;
    this.resolveDict = null;
    this.store = {};
    this.pending = false;
    this.flushTimer = null;
    this.observer = null;
  }

  Collector.prototype.isIgnored = function (el) {
    if (!el || el.nodeType !== 1) return false;
    for (let i = 0; i < this.dict.ignore.length; i++) {
      try {
        if (el.closest(this.dict.ignore[i])) return true;
      } catch (e) {
        // skip invalid selectors
      }
    }
    return false;
  };

  Collector.prototype.add = function (text, source) {
    if (!this.enabled) return;
    if (this.resolveDict) this.dict = this.resolveDict();
    if (!isCandidate(text, this.dict, this.skipKnown)) return;
    const raw = String(text).trim();
    const key = raw.replace(/\s+/g, ' ').toLowerCase();
    const entry = this.store[key];
    if (entry) {
      entry.count++;
      if (entry.sites.indexOf(this.ctx.site) === -1) entry.sites.push(this.ctx.site);
      if (entry.pageTypes.indexOf(this.ctx.pageType) === -1) entry.pageTypes.push(this.ctx.pageType);
    } else {
      this.store[key] = {
        text: raw,
        count: 1,
        sites: [this.ctx.site],
        pageTypes: [this.ctx.pageType],
        source: source || 'text',
        translation: '',
      };
    }
    this.pending = true;
  };

  Collector.prototype.collectText = function (node) {
    if (this.translator && this.translator.isTranslatedText && this.translator.isTranslatedText(node)) return;
    if (node.nodeValue && isCandidate(node.nodeValue, this.dict, this.skipKnown) && !this.isIgnored(node.parentElement)) {
      this.add(node.nodeValue, 'text');
    }
  };

  Collector.prototype.collectElement = function (el) {
    if (this.isIgnored(el)) return;
    for (let i = 0; i < ATTRS.length; i++) {
      if (this.translator && this.translator.isTranslatedAttr && this.translator.isTranslatedAttr(el, ATTRS[i])) continue;
      this.add(el.getAttribute(ATTRS[i]), 'attr');
    }
  };

  Collector.prototype.walk = function (root) {
    if (!root) return;
    const doc = root.ownerDocument || (root.nodeType === 9 ? root : null);
    if (!doc) return;
    if (root.nodeType === 1) {
      this.collectElement(root);
      const all = root.querySelectorAll('*');
      for (let i = 0; i < all.length; i++) this.collectElement(all[i]);
    }
    if (root.nodeType === 1 || root.nodeType === 9 || root.nodeType === 11) {
      const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let node;
      while ((node = walker.nextNode())) this.collectText(node);
    } else if (root.nodeType === 3) {
      this.collectText(root);
    }
  };

  Collector.prototype.load = function () {
    const self = this;
    return new Promise(function (resolve) {
      chrome.storage.local.get({ [STORE_KEY]: {} }, function (data) {
        const stored = data[STORE_KEY] || {};
        const pending = self.store || {};
        const merged = {};
        Object.keys(stored).forEach(function (key) {
          const entry = stored[key];
          if (!entry) return;
          merged[key] = entry;
          if (!Array.isArray(merged[key].sites)) merged[key].sites = [];
          if (!Array.isArray(merged[key].pageTypes)) merged[key].pageTypes = [];
        });
        // 保留 load 完成前由翻译回调写入的条目，避免初始扫描竞态丢数据
        Object.keys(pending).forEach(function (key) {
          const entry = pending[key];
          const existing = merged[key];
          if (!existing) {
            merged[key] = entry;
            return;
          }
          existing.count = (existing.count || 0) + (entry.count || 0);
          (entry.sites || []).forEach(function (site) {
            if (existing.sites.indexOf(site) === -1) existing.sites.push(site);
          });
          (entry.pageTypes || []).forEach(function (pageType) {
            if (existing.pageTypes.indexOf(pageType) === -1) existing.pageTypes.push(pageType);
          });
          if (!existing.text && entry.text) existing.text = entry.text;
          if (!existing.translation && entry.translation) existing.translation = entry.translation;
        });
        self.store = merged;
        resolve();
      });
    });
  };

  Collector.prototype.scheduleFlush = function () {
    if (this.flushTimer) return;
    const self = this;
    this.flushTimer = setTimeout(function () {
      self.flushTimer = null;
      self.flush();
    }, 1200);
  };

  Collector.prototype.flush = function () {
    if (!this.pending) return Promise.resolve();
    this.pending = false;
    const payload = {};
    payload[STORE_KEY] = this.store;
    return new Promise(function (resolve) {
      chrome.storage.local.set(payload, resolve);
    });
  };

  Collector.prototype.sync = function () {
    this.ctx = S.match(location.href);
    if (this.resolveDict) this.dict = this.resolveDict();
  };

  // 首次全量扫描；之后由 MutationObserver 只处理新增节点
  Collector.prototype.scan = function () {
    if (!this.enabled) return;
    this.sync();
    this.walk(document.documentElement || document);
    if (this.pending) this.scheduleFlush();
  };

  Collector.prototype.handleRecords = function (records) {
    if (!this.enabled) return;
    this.sync();
    records.forEach((record) => {
      if (record.type === 'childList') {
        record.addedNodes.forEach((node) => this.walk(node));
      } else if (record.type === 'characterData') {
        this.collectText(record.target);
      } else if (record.type === 'attributes' && ATTRS.indexOf(record.attributeName) !== -1) {
        this.collectElement(record.target);
      }
    });
    if (this.pending) this.scheduleFlush();
  };

  Collector.prototype.start = function () {
    const self = this;
    this.load().then(function () {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { self.scan(); }, { once: true });
      } else {
        self.scan();
      }
    });
    this.observer = new MutationObserver(function (records) {
      self.handleRecords(records);
    });
    this.observer.observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
  };

  Collector.prototype.stop = function () {
    if (this.observer) this.observer.disconnect();
    this.observer = null;
    this.flush();
  };

  S.Collector = Collector;
  S.COLLECTOR_STORE_KEY = STORE_KEY;
})(window.SiteCN);
