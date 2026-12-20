const CONTENT_FILES = [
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
  'src/core/link-drag.js',
  'src/core/translator.js',
  'src/core/collector.js',
  'src/core/remote.js',
  'src/content.js',
];

const TARGET_URLS = ['*://civitai.red/*', '*://www.nexusmods.com/*'];
const ALARM_NAME = 'site-cn-remote-dict';

function setDefaults() {
  return new Promise(function (resolve) {
    chrome.storage.sync.get(
      { enabled: true, collect: true, collectSkipKnown: true, remoteUrl: '', remoteAuto: true, remoteIntervalMin: 720, sites: { civitai: true, nexusmods: true } },
      function (current) {
        chrome.storage.sync.set(current, resolve);
      }
    );
  });
}

function injectOpenTabs() {
  chrome.tabs.query({ url: TARGET_URLS }, function (tabs) {
    tabs.forEach(function (tab) {
      chrome.scripting
        .insertCSS({ target: { tabId: tab.id }, files: ['src/civitai.css'] })
        .catch(function () {
          // CSS may be unavailable; manifest injection still applies on reload
        });
      chrome.scripting
        .executeScript({ target: { tabId: tab.id }, files: CONTENT_FILES })
        .catch(function () {
          // tabs may be unavailable; manifest injection still applies on reload
        });
    });
  });
}

// 从 CDN 拉取翻译库并写入本地缓存
function fetchRemoteDict(url) {
  return new Promise(function (resolve, reject) {
    if (!url || !/^https?:\/\//i.test(url)) {
      reject(new Error('无效的 CDN 地址'));
      return;
    }
    fetch(url, { cache: 'no-store' })
      .then(function (resp) {
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.text();
      })
      .then(function (text) {
        const parsed = parseRemote(text);
        const payload = {
          remoteDict: {
            version: parsed.version,
            dictionary: parsed.dictionary,
            attributes: parsed.attributes,
            regex: parsed.regex,
            bindings: parsed.bindings,
            url: url,
            fetchedAt: Date.now(),
          },
        };
        chrome.storage.local.set(payload, function () {
          resolve(payload.remoteDict);
        });
      })
      .catch(reject);
  });
}

// 后台内解析（与 src/core/remote.js 的 parse 保持一致）
function cleanBindings(raw) {
  const out = [];
  function cleanMap(src) {
    const map = {};
    if (!src || typeof src !== 'object' || Array.isArray(src)) return map;
    Object.keys(src).forEach(function (k) {
      if (typeof src[k] === 'string' && k.trim()) map[k] = src[k];
    });
    return map;
  }
  function cleanRegex(rules) {
    if (!Array.isArray(rules)) return [];
    return rules.filter(function (r) {
      return r && typeof r.pattern === 'string' && typeof r.replacement === 'string';
    }).map(function (r) { return { pattern: r.pattern, replacement: r.replacement }; }).slice(0, 100);
  }
  function add(selector, config) {
    if (typeof selector !== 'string' || !selector.trim()) return;
    let dictionary, attributes, regex;
    if (config && typeof config === 'object' && !Array.isArray(config) &&
      ((config.dictionary && typeof config.dictionary === 'object' && !Array.isArray(config.dictionary)) ||
       (config.map && typeof config.map === 'object' && !Array.isArray(config.map)) ||
       (config.attributes && typeof config.attributes === 'object' && !Array.isArray(config.attributes)) ||
       Array.isArray(config.regex))) {
      dictionary = config.dictionary || config.map || {};
      attributes = config.attributes || {};
      regex = config.regex || [];
    } else {
      dictionary = config || {};
      attributes = {};
      regex = [];
    }
    const map = cleanMap(dictionary);
    const attrs = cleanMap(attributes);
    const rules = cleanRegex(regex);
    if (!Object.keys(map).length && !Object.keys(attrs).length && !rules.length) return;
    out.push({ selector: selector.trim(), dictionary: map, attributes: attrs, regex: rules });
  }
  if (Array.isArray(raw)) {
    raw.forEach(function (item) {
      if (item && typeof item === 'object' && !Array.isArray(item)) add(item.selector, item);
    });
  } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    Object.keys(raw).forEach(function (selector) { add(selector, raw[selector]); });
  }
  return out;
}

