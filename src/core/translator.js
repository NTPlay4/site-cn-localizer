(function (S) {
  const ATTRS = ['aria-label', 'placeholder', 'title'];

  function Translator(ctx, dict) {
    this.ctx = ctx;
    this.dict = dict;
    this.enabled = true;
    this.count = 0;
    this.queued = [];
    this.scheduled = false;
    this.observer = null;
    this.shadowObservers = [];
    this.observedRoots = new WeakSet();
    this.records = [];
    this.textRecords = new WeakMap();
    this.attrRecords = new WeakMap();
    this.titleRecord = null;
    this.generated = new Set();
    this.customDict = {};
    this.customIgnore = [];
    this.remoteDict = null;
    this.href = typeof location !== 'undefined' ? location.href : '';
  }

  // 供采集模块识别“这个节点/属性当前是汉化器写出的译文”，避免把译文再次当原文采集或二次翻译
  Translator.prototype.isTranslatedText = function (node) {
    const rec = this.textRecords.get(node);
    return !!(rec && rec.translated === node.nodeValue);
  };

  Translator.prototype.isTranslatedAttr = function (el, name) {
    const map = this.attrRecords.get(el);
    const rec = map && map[name];
    return !!(rec && rec.translated === el.getAttribute(name));
  };

  Translator.prototype.isIgnored = function (el) {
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

  Translator.prototype.rememberText = function (node, original, translated) {
    let rec = this.textRecords.get(node);
    if (!rec) {
      rec = { node: node, attr: null, original: original, translated: translated };
      this.textRecords.set(node, rec);
      this.records.push(rec);
    } else {
      rec.original = original;
      rec.translated = translated;
    }
  };

  Translator.prototype.translateText = function (node) {
    const src = node.nodeValue;
    if (!src || !src.trim()) return;
    const rec = this.textRecords.get(node);
    if (rec && rec.translated === src) return;

    const lead = src.match(/^\s*/)[0];
    const trail = src.match(/\s*$/)[0];
    const core = src.slice(lead.length, src.length - trail.length);
    if (this.generated.has(core)) return;
    const ignored = this.isIgnored(node.parentElement);
    const key = core.trim().replace(/\s+/g, ' ').toLowerCase();
    if (!ignored && this.onSource) this.onSource(src, 'text');
    const out = ignored
      ? (this.dict.inline[core] || this.dict.inline[key])
      : S.lookup(core, this.dict, true, node.parentElement);
    if (!out || out === core) return;

    const translated = lead + out + trail;
    this.rememberText(node, src, translated);
    this.generated.add(String(out).trim());
    node.nodeValue = translated;
    this.count++;
  };

  Translator.prototype.translateElement = function (el) {
    if (this.isIgnored(el)) return;
    let map = this.attrRecords.get(el);
    for (let i = 0; i < ATTRS.length; i++) {
      const name = ATTRS[i];
      const src = el.getAttribute(name);
      if (!src) continue;
      let rec = map && map[name];
      if (rec && rec.translated === src) continue;
      const trimmed = src.trim();
      if (!trimmed || this.generated.has(trimmed)) continue;
      if (this.onSource) this.onSource(src, 'attr');
      const out = S.lookupAttribute
        ? S.lookupAttribute(src, this.dict, el)
        : (this.dict.attributes[trimmed] || S.lookup(src, this.dict, false, el));
      if (!out || out === src) continue;
      if (!map) {
        map = {};
        this.attrRecords.set(el, map);
      }
      if (!rec) {
        rec = { node: el, attr: name, original: src, translated: out };
        map[name] = rec;
        this.records.push(rec);
      } else {
        rec.original = src;
        rec.translated = out;
      }
      el.setAttribute(name, out);
      this.generated.add(String(out).trim());
      this.count++;
    }
  };

  Translator.prototype.translateTitle = function () {
    const src = document.title;
    if (this.titleRecord && this.titleRecord.translated === src) return;
    if (this.generated.has(String(src || '').trim())) return;
    const out = S.lookup(src, this.dict, true);
    if (!out || out === src) return;
    if (!this.titleRecord) {
      this.titleRecord = { original: src, translated: out };
      this.records.push({ node: document, attr: '__title__', original: src, translated: out });
    } else {
      this.titleRecord.original = src;
      this.titleRecord.translated = out;
      for (let i = 0; i < this.records.length; i++) {
        if (this.records[i].attr === '__title__') {
          this.records[i].original = src;
          this.records[i].translated = out;
          break;
        }
      }
    }
    document.title = out;
    this.generated.add(String(out).trim());
  };

  Translator.prototype.observeShadow = function (root) {
    if (!root || this.observedRoots.has(root)) return;
    this.observedRoots.add(root);
    const self = this;
    const obs = new MutationObserver(function (records) {
      self.onMutation(records);
    });
    obs.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
    this.shadowObservers.push(obs);
  };

  Translator.prototype.walkShadows = function (root, seen) {
    if (!root || !root.querySelectorAll) return;
    const hosts = root.querySelectorAll('*');
    for (let i = 0; i < hosts.length; i++) {
      const shadow = hosts[i].shadowRoot;
      if (shadow && !seen.has(shadow)) {
        seen.add(shadow);
        this.observeShadow(shadow);
        this.walk(shadow, seen);
      }
    }
  };

  Translator.prototype.walk = function (root, seen) {
    if (!root) return;
    const visited = seen || new Set();
    if (visited.has(root)) return;
    visited.add(root);

    const doc = root.ownerDocument || (root.nodeType === 9 ? root : null);
    if (!doc) return;

    if (root.nodeType === 1) {
      this.translateElement(root);
      if (root.shadowRoot) {
        visited.add(root.shadowRoot);
        this.observeShadow(root.shadowRoot);
        this.walk(root.shadowRoot, visited);
      }
      const all = root.querySelectorAll('*');
      for (let i = 0; i < all.length; i++) {
        const el = all[i];
        if (visited.has(el)) continue;
        visited.add(el);
        this.translateElement(el);
        if (el.shadowRoot) {
          visited.add(el.shadowRoot);
          this.observeShadow(el.shadowRoot);
          this.walk(el.shadowRoot, visited);
        }
      }
    }

    if (root.nodeType === 1 || root.nodeType === 9 || root.nodeType === 11) {
      const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => {
          if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        },
      });
      let node;
      while ((node = walker.nextNode())) {
        if (visited.has(node)) continue;
        visited.add(node);
        this.translateText(node);
      }
      this.walkShadows(root, visited);
    } else if (root.nodeType === 3) {
      this.translateText(root);
    }
  };

  // SPA 站内跳转后重新匹配页面类型，让页面级词条保持生效
  Translator.prototype.checkRoute = function () {
    if (typeof location === 'undefined' || !S.match) return;
    const href = location.href;
    if (href === this.href) return;
    this.href = href;
    const next = S.match(href);
    if (!next.site) return;
    if (next.site === this.ctx.site && next.pageType === this.ctx.pageType) return;
    this.ctx = next;
    this.dict = S.buildDictionary(next, this.customDict, this.customIgnore, this.remoteDict);
    this.restore();
    this.run();
  };

  Translator.prototype.restore = function () {
    for (let i = 0; i < this.records.length; i++) {
      const rec = this.records[i];
      if (rec.attr === '__title__') {
        if (document.title === rec.translated) document.title = rec.original;
        continue;
      }
      if (!rec.node) continue;
      const current = rec.attr ? rec.node.getAttribute(rec.attr) : rec.node.nodeValue;
      if (current !== rec.translated) continue;
      if (rec.attr) rec.node.setAttribute(rec.attr, rec.original);
      else rec.node.nodeValue = rec.original;
    }
    this.records.length = 0;
    this.textRecords = new WeakMap();
    this.attrRecords = new WeakMap();
    this.titleRecord = null;
    this.count = 0;
    this.generated.clear();
  };

  Translator.prototype.handleRecords = function (records) {
    this.checkRoute();
    const seen = new Set();
    records.forEach((record) => {
      if (record.type === 'childList') {
        record.addedNodes.forEach((node) => this.walk(node, seen));
      } else if (record.type === 'characterData') {
        this.translateText(record.target);
      } else if (record.type === 'attributes' && ATTRS.indexOf(record.attributeName) !== -1) {
        this.translateElement(record.target);
      }
    });
    this.translateTitle();
  };

  Translator.prototype.onMutation = function (records) {
    for (let i = 0; i < records.length; i++) this.queued.push(records[i]);
    if (this.scheduled || !this.enabled) return;
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      if (!this.enabled) {
        this.queued.length = 0;
        return;
      }
      this.handleRecords(this.queued.splice(0));
    });
  };

  Translator.prototype.run = function () {
    if (!this.enabled) return;
    this.walk(document.documentElement || document);
    this.translateTitle();
  };

  Translator.prototype.start = function () {
    const self = this;
    this.observer = new MutationObserver(function (records) {
      self.onMutation(records);
    });
    this.observer.observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { self.run(); }, { once: true });
    } else {
      this.run();
    }
  };

  Translator.prototype.stop = function () {
    if (this.observer) this.observer.disconnect();
    this.observer = null;
    this.shadowObservers.forEach(function (obs) { obs.disconnect(); });
    this.shadowObservers = [];
  };

  S.Translator = Translator;
})(window.SiteCN);
