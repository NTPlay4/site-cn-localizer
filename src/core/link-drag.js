// civitai.red 的图片卡片把 <img> 放在 <a href> 里，但浏览器默认优先拖拽图片本身，
// 导致用户无法把图片当链接拖到标签栏/新窗口打开。这里把链接内的图片设为不可拖拽，
// 并显式让外层链接可拖拽；仅对 civitai 站点启用，且监听动态插入的节点。
(function (S) {
  function isElement(node) {
    return !!node && node.nodeType === 1;
  }

  function isImageInLink(node) {
    return isElement(node) &&
      String(node.tagName).toUpperCase() === 'IMG' &&
      typeof node.closest === 'function' &&
      !!node.closest('a[href]');
  }

  function LinkDragFix(ctx) {
    this.ctx = ctx || {};
    this.enabled = this.ctx.site === 'civitai';
    this.observer = null;
  }

  LinkDragFix.prototype.apply = function (root) {
    if (!this.enabled || !root) return;
    var self = this;

    function applyImage(img) {
      if (!isImageInLink(img)) return;
      var link = img.closest('a[href]');
      if (link.getAttribute('draggable') !== 'true') {
        link.setAttribute('draggable', 'true');
        link.draggable = true;
      }
      if (img.getAttribute('draggable') !== 'false') {
        img.setAttribute('draggable', 'false');
        img.draggable = false;
      }
    }

    if (isImageInLink(root)) applyImage(root);
    if (typeof root.querySelectorAll === 'function') {
      var nodes = root.querySelectorAll('a[href] img');
      for (var i = 0; i < nodes.length; i++) applyImage(nodes[i]);
    }
  };

  LinkDragFix.prototype.start = function () {
    if (!this.enabled || this.observer) return;
    this.apply(typeof document !== 'undefined' ? (document.documentElement || document) : null);
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    var self = this;
    this.observer = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var record = records[i];
        if (record.type !== 'childList' || !record.addedNodes) continue;
        for (var j = 0; j < record.addedNodes.length; j++) {
          self.apply(record.addedNodes[j]);
        }
      }
    });
    this.observer.observe(document, { childList: true, subtree: true });
  };

  LinkDragFix.prototype.stop = function () {
    if (!this.observer) return;
    this.observer.disconnect();
    this.observer = null;
  };

  S.LinkDragFix = LinkDragFix;
})(window.SiteCN);