function pointCount(parsed) {
  let count = Object.keys(parsed.dictionary || {}).length;
  (parsed.bindings || []).forEach(function (b) { count += Object.keys(b.dictionary || {}).length; });
  return count;
}

function parseRemote(raw) {
  if (typeof raw === 'string') {
    if (raw.length > 2 * 1024 * 1024) throw new Error('词库文件过大（上限 2MB）');
    raw = JSON.parse(raw);
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('词库必须是 JSON 对象');
  let dictionary, attributes, regex, bindings, version;
  if (raw.dictionary && typeof raw.dictionary === 'object' && !Array.isArray(raw.dictionary)) {
    version = raw.version || '';
    dictionary = raw.dictionary;
    attributes = raw.attributes || {};
    regex = raw.regex || [];
    bindings = raw.bindings || [];
  } else {
    dictionary = raw; attributes = {}; regex = []; bindings = []; version = '';
  }
  function clean(src) {
    const out = {};
    Object.keys(src || {}).forEach(function (k) {
      if (typeof src[k] === 'string' && k.trim()) out[k] = src[k];
    });
    return out;
  }
  const cleanRegex = (regex || []).filter(function (r) {
    return r && typeof r.pattern === 'string' && typeof r.replacement === 'string';
  }).map(function (r) { return { pattern: r.pattern, replacement: r.replacement }; }).slice(0, 200);
  return {
    version: String(version),
    dictionary: clean(dictionary),
    attributes: clean(attributes),
    regex: cleanRegex,
    bindings: cleanBindings(bindings),
  };
}

function scheduleAlarm() {
  chrome.storage.sync.get({ remoteAuto: true, remoteIntervalMin: 720 }, function (cfg) {
    chrome.alarms.clear(ALARM_NAME, function () {
      if (cfg.remoteAuto !== false) {
        const minutes = Math.max(30, Math.min(10080, Number(cfg.remoteIntervalMin) || 720));
        chrome.alarms.create(ALARM_NAME, { periodInMinutes: minutes });
      }
    });
  });
}

function autoUpdate() {
  chrome.storage.sync.get({ remoteUrl: '' }, function (cfg) {
    if (cfg.remoteUrl) fetchRemoteDict(cfg.remoteUrl).catch(function () {});
  });
}

chrome.runtime.onInstalled.addListener(function () {
  setDefaults().then(function () { scheduleAlarm(); injectOpenTabs(); });
});

chrome.runtime.onStartup.addListener(function () {
  scheduleAlarm();
  autoUpdate();
});

chrome.alarms.onAlarm.addListener(function (alarm) {
  if (alarm.name === ALARM_NAME) autoUpdate();
});

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (message.type === 'openOptions') {
    chrome.runtime.openOptionsPage();
    sendResponse({ ok: true });
    return true;
  }
  if (message.type === 'openCollector') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/ui/collector.html') });
    sendResponse({ ok: true });
    return true;
  }
  if (message.type === 'updateRemote') {
    const url = message.url;
    fetchRemoteDict(url).then(function (data) {
      sendResponse({ ok: true, version: data.version, count: pointCount(data), fetchedAt: data.fetchedAt });
    }).catch(function (error) {
      sendResponse({ ok: false, error: error.message });
    });
    return true;
  }
  if (message.type === 'scheduleRemote') {
    scheduleAlarm();
    sendResponse({ ok: true });
    return true;
  }
  if (message.type === 'clearRemote') {
    chrome.storage.local.remove('remoteDict', function () { sendResponse({ ok: true }); });
    return true;
  }
});
