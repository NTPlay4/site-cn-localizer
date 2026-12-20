(async function () {
  const S = window.SiteCN;
  if (S.translator) return;

  const ctx = S.match(location.href);
  if (!ctx.site) return;

  const settings = await S.getSettings();
  const remoteDict = await S.getRemoteDict();
  const dict = S.buildDictionary(ctx, settings.customDict, settings.customIgnore, remoteDict);
  const translator = new S.Translator(ctx, dict);
  translator.enabled = settings.enabled !== false && settings.sites[ctx.site] !== false;
  translator.customDict = settings.customDict || {};
  translator.customIgnore = settings.customIgnore || [];
  translator.remoteDict = remoteDict;

  // 采集模块：独立运行，把翻译前的英文原文记录下来供后期整理
  const collector = new S.Collector(ctx, dict);
  collector.enabled = settings.collect !== false;
  collector.skipKnown = settings.collectSkipKnown !== false;
  collector.translator = translator;
  collector.resolveDict = function () { return translator.dict; };
  translator.onSource = function (text, source) { collector.add(text, source || 'text'); };

  S.translator = translator;
  S.collector = collector;
  collector.start();
  translator.start();

  // civitai 图片卡片：让图片随外层链接一起被拖动，便于拖到标签栏/新窗口打开
  if (S.LinkDragFix) {
    const linkDrag = new S.LinkDragFix(ctx);
    linkDrag.start();
    S.linkDrag = linkDrag;
  }

  chrome.storage.onChanged.addListener(function (changes) {
    if (!changes.enabled && !changes.sites && !changes.customDict && !changes.customIgnore && !changes.collect && !changes.collectSkipKnown && !changes.remoteDict) return;
    Promise.all([S.getSettings(), S.getRemoteDict()]).then(function (results) {
      const next = results[0];
      const nextRemote = results[1];
      const wasEnabled = translator.enabled;
      translator.enabled = next.enabled !== false && next.sites[ctx.site] !== false;
      translator.customDict = next.customDict || {};
      translator.customIgnore = next.customIgnore || [];
      translator.remoteDict = nextRemote;
      translator.dict = S.buildDictionary(translator.ctx, translator.customDict, translator.customIgnore, nextRemote);

      if (!translator.enabled) {
        if (wasEnabled) translator.restore();
      } else if (!wasEnabled || changes.customDict || changes.customIgnore || changes.remoteDict) {
        translator.restore();
        translator.run();
      }
      collector.enabled = next.collect !== false;
      collector.skipKnown = next.collectSkipKnown !== false;
      collector.dict = translator.dict;
    });
  });

  chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    if (message.type === 'status') {
      sendResponse({
        site: translator.ctx.site,
        pageType: translator.ctx.pageType,
        enabled: translator.enabled,
        count: translator.count,
        collect: collector.enabled,
        collectSkipKnown: collector.skipKnown,
      });
      return true;
    }
    if (message.type === 'retranslate') {
      translator.enabled = true;
      translator.restore();
      translator.run();
      sendResponse({ ok: true, count: translator.count });
      return true;
    }
    if (message.type === 'collectNow') {
      collector.enabled = true;
      collector.scan();
      collector.flush().then(function () {
        sendResponse({ ok: true });
      });
      return true;
    }
  });
})();
