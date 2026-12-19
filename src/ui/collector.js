(function () {
  const STORE_KEY = 'collectedStrings';
  const rowsEl = document.getElementById('rows');
  const emptyEl = document.getElementById('empty');
  const statsEl = document.getElementById('stats');
  const filterEl = document.getElementById('filter');
  const statusFilter = document.getElementById('status-filter');
  const msg = document.getElementById('msg');
  const file = document.getElementById('file');
  let store = {};

  function notice(text, isError) {
    msg.textContent = text;
    msg.className = isError ? 'msg error' : 'msg';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function sortedEntries() {
    return Object.keys(store).map(function (key) { return store[key]; }).sort(function (a, b) {
      return b.count - a.count || a.text.localeCompare(b.text);
    });
  }

  function applyFilters() {
    const q = filterEl.value.trim().toLowerCase();
    const status = statusFilter.value;
    const trs = rowsEl.querySelectorAll('tr');
    for (let i = 0; i < trs.length; i++) {
      const tr = trs[i];
      const en = tr.getAttribute('data-en').toLowerCase();
      const zh = tr.querySelector('input').value.toLowerCase();
      const done = !!tr.querySelector('input').value.trim();
      let show = true;
      if (q && en.indexOf(q) === -1 && zh.indexOf(q) === -1) show = false;
      if (status === 'todo' && done) show = false;
      if (status === 'done' && !done) show = false;
      tr.className = show ? (done ? 'done' : '') : 'filtered';
    }
  }

  function render() {
    const entries = sortedEntries();
    rowsEl.innerHTML = '';
    if (!entries.length) {
      emptyEl.style.display = 'block';
    } else {
      emptyEl.style.display = 'none';
      entries.forEach(function (entry) {
        const key = entry.text.replace(/\s+/g, ' ').toLowerCase();
        const tr = document.createElement('tr');
        tr.setAttribute('data-en', entry.text);
        tr.setAttribute('data-key', key);
        if (entry.translation) tr.className = 'done';
        const meta = (entry.sites || []).join('/') + ' · ' + (entry.pageTypes || []).slice(0, 3).join(',');
        tr.innerHTML =
          '<td class="en">' + escapeHtml(entry.text) + '</td>' +
          '<td class="zh"><input type="text" value="' + escapeHtml(entry.translation || '') + '" placeholder="输入中文译文…" /></td>' +
          '<td class="meta" title="' + escapeHtml(meta) + '">' + escapeHtml(meta) + '</td>' +
          '<td class="meta">' + entry.count + '</td>';
        tr.querySelector('input').addEventListener('input', function () {
          tr.className = this.value.trim() ? 'done' : '';
          updateStats();
        });
        rowsEl.appendChild(tr);
      });
    }
    applyFilters();
    updateStats();
  }

  function updateStats() {
    const trs = rowsEl.querySelectorAll('tr');
    let done = 0;
    for (let i = 0; i < trs.length; i++) if (trs[i].querySelector('input').value.trim()) done++;
    statsEl.innerHTML = '共 <b>' + trs.length + '</b> 条 · 已译 <b>' + done + '</b> · 待译 <b>' + (trs.length - done) + '</b>';
  }

  function load() {
    chrome.storage.local.get({ [STORE_KEY]: {} }, function (data) {
      store = data[STORE_KEY] || {};
      render();
    });
  }

  function collectFromRows() {
    const trs = rowsEl.querySelectorAll('tr');
    for (let i = 0; i < trs.length; i++) {
      const key = trs[i].getAttribute('data-key');
      const value = trs[i].querySelector('input').value.trim();
      if (store[key]) store[key].translation = value;
    }
  }

  function persist(callback) {
    const payload = {};
    payload[STORE_KEY] = store;
    chrome.storage.local.set(payload, callback);
  }

  function download(name, content, type) {
    const blob = new Blob([content], { type: type || 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }

  function parseTable(raw) {
    const text = String(raw).trim();
    const result = {};
    if (!text) return result;
    if (text.charAt(0) === '{' || text.charAt(0) === '[') {
      const value = JSON.parse(text);
      if (Array.isArray(value)) {
        value.forEach(function (row) {
          if (Array.isArray(row) && row.length >= 2) result[String(row[0])] = String(row[1] || '');
          else if (row && row.en) result[String(row.en)] = String(row.zh || row.translation || '');
        });
      } else {
        Object.keys(value).forEach(function (k) { result[k] = String(value[k] == null ? '' : value[k]); });
      }
      return result;
    }
    // CSV: 英文,中文（首行表头可省略）
    text.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      const parts = [];
      let cur = '', quoted = false;
      for (let i = 0; i < line.length; i++) {
        const c = line.charAt(i);
        if (c === '"') { quoted = !quoted; continue; }
        if (c === ',' && !quoted) { parts.push(cur); cur = ''; continue; }
        cur += c;
      }
      parts.push(cur);
      if (parts.length >= 2) {
        const en = parts[0].trim();
        if (!en || /^english$/i.test(en)) return;
        result[en] = parts[1].trim();
      }
    });
    return result;
  }

  document.getElementById('refresh').addEventListener('click', load);
  document.getElementById('filter').addEventListener('input', applyFilters);
  statusFilter.addEventListener('change', applyFilters);

  document.getElementById('save').addEventListener('click', function () {
    collectFromRows();
    persist(function () { notice('译文已保存到采集表。'); });
  });

  document.getElementById('apply').addEventListener('click', function () {
    collectFromRows();
    chrome.storage.local.get({ customDict: {} }, function (data) {
      const customDict = Object.assign({}, data.customDict || {});
      let n = 0;
      Object.keys(store).forEach(function (key) {
        const t = store[key].translation;
        if (t) { customDict[store[key].text] = t; n++; }
      });
      chrome.storage.local.set({ customDict: customDict }, function () {
        notice('已把 ' + n + ' 条译文应用到自定义词库，刷新目标页面后生效。');
      });
    });
  });

  document.getElementById('export-json').addEventListener('click', function () {
    collectFromRows();
    const dict = {};
    Object.keys(store).forEach(function (key) {
      if (store[key].translation) dict[store[key].text] = store[key].translation;
    });
    download('site-cn-localizer-dictionary.json', JSON.stringify(dict, null, 2));
    notice('已导出 ' + Object.keys(dict).length + ' 条词库 JSON。');
  });

  document.getElementById('export-csv').addEventListener('click', function () {
    collectFromRows();
    let csv = 'English,中文\n';
    sortedEntries().forEach(function (e) {
      const en = '"' + String(e.text).replace(/"/g, '""') + '"';
      const zh = '"' + String(e.translation || '').replace(/"/g, '""') + '"';
      csv += en + ',' + zh + '\n';
    });
    download('site-cn-localizer-comparison.csv', csv, 'text/csv');
    notice('已导出对照表 CSV。');
  });

  document.getElementById('import').addEventListener('click', function () { file.click(); });
  file.addEventListener('change', function () {
    const chosen = file.files && file.files[0];
    if (!chosen) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const table = parseTable(String(reader.result));
        let updated = 0, added = 0;
        Object.keys(table).forEach(function (en) {
          const key = en.trim().replace(/\s+/g, ' ').toLowerCase();
          if (store[key]) { store[key].translation = table[en]; updated++; }
          else {
            store[key] = { text: en.trim(), count: 0, sites: [], pageTypes: [], source: 'import', translation: table[en] };
            added++;
          }
        });
        persist(function () {
          render();
          notice('导入完成：更新 ' + updated + ' 条，新增 ' + added + ' 条。');
        });
      } catch (error) {
        notice('导入失败：' + error.message, true);
      }
    };
    reader.readAsText(chosen);
    file.value = '';
  });

  document.getElementById('clear').addEventListener('click', function () {
    if (!confirm('确定清空全部采集记录？此操作不可撤销。')) return;
    store = {};
    persist(function () { render(); notice('采集记录已清空。'); });
  });

  load();
})();
