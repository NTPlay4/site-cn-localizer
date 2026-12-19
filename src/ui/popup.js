(function () {
  const status = document.getElementById('status');
  const foot = document.getElementById('foot');
  const civitai = document.getElementById('site-civitai');
  const nexusmods = document.getElementById('site-nexusmods');
  const collect = document.getElementById('collect');
  const collectSkipKnown = document.getElementById('collect-skip-known');
  const version = chrome.runtime.getManifest().version;

  function footText(text) {
    foot.textContent = 'v' + version + ' · ' + text;
  }

  function defaults() {
    return { enabled: true, collect: true, collectSkipKnown: true, sites: { civitai: true, nexusmods: true } };
  }

  function fill(settings) {
    const value = Object.assign(defaults(), settings);
    civitai.checked = value.sites.civitai !== false;
    nexusmods.checked = value.sites.nexusmods !== false;
    collect.checked = value.collect !== false;
    collectSkipKnown.checked = value.collectSkipKnown !== false;
  }

  function save(patch) {
    chrome.storage.sync.set(patch);
  }

  function describePage() {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      const tab = tabs && tabs[0];
      if (!tab || !tab.url) {
        status.innerHTML = '当前标签页不可读取。请在目标站点页面打开本弹窗。';
        return;
      }
      const inScope = /^https?:\/\/(civitai\.red|www\.nexusmods\.com)\//.test(tab.url);
      if (!inScope) {
        status.innerHTML = '当前不在汉化范围内。请打开 <b>civitai.red</b> 或 <b>www.nexusmods.com</b>。';
        footText('READY / OUT OF SCOPE');
        return;
      }
      chrome.tabs.sendMessage(tab.id, { type: 'status' }, function (response) {
        if (chrome.runtime.lastError || !response) {
          status.innerHTML = '页面尚未就绪，请刷新页面后重试。';
          footText('NO CONTENT SCRIPT');
          return;
        }
        const name = response.site === 'civitai' ? 'Civitai' : 'Nexus Mods';
        status.innerHTML =
          '当前站点：<b>' + name + '</b> · 页面类型：<b>' + response.pageType + '</b><br />' +
          '已替换文本：<b>' + response.count + '</b> 处 · 状态：<b>' + (response.enabled ? '运行中' : '已暂停') + '</b>';
        footText('PAGE / ' + response.pageType.toUpperCase());
      });
    });
  }

  chrome.storage.sync.get(defaults(), fill);

  civitai.addEventListener('change', function () {
    chrome.storage.sync.get(defaults(), function (current) {
      const sites = Object.assign({}, current.sites, { civitai: civitai.checked });
      save({ sites: sites });
    });
  });

  nexusmods.addEventListener('change', function () {
    chrome.storage.sync.get(defaults(), function (current) {
      const sites = Object.assign({}, current.sites, { nexusmods: nexusmods.checked });
      save({ sites: sites });
    });
  });

  collect.addEventListener('change', function () {
    save({ collect: collect.checked });
  });

  collectSkipKnown.addEventListener('change', function () {
    save({ collectSkipKnown: collectSkipKnown.checked });
  });

  document.getElementById('retranslate').addEventListener('click', function () {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      if (!tabs || !tabs[0]) return;
      chrome.tabs.sendMessage(tabs[0].id, { type: 'retranslate' }, function () {
        if (chrome.runtime.lastError) return;
        describePage();
      });
    });
  });

  document.getElementById('open-options').addEventListener('click', function () {
    chrome.runtime.sendMessage({ type: 'openOptions' });
  });

  document.getElementById('open-collector').addEventListener('click', function () {
    chrome.runtime.sendMessage({ type: 'openCollector' });
  });

  document.getElementById('collect-now').addEventListener('click', function () {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      if (!tabs || !tabs[0]) return;
      chrome.tabs.sendMessage(tabs[0].id, { type: 'collectNow' }, function () {
        if (chrome.runtime.lastError) {
          noticeStatus('采集失败：请刷新目标页面后重试。');
          return;
        }
        noticeStatus('本页文本已采集，点「采集对照表」查看。');
      });
    });
  });

  function noticeStatus(text) {
    status.textContent = text;
  }

  describePage();
})();
