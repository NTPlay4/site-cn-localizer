(function () {
  const dictBox = document.getElementById('dict-json');
  const ignoreBox = document.getElementById('ignore-list');
  const msg = document.getElementById('msg');
  const file = document.getElementById('file');

  function notice(text, isError) {
    msg.textContent = text;
    msg.className = isError ? 'msg error' : 'msg';
  }

  function parseDict(raw) {
    return window.SiteCN.parseCustomDict(raw);
  }

  function countEntries(dict) {
    return window.SiteCN.countDictEntries(dict);
  }

  chrome.storage.local.get({ customDict: {}, customIgnore: [] }, function (current) {
    dictBox.value = JSON.stringify(current.customDict || {}, null, 2);
    ignoreBox.value = (current.customIgnore || []).join('\n');
  });

  document.getElementById('save').addEventListener('click', function () {
    try {
      const dict = parseDict(dictBox.value);
      chrome.storage.local.set({ customDict: dict }, function () {
        dictBox.value = JSON.stringify(dict, null, 2);
        notice('已保存 ' + countEntries(dict) + ' 条自定义词条，刷新页面后生效。');
      });
    } catch (error) {
      notice('保存失败：' + error.message, true);
    }
  });

  document.getElementById('save-ignore').addEventListener('click', function () {
    const lines = ignoreBox.value.split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
    chrome.storage.local.set({ customIgnore: lines }, function () {
      notice('已保存 ' + lines.length + ' 条忽略规则，刷新页面后生效。');
    });
  });

  document.getElementById('export').addEventListener('click', function () {
    try {
      const dict = parseDict(dictBox.value);
      const blob = new Blob([JSON.stringify(dict, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'site-cn-localizer-dictionary.json';
      link.click();
      URL.revokeObjectURL(url);
      notice('词库已导出。');
    } catch (error) {
      notice('导出失败：' + error.message, true);
    }
  });

  document.getElementById('import').addEventListener('click', function () { file.click(); });

  file.addEventListener('change', function () {
    const chosen = file.files && file.files[0];
    if (!chosen) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const dict = parseDict(String(reader.result));
        dictBox.value = JSON.stringify(dict, null, 2);
        chrome.storage.local.set({ customDict: dict }, function () {
          notice('已导入并保存 ' + countEntries(dict) + ' 条词条。');
        });
      } catch (error) {
        notice('导入失败：' + error.message, true);
      }
    };
    reader.readAsText(chosen);
    file.value = '';
  });

  document.getElementById('reset').addEventListener('click', function () {
    chrome.storage.local.set({ customDict: {}, customIgnore: [] }, function () {
      dictBox.value = '{}';
      ignoreBox.value = '';
      notice('已恢复默认词库与忽略规则。');
    });
  });

  // ---- CDN 翻译库 ----
  const remoteUrl = document.getElementById('remote-url');
  const remoteAuto = document.getElementById('remote-auto');
  const remoteInterval = document.getElementById('remote-interval');
  const remoteStatus = document.getElementById('remote-status');

  function refreshRemoteStatus() {
    chrome.storage.local.get({ remoteDict: null }, function (data) {
      const d = data.remoteDict;
      if (!d) {
        remoteStatus.textContent = '缓存状态：暂无缓存翻译库。';
        return;
      }
      const when = new Date(d.fetchedAt).toLocaleString('zh-CN');
      let count = Object.keys(d.dictionary || {}).length;
      (d.bindings || []).forEach(function (b) { count += Object.keys(b.dictionary || {}).length; });
      remoteStatus.textContent = '缓存状态：版本 ' + (d.version || '无') + ' · ' + count + ' 条词条 · 更新于 ' + when + (d.url ? ' · 来源 ' + d.url : '');
    });
  }

  chrome.storage.sync.get({ remoteUrl: '', remoteAuto: true, remoteIntervalMin: 720 }, function (cfg) {
    remoteUrl.value = cfg.remoteUrl || '';
    remoteAuto.checked = cfg.remoteAuto !== false;
    remoteInterval.value = cfg.remoteIntervalMin || 720;
  });
  refreshRemoteStatus();

  document.getElementById('remote-save').addEventListener('click', function () {
    const url = remoteUrl.value.trim();
    if (url && !/^https?:\/\//i.test(url)) {
      notice('CDN 地址需以 http:// 或 https:// 开头', true);
      return;
    }
    const minutes = Math.max(30, Math.min(10080, Number(remoteInterval.value) || 720));
    chrome.storage.sync.set({
      remoteUrl: url,
      remoteAuto: remoteAuto.checked,
      remoteIntervalMin: minutes,
    }, function () {
      chrome.runtime.sendMessage({ type: 'scheduleRemote' }, function () {});
      notice('CDN 设置已保存。');
    });
  });

  document.getElementById('remote-update').addEventListener('click', function () {
    const url = remoteUrl.value.trim();
    if (!url) { notice('请先填写 CDN 地址', true); return; }
    notice('正在拉取翻译库…');
    chrome.runtime.sendMessage({ type: 'updateRemote', url: url }, function (res) {
      if (chrome.runtime.lastError) { notice('更新失败：' + chrome.runtime.lastError.message, true); return; }
      if (res && res.ok) {
        refreshRemoteStatus();
        notice('更新成功：版本 ' + res.version + '，' + res.count + ' 条词条。刷新目标页面后生效。');
      } else {
        notice('更新失败：' + ((res && res.error) || '未知错误'), true);
      }
    });
  });

  document.getElementById('remote-clear').addEventListener('click', function () {
    chrome.runtime.sendMessage({ type: 'clearRemote' }, function () {
      refreshRemoteStatus();
      notice('已清除 CDN 翻译库缓存。');
    });
  });
})();
