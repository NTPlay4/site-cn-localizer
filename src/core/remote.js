(function (S) {
  const LOCAL_KEY = 'remoteDict';
  const MAX_BYTES = 2 * 1024 * 1024; // 2MB 上限，防止误配大文件

  // 解析 CDN 词条文件：支持两种格式
  // 1) 扁平词库：{ "English": "中文", ... }
  // 2) 带版本包装：{ "version": "...", "dictionary": {...}, "attributes": {...}, "regex": [...], "bindings": [...] }
  function parse(raw) {
    if (typeof raw === 'string') {
      if (raw.length > MAX_BYTES) throw new Error('词库文件过大（上限 2MB）');
      raw = JSON.parse(raw);
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('词库必须是 JSON 对象');
    }
    let dictionary, attributes, regex, bindings, version;
    if (raw.dictionary && typeof raw.dictionary === 'object' && !Array.isArray(raw.dictionary)) {
      version = raw.version || '';
      dictionary = raw.dictionary;
      attributes = raw.attributes || {};
      regex = raw.regex || [];
      bindings = raw.bindings || [];
    } else {
      dictionary = raw;
      attributes = {};
      regex = [];
      bindings = [];
      version = raw.version || '';
    }
    function cleanDict(src) {
      const out = {};
      Object.keys(src || {}).forEach(function (k) {
        if (typeof src[k] === 'string' && k.trim()) out[k] = src[k];
      });
      return out;
    }
    const cleanRegex = (regex || []).filter(function (r) {
      return r && typeof r.pattern === 'string' && typeof r.replacement === 'string';
    }).map(function (r) {
      return { pattern: r.pattern, replacement: r.replacement };
    }).slice(0, 200);
    const cleanBindings = typeof S.normalizeBindings === 'function' ? S.normalizeBindings(bindings) : [];
    return {
      version: String(version),
      dictionary: cleanDict(dictionary),
      attributes: cleanDict(attributes),
      regex: cleanRegex,
      bindings: cleanBindings,
    };
  }

  // 在后台/内容脚本通用的读取缓存方法
  S.getRemoteDict = function () {
    return new Promise(function (resolve) {
      chrome.storage.local.get({ [LOCAL_KEY]: null }, function (data) {
        resolve(data[LOCAL_KEY] || null);
      });
    });
  };

  S.saveRemoteDict = function (parsed, url) {
    const payload = {};
    payload[LOCAL_KEY] = {
      version: parsed.version,
      dictionary: parsed.dictionary,
      attributes: parsed.attributes,
      regex: parsed.regex,
      bindings: parsed.bindings || [],
      url: url || '',
      fetchedAt: Date.now(),
    };
    return new Promise(function (resolve) {
      chrome.storage.local.set(payload, resolve);
    });
  };

  S.clearRemoteDict = function () {
    return new Promise(function (resolve) {
      chrome.storage.local.remove(LOCAL_KEY, resolve);
    });
  };

  S.parseRemoteDict = parse;
  S.REMOTE_DICT_KEY = LOCAL_KEY;
})(window.SiteCN);
