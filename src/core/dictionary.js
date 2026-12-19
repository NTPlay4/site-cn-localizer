(function (S) {
  function normalize(text) {
    return String(text).trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function hasCJK(text) {
    return /[\u3400-\u9fff\uf900-\ufaff]/.test(text);
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function cleanStringMap(src) {
    const out = {};
    if (!isPlainObject(src)) return out;
    Object.keys(src).forEach(function (key) {
      const value = src[key];
      if (typeof value === 'string' && key.trim()) out[key] = value;
    });
    return out;
  }

  function cleanRegexRules(rules, limit) {
    if (!Array.isArray(rules)) return [];
    return rules.filter(function (rule) {
      return rule && typeof rule.pattern === 'string' && typeof rule.replacement === 'string';
    }).map(function (rule) {
      return { pattern: rule.pattern, replacement: rule.replacement };
    }).slice(0, limit || 200);
  }

  // 元素绑定：把词条限定在 CSS 选择器匹配的元素/容器内。
  // 支持数组：[{ selector, dictionary, attributes, regex }]
  // 也支持对象：{ "button, [role=button]": { "Free": "免费" } }
  function normalizeBindings(raw) {
    const out = [];

    function addConfig(selector, config) {
      if (typeof selector !== 'string' || !selector.trim()) return;
      let dictionary;
      let attributes;
      let regex;
      if (isPlainObject(config) && (
        isPlainObject(config.dictionary) ||
        isPlainObject(config.map) ||
        isPlainObject(config.attributes) ||
        Array.isArray(config.regex)
      )) {
        dictionary = config.dictionary || config.map || {};
        attributes = config.attributes || {};
        regex = config.regex || [];
      } else {
        dictionary = config || {};
        attributes = {};
        regex = [];
      }
      const map = cleanStringMap(dictionary);
      const attrs = cleanStringMap(attributes);
      const rules = cleanRegexRules(regex, 100);
      if (!Object.keys(map).length && !Object.keys(attrs).length && !rules.length) return;
      out.push({
        selector: selector.trim(),
        dictionary: map,
        attributes: attrs,
        regex: rules,
      });
    }

    if (Array.isArray(raw)) {
      raw.forEach(function (item) {
        if (isPlainObject(item)) addConfig(item.selector, item);
      });
    } else if (isPlainObject(raw)) {
      Object.keys(raw).forEach(function (selector) {
        addConfig(selector, raw[selector]);
      });
    }
    return out;
  }

  // 自定义词库 JSON：普通键值为全局词条，bindings 为元素绑定词条。
  function parseCustomDict(input) {
    let value = input;
    if (typeof input === 'string') {
      try {
        value = JSON.parse(input);
      } catch (e) {
        throw new Error('JSON 格式错误：' + e.message);
      }
    }
    if (!isPlainObject(value)) throw new Error('词库必须是 JSON 对象');
    const out = {};
    Object.keys(value).forEach(function (key) {
      if (key === 'bindings') {
        if (!Array.isArray(value[key]) && !isPlainObject(value[key])) {
          throw new Error('bindings 必须是数组或对象');
        }
        const bindings = normalizeBindings(value[key]);
        if (bindings.length) out.bindings = bindings;
        return;
      }
      if (typeof value[key] !== 'string') throw new Error('译文必须是字符串：' + key);
      if (key.trim()) out[key] = value[key];
    });
    return out;
  }

  S.countDictEntries = function (value) {
    let count = 0;
    if (!isPlainObject(value)) return count;
    Object.keys(value).forEach(function (key) {
      if (key === 'bindings') {
        normalizeBindings(value.bindings).forEach(function (binding) {
          count += Object.keys(binding.dictionary).length;
        });
      } else if (typeof value[key] === 'string' && key.trim()) {
        count++;
      }
    });
    return count;
  };

  function compileRegex(rules) {
    const out = [];
    (rules || []).forEach(function (rule) {
      try {
        out.push({ pattern: rule.pattern, replacement: rule.replacement, re: new RegExp(rule.pattern, 'g') });
      } catch (e) {
        // 忽略无效正则，避免整份词库加载失败
      }
    });
    return out;
  }

  S.buildDictionary = function (ctx, customDict, customIgnore, remoteDict) {
    const shared = S.shared || {};
    const site = (S.dictionaries && S.dictionaries[ctx.site]) || {};
    const custom = isPlainObject(customDict) ? customDict : {};
    const remote = isPlainObject(remoteDict) ? remoteDict : {};
    const map = {};
    const globalLevels = {};
    const attributes = {};
    const attrGlobalLevels = {};
    const bindings = [];
    const bindingLevels = {};
    const bindingAttrLevels = {};

    function addGlobal(source, level) {
      if (!isPlainObject(source)) return;
      Object.keys(source).forEach(function (key) {
        if (key === 'bindings') return;
        const value = source[key];
        if (typeof value !== 'string' || !key.trim()) return;
        const norm = normalize(key);
        map[key] = value;
        map[norm] = value;
        globalLevels[norm] = level;
      });
    }

    function addAttributes(source, level) {
      const clean = cleanStringMap(source);
      Object.keys(clean).forEach(function (key) {
        const value = clean[key];
        const norm = normalize(key);
        attributes[key] = value;
        attributes[norm] = value;
        attrGlobalLevels[norm] = level;
      });
    }

    function addBindings(raw, level) {
      normalizeBindings(raw).forEach(function (spec) {
        const dictionary = {};
        Object.keys(spec.dictionary).forEach(function (key) {
          const value = spec.dictionary[key];
          const norm = normalize(key);
          dictionary[key] = value;
          dictionary[norm] = value;
          bindingLevels[norm] = Math.max(hasOwn(bindingLevels, norm) ? bindingLevels[norm] : -1, level);
        });
        const attrMap = {};
        Object.keys(spec.attributes).forEach(function (key) {
          const value = spec.attributes[key];
          const norm = normalize(key);
          attrMap[key] = value;
          attrMap[norm] = value;
          bindingAttrLevels[norm] = Math.max(hasOwn(bindingAttrLevels, norm) ? bindingAttrLevels[norm] : -1, level);
        });
        bindings.push({
          selector: spec.selector,
          dictionary: dictionary,
          attributes: attrMap,
          regex: compileRegex(spec.regex),
          level: level,
        });
      });
    }

    // 层级：0 共享内置，1 站点内置，2 CDN，3 自定义。高优先级的全局词条可覆盖低优先级的绑定词条。
    addGlobal(shared.global, 0);
    addBindings(shared.bindings, 0);
    addGlobal(site.global, 1);
    if (site.scoped) addGlobal(site.scoped[ctx.pageType], 1);
    addBindings(site.bindings, 1);
    addAttributes(shared.attributes, 0);
    addAttributes(site.attributes, 1);

    addGlobal(remote.dictionary, 2);
    addBindings(remote.bindings, 2);
    addAttributes(remote.attributes, 2);

    addGlobal(custom, 3);
    addBindings(custom.bindings, 3);
    addAttributes(custom, 3);

    const inline = {};
    function addInline(source) {
      Object.keys(source || {}).forEach(function (key) {
        inline[key] = source[key];
        inline[normalize(key)] = source[key];
      });
    }
    addInline(shared.inline);
    addInline(site.inline);

    const ignore = Array.from(new Set([].concat(
      shared.ignore || [],
      site.ignore || [],
      customIgnore || []
    )));

    const regex = compileRegex([].concat(
      shared.regex || [],
      site.regex || [],
      remote.regex || []
    ));

    return {
      map: map,
      regex: regex,
      attributes: attributes,
      inline: inline,
      ignore: ignore,
      bindings: bindings,
      globalLevels: globalLevels,
      attrGlobalLevels: attrGlobalLevels,
      bindingLevels: bindingLevels,
      bindingAttrLevels: bindingAttrLevels,
    };
  };

  function matchesSelector(el, selector) {
    if (!el || !selector) return false;
    if (typeof el.closest === 'function') {
      try {
        return !!el.closest(selector);
      } catch (e) {
        return false;
      }
    }
    return false;
  }

  function mapValue(map, raw, norm) {
    if (!map) return null;
    if (hasOwn(map, raw) && typeof map[raw] === 'string' && map[raw] && map[raw] !== raw) return map[raw];
    if (hasOwn(map, norm) && typeof map[norm] === 'string' && map[norm] && map[norm] !== raw) return map[norm];
    return null;
  }

  function lookupBindingMap(dict, raw, norm, el, field, levels) {
    const level = hasOwn(levels, norm) ? levels[norm] : -1;
    if (level < 0) return { level: -1, found: false, value: null };
    for (let i = dict.bindings.length - 1; i >= 0; i--) {
      const binding = dict.bindings[i];
      if (binding.level !== level) continue;
      const source = binding[field];
      if (!hasOwn(source, raw) && !hasOwn(source, norm)) continue;
      if (el && !matchesSelector(el, binding.selector)) continue;
      const value = hasOwn(source, raw) ? source[raw] : source[norm];
      if (typeof value === 'string' && value && value !== raw) {
        return { level: level, found: true, value: value };
      }
    }
    return { level: level, found: false, value: null };
  }

  function applyRegexRule(rule, raw) {
    if (!rule || !rule.re) return null;
    rule.re.lastIndex = 0;
    if (!rule.re.test(raw)) {
      rule.re.lastIndex = 0;
      return null;
    }
    rule.re.lastIndex = 0;
    const result = raw.replace(rule.re, rule.replacement);
    return result && result !== raw ? result : null;
  }

  function lookupBindingRegex(dict, raw, el) {
    for (let i = dict.bindings.length - 1; i >= 0; i--) {
      const binding = dict.bindings[i];
      if (!binding.regex.length) continue;
      if (el && !matchesSelector(el, binding.selector)) continue;
      for (let j = 0; j < binding.regex.length; j++) {
        const result = applyRegexRule(binding.regex[j], raw);
        if (result) return result;
      }
    }
    return null;
  }

  function lookupGlobalRegex(dict, raw) {
    for (let i = 0; i < dict.regex.length; i++) {
      const result = applyRegexRule(dict.regex[i], raw);
      if (result) return result;
    }
    return null;
  }

  S.lookup = function (text, dict, allowRegex, el) {
    if (text === null || text === undefined) return null;
    const raw = String(text);
    if (!raw.trim() || hasCJK(raw) || raw.length > 300) return null;
    if (!dict) return null;
    const norm = normalize(raw);

    if (!dict.bindings || !dict.bindingLevels) {
      // 兼容外部直接构造的简单词典对象
      const direct = dict.map && dict.map[raw];
      if (direct && direct !== raw) return direct;
      const loose = dict.map && dict.map[norm];
      if (loose && loose !== raw) return loose;
      if (allowRegex !== false && dict.regex) {
        for (let i = 0; i < dict.regex.length; i++) {
          const result = applyRegexRule(dict.regex[i], raw);
          if (result) return result;
        }
      }
      return null;
    }

    const bound = lookupBindingMap(dict, raw, norm, el, 'dictionary', dict.bindingLevels);
    const globalLevel = hasOwn(dict.globalLevels, norm) ? dict.globalLevels[norm] : -1;

    if (bound.level >= 0) {
      if (globalLevel > bound.level) {
        const globalValue = mapValue(dict.map, raw, norm);
        if (globalValue) return globalValue;
      } else {
        if (bound.found) return bound.value;
        // 元素绑定词条只允许在匹配的选择器内翻译；未匹配时不回退到同级/低级全局词条
        if (el) return null;
        const globalValue = mapValue(dict.map, raw, norm);
        if (globalValue) return globalValue;
      }
    } else {
      const globalValue = mapValue(dict.map, raw, norm);
      if (globalValue) return globalValue;
    }

    if (allowRegex !== false) {
      const boundResult = lookupBindingRegex(dict, raw, el);
      if (boundResult) return boundResult;
      const globalResult = lookupGlobalRegex(dict, raw);
      if (globalResult) return globalResult;
    }
    return null;
  };

  // 属性查词：先查绑定的 attributes，再查全局 attributes，最后回退到正文词条。
  S.lookupAttribute = function (text, dict, el) {
    if (text === null || text === undefined) return null;
    const raw = String(text);
    const trimmed = raw.trim();
    if (!trimmed || !dict) return null;
    const norm = normalize(trimmed);

    if (!dict.bindings || !dict.bindingAttrLevels) {
      return (dict.attributes && (dict.attributes[trimmed] || dict.attributes[norm])) || S.lookup(text, dict, false, el);
    }

    const bound = lookupBindingMap(dict, trimmed, norm, el, 'attributes', dict.bindingAttrLevels);
    const globalLevel = hasOwn(dict.attrGlobalLevels, norm) ? dict.attrGlobalLevels[norm] : -1;

    if (bound.level >= 0) {
      if (globalLevel > bound.level) {
        const globalValue = mapValue(dict.attributes, trimmed, norm);
        if (globalValue) return globalValue;
      } else {
        if (bound.found) return bound.value;
        if (el) return null;
        const globalValue = mapValue(dict.attributes, trimmed, norm);
        if (globalValue) return globalValue;
      }
    } else {
      const globalValue = mapValue(dict.attributes, trimmed, norm);
      if (globalValue) return globalValue;
    }
    return S.lookup(text, dict, false, el);
  };

  function mapHas(map, raw, norm) {
    return !!map && (hasOwn(map, raw) || hasOwn(map, norm));
  }

  // 供采集模块判断文本是否已存在于词库（含全局、属性、内联、元素绑定与正则）。
  S.hasDictionaryEntry = function (text, dict) {
    if (!dict || text === null || text === undefined) return false;
    const raw = String(text).trim();
    if (!raw) return false;
    const norm = normalize(raw);

    if (mapHas(dict.map, raw, norm)) return true;
    if (mapHas(dict.attributes, raw, norm)) return true;
    if (mapHas(dict.inline, raw, norm)) return true;

    const bindings = dict.bindings || [];
    for (let i = 0; i < bindings.length; i++) {
      if (mapHas(bindings[i].dictionary, raw, norm)) return true;
      if (mapHas(bindings[i].attributes, raw, norm)) return true;
    }

    const rules = [].concat(dict.regex || []);
    for (let i = 0; i < bindings.length; i++) {
      if (bindings[i].regex && bindings[i].regex.length) {
        rules.push.apply(rules, bindings[i].regex);
      }
    }
    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];
      if (!rule || !rule.re) continue;
      try {
        rule.re.lastIndex = 0;
        if (rule.re.test(raw)) {
          rule.re.lastIndex = 0;
          return true;
        }
        rule.re.lastIndex = 0;
      } catch (e) {
        // ignore malformed regex
      }
    }
    return false;
  };

  S.parseCustomDict = parseCustomDict;
  S.normalizeBindings = normalizeBindings;
})(window.SiteCN);
