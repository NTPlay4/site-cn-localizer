(function (S) {
  const HOST_SITES = {
    'civitai.red': 'civitai',
    'www.nexusmods.com': 'nexusmods',
  };

  S.match = function (href) {
    let url;
    try {
      url = new URL(href);
    } catch (e) {
      return { site: null, pageType: 'other' };
    }
    const site = HOST_SITES[url.hostname.toLowerCase()] || null;
    if (!site) return { site: null, pageType: 'other' };
    return { site: site, pageType: S.matchPageType(site, url.pathname) };
  };

  S.matchPageType = function (site, pathname) {
    const p = pathname.toLowerCase();

    if (site === 'civitai') {
      if (p === '/' || p === '') return 'home';
      if (p.indexOf('/search') === 0) return 'search';
      if (/^\/models\/\d/.test(p)) return 'modelDetail';
      if (p.indexOf('/models') === 0) return 'modelList';
      if (p.indexOf('/images') === 0) return 'images';
      if (p.indexOf('/posts') === 0) return 'post';
      if (p.indexOf('/videos') === 0) return 'videos';
      if (p.indexOf('/music') === 0) return 'music';
      if (p.indexOf('/3d-models') === 0) return 'models3d';
      if (p.indexOf('/hubs') === 0) return 'hubs';
      if (p.indexOf('/articles') === 0) return 'articles';
      if (p.indexOf('/comics') === 0) return 'comics';
      if (p.indexOf('/crucibles') === 0) return 'crucibles';
      if (p.indexOf('/events') === 0) return 'events';
      if (p.indexOf('/leaderboard') === 0) return 'leaderboard';
      if (p.indexOf('/collections') === 0) return 'collection';
      if (p.indexOf('/auctions') === 0) return 'auctions';
      if (p.indexOf('/shop') === 0) return 'shop';
      if (p.indexOf('/changelog') === 0) return 'changelog';
      if (p.indexOf('/user/') === 0) return 'user';
      if (/^\/(login|register|account|settings)(\/|$)/.test(p)) return 'account';
      return 'other';
    }

    if (p === '/' || p === '') return 'home';
    if (p.indexOf('/search') === 0) return 'search';
    if (/^\/mods\/[^/]+\/\d/.test(p)) return 'modDetail';
    if (p.indexOf('/mods/') === 0) return 'gameMods';
    if (p.indexOf('/games/') === 0) return 'game';
    if (p.indexOf('/collections/') === 0) return 'collection';
    if (p.indexOf('/users/') === 0) return 'user';
    if (/^\/(account|login|register)(\/|$)/.test(p)) return 'account';
    return 'other';
  };
})(window.SiteCN);
