(function (S) {
  const SYNC_DEFAULTS = {
    enabled: true,
    collect: true,
    collectSkipKnown: true,
    remoteUrl: '',
    remoteAuto: true,
    remoteIntervalMin: 720,
    sites: { civitai: true, nexusmods: true },
  };
  const LOCAL_DEFAULTS = {
    customDict: {},
    customIgnore: [],
    remoteDict: null,
  };

  S.getSettings = function () {
    return new Promise(function (resolve) {
      chrome.storage.sync.get(SYNC_DEFAULTS, function (sync) {
        chrome.storage.local.get(LOCAL_DEFAULTS, function (local) {
          resolve(Object.assign({}, sync, local));
        });
      });
    });
  };

  S.saveSettings = function (patch) {
    const syncPatch = {};
    const localPatch = {};
    Object.keys(patch).forEach(function (key) {
      if (['enabled', 'collect', 'collectSkipKnown', 'remoteUrl', 'remoteAuto', 'remoteIntervalMin', 'sites'].indexOf(key) !== -1) {
        syncPatch[key] = patch[key];
      } else {
        localPatch[key] = patch[key];
      }
    });
    const jobs = [];
    if (Object.keys(syncPatch).length) {
      jobs.push(new Promise(function (resolve) { chrome.storage.sync.set(syncPatch, resolve); }));
    }
    if (Object.keys(localPatch).length) {
      jobs.push(new Promise(function (resolve) { chrome.storage.local.set(localPatch, resolve); }));
    }
    return Promise.all(jobs);
  };

  S.resetSettings = function () {
    return new Promise(function (resolve) {
      chrome.storage.sync.clear(function () {
        chrome.storage.local.clear(resolve);
      });
    });
  };
})(window.SiteCN);
