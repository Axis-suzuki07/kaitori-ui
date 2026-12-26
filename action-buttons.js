(function () {
  'use strict';
  if (window.__kaitoriActionButtons) return;
  window.__kaitoriActionButtons = true;

  var LABELS = {
    '検': 'ken',
    '判': 'han',
    '消': 'del',
    '確定': 'del',
    '買': 'buy',
    'ヤフオク': 'yahoo',
    'ヤフオクで開く': 'yahoo',
    '出品ページを開く': 'yahoo'
  };
  var COLORS = {
    ken: '#84cc16',
    rakuten: '#dc2626',
    buy: '#dc2626',
    han: '#2563eb',
    yahoo: '#facc15',
    del: '#374151'
  };
  var TEXT = {
    ken: '検',
    rakuten: '楽',
    buy: '買',
    han: '判',
    yahoo: 'ヤフオク',
    del: '消'
  };
  var ORDER = ['ken', 'rakuten', 'buy', 'yahoo', 'han', 'del'];
  var scanning = false;
  var scanTimer = 0;

  function norm(s) {
    return String(s || '').replace(/\s+/g, '').trim();
  }

  function kindOf(el) {
    if (!el || el.nodeType !== 1) return '';
    var marked = el.getAttribute && el.getAttribute('data-kaitori-action');
    if (marked) return marked;
    return LABELS[norm(el.textContent)] || '';
  }

  function isControl(el) {
    if (!kindOf(el)) return false;
    // A container whose text happens to be one label is not itself the button.
    return !el.querySelector('button,a,[role="button"]');
  }

  function controlsIn(root, skip) {
    var out = {};
    var els = root.querySelectorAll('button,a,[role="button"],span,div');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (skip && skip.contains(el)) continue;
      if (!isControl(el)) continue;
      var kind = kindOf(el);
      if (!out[kind]) out[kind] = el;
    }
    return out;
  }

  function installStyle() {
    if (document.getElementById('kaitori-action-buttons-style')) return;
    var style = document.createElement('style');
    style.id = 'kaitori-action-buttons-style';
    style.textContent = [
      '.kaitori-action-row{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:6px!important;flex:1 1 auto!important;width:auto!important;min-width:0!important;box-sizing:border-box!important;padding:0!important;background:transparent!important;border:0!important}',
      '.kaitori-action-row.kaitori-action-row-inline{width:100%!important;padding:8px 0!important}',
      '.kaitori-action-btn{flex:0 1 44px!important;min-width:36px!important;width:44px!important;height:44px!important;min-height:44px!important;aspect-ratio:1/1!important;margin:0!important;padding:0 2px!important;border:0!important;border-radius:50%!important;box-sizing:border-box!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;color:#fff!important;font-size:16px!important;font-weight:700!important;line-height:1!important;text-align:center!important;text-decoration:none!important;white-space:nowrap!important;cursor:pointer!important;-webkit-tap-highlight-color:transparent}',
      '.kaitori-action-btn[data-kaitori-action="ken"]{background:' + COLORS.ken + '!important;color:#111827!important}',
      '.kaitori-action-btn[data-kaitori-action="rakuten"]{background:' + COLORS.rakuten + '!important}',
      '.kaitori-action-btn[data-kaitori-action="han"]{background:' + COLORS.han + '!important;color:#fff!important}',
      '.kaitori-action-btn[data-kaitori-action="yahoo"]{background:' + COLORS.yahoo + '!important;color:#111827!important}',
      '.kaitori-action-btn[data-kaitori-action="del"]{background:' + COLORS.del + '!important;margin-left:12px!important}',
      '.kaitori-action-btn[data-kaitori-action="del"].kaitori-action-armed{background:#b42318!important}',
      '.kaitori-action-btn[data-kaitori-action="yahoo"]{font-size:11px!important;line-height:1.05!important;white-space:normal!important}',
      '.kaitori-action-btn.kaitori-action-seen{box-shadow:inset 0 0 0 3px rgba(255,255,255,.75)!important}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
    try {
      var pd = window.parent && window.parent !== window ? window.parent.document : null;
      if (pd && !pd.getElementById('kaitori-action-buttons-style')) {
        var ps = pd.createElement('style');
        ps.id = 'kaitori-action-buttons-style';
        ps.textContent = style.textContent;
        (pd.head || pd.documentElement).appendChild(ps);
      }
    } catch (e) {}
  }

  function cleanPart(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if (!s || s === '不明' || s === '対象外' || s === 'モデル不明') return '';
    return s;
  }

  function itemFor(container) {
    if (container.id === 'itm' && window.itemJ) return window.itemJ;
    var rowEl = container.closest && container.closest('[data-r]');
    var row = rowEl && rowEl.getAttribute('data-r');
    if (row && Array.isArray(window.lastA)) {
      for (var i = 0; i < window.lastA.length; i++) {
        if (String(window.lastA[i].row) === String(row)) return window.lastA[i];
      }
    }
    if (window.itemJ && container.closest && container.closest('#itm')) return window.itemJ;
    return null;
  }

  function searchQuery(container) {
    var item = itemFor(container);
    var brand = '';
    var model = '';
    var title = '';
    if (item) {
      brand = cleanPart(item.brand);
      model = cleanPart(item.model || item.guess);
      title = cleanPart(item.title);
    }
    var holder = container.closest && container.closest('[data-brand],[data-model],[data-title]');
    if (holder) {
      brand = brand || cleanPart(holder.getAttribute('data-brand'));
      model = model || cleanPart(holder.getAttribute('data-model'));
      title = title || cleanPart(holder.getAttribute('data-title'));
    }
    var parts = [];
    if (brand) parts.push(brand);
    if (model && parts.indexOf(model) < 0) parts.push(model);
    if (!parts.length && title) parts.push(title.slice(0, 80));
    if (!parts.length) {
      var heading = container.querySelector('h1,h2,h3,b,strong');
      if (heading) parts.push(cleanPart(heading.textContent).slice(0, 80));
    }
    return parts.join(' ').trim();
  }

  function rakutenUrl(container) {
    var q = searchQuery(container);
    return 'https://search.rakuten.co.jp/search/mall/' + encodeURIComponent(q) + '/';
  }


  function openRakutenPanel(container, url) {
    var host = document.getElementById('itm') || (container.closest && container.closest('#itm'));
    if (!host) { window.open(url, '_blank', 'noopener'); return; }
    var old = host.querySelector(':scope > .kaitori-rakuten-panel');
    if (old) old.remove();
    var panel = document.createElement('div');
    panel.className = 'kaitori-rakuten-panel';
    panel.style.cssText = 'flex:0 0 52%;min-height:0;display:flex;flex-direction:column;background:#fff;border-top:4px solid #dc2626;box-shadow:0 -4px 16px rgba(0,0,0,.18)';
    var bar = document.createElement('div');
    bar.style.cssText = 'flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;font-weight:700';
    var label = document.createElement('span');
    label.textContent = '楽天市場：' + searchQuery(container);
    label.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    var actions = document.createElement('span');
    actions.style.cssText = 'flex:none;display:flex;gap:8px';
    var open = document.createElement('a');
    open.textContent = '別画面';
    open.href = url; open.target = '_blank'; open.rel = 'noopener noreferrer';
    open.style.cssText = 'padding:7px 10px;border-radius:999px;background:#fee2e2;color:#991b1b;text-decoration:none;font-size:13px';
    var close = document.createElement('button');
    close.type = 'button'; close.textContent = '閉じる';
    close.style.cssText = 'padding:7px 10px;border:0;border-radius:999px;background:#e5e7eb;color:#111827;font-size:13px;font-weight:700';
    close.onclick = function () { panel.remove(); };
    actions.appendChild(open); actions.appendChild(close);
    bar.appendChild(label); bar.appendChild(actions);
    var frame = document.createElement('iframe');
    var stop = /^(ショルダーバッグ|トートバッグ|ハンドバッグ|バッグ|レザー|PVC|ゴールド金具|シルバー金具|ブラウン|ブラック|ベージュ|ヴィンテージ|中古|美品|極美品)$/;
    var words = searchQuery(container).split(/\s+/).filter(function (w) { return w && !stop.test(w); });
    var imageQuery = words.slice(0, 4).join(' ') + ' バッグ';
    frame.src = 'https://www.bing.com/images/search?setlang=ja&cc=JP&setmkt=ja-JP&q=' + encodeURIComponent(imageQuery);
    frame.title = '楽天市場検索';
    frame.style.cssText = 'flex:1 1 auto;min-height:0;width:100%;border:0;background:#fff';
    panel.appendChild(bar); panel.appendChild(frame);
    host.appendChild(panel);
  }

  function makeRakuten(container) {
    var a = document.createElement('a');
    a.textContent = TEXT.rakuten;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('aria-label', '楽天市場でブランドとモデル名を検索');
    a.href = rakutenUrl(container);
    a.onclick = function (ev) { ev.preventDefault(); ev.stopPropagation(); openRakutenPanel(container, rakutenUrl(container)); };
    return a;
  }

  function makeKen(container) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = TEXT.ken;
    b.setAttribute('aria-label', '確認済みにする');
    b.onclick = function (ev) {
      ev.stopPropagation();
      var item = itemFor(container);
      if (!item || !window.google || !google.script || !google.script.run) return;
      var on = !item.seen;
      item.seen = on;
      b.classList.toggle('kaitori-action-seen', on);
      try {
        google.script.run
          .withSuccessHandler(function () {
            if (typeof window.refresh === 'function') window.refresh();
          })
          .withFailureHandler(function () {
            item.seen = !on;
            b.classList.toggle('kaitori-action-seen', !on);
          })
          .setSeen([{ row: Number(item.row), title: item.title || '', url: item.url || '' }], on);
      } catch (e) {
        item.seen = !on;
        b.classList.toggle('kaitori-action-seen', !on);
      }
    };
    return b;
  }


  function makeYahoo(container) {
    var item = itemFor(container);
    var a = document.createElement('a');
    a.innerHTML = 'ヤフ<br>オク';
    a.setAttribute('aria-label', 'ヤフオク');
    a.href = item && item.url ? item.url : '#';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.onclick = function (ev) { ev.stopPropagation(); if (a.getAttribute('href') === '#') ev.preventDefault(); };
    return a;
  }

  function makeHan(container) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = TEXT.han;
    b.onclick = function (ev) {
      ev.stopPropagation();
      var item = itemFor(container);
      if (!item) return;
      if (typeof window.openItem === 'function') {
        window.openItem(item);
        if (typeof window.memoJump === 'function') {
          setTimeout(function () { window.memoJump(item); }, 350);
        }
      } else if (typeof window.memoJump === 'function') {
        window.memoJump(item);
      }
    };
    return b;
  }

  function makeDel(container) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = TEXT.del;
    var armedAt = 0;
    b.onclick = function (ev) {
      ev.stopPropagation();
      var item = itemFor(container);
      if (!item) return;
      var now = Date.now();
      if (!armedAt || now - armedAt > 4000) {
        armedAt = now;
        b.textContent = '確定';
        b.classList.add('kaitori-action-armed');
        setTimeout(function () {
          if (armedAt && Date.now() - armedAt >= 4000) {
            armedAt = 0;
            b.textContent = TEXT.del;
            b.classList.remove('kaitori-action-armed');
          }
        }, 4100);
        return;
      }
      armedAt = 0;
      var waiting = false;
      try { waiting = typeof window.isWaitJ === 'function' && window.isWaitJ(item); } catch (e) {}
      if (waiting && typeof window.backToWait === 'function') window.backToWait();
      else if (typeof window.closeItem === 'function') window.closeItem();
      var payload = [{ row: Number(item.row), title: item.title || '', url: item.url || '' }];
      var fn = /^見送り/.test(String(item.status || '')) ? 'deleteSkipJobs' : 'deleteJobs';
      if (typeof window.sendDelete === 'function') window.sendDelete(fn, payload);
      else if (window.google && google.script && google.script.run) google.script.run[fn](payload);
    };
    return b;
  }


  function styleControl(el, kind, container) {
    el.classList.add('kaitori-action-btn');
    el.setAttribute('data-kaitori-action', kind);
    if (kind === 'rakuten') {
      el.href = rakutenUrl(container);
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
    }
    if (kind === 'del') {
      var armed = norm(el.textContent) === '確定';
      el.classList.toggle('kaitori-action-armed', armed);
      if (!armed) el.textContent = TEXT.del;
    } else if (kind === 'yahoo') {
      el.innerHTML = 'ヤフ<br>オク';
      el.setAttribute('aria-label', 'ヤフオク');
    } else {
      el.textContent = TEXT[kind];
    }
    if (kind === 'ken') {
      var item = itemFor(container);
      el.classList.toggle('kaitori-action-seen', !!(item && item.seen));
    }
    var bg = kind === 'del' && norm(el.textContent) === '確定' ? '#b42318' : COLORS[kind];
    var fg = kind === 'ken' || kind === 'yahoo' ? '#111827' : '#fff';
    el.style.cssText = 'flex:0 0 44px;width:44px;height:44px;min-width:44px;min-height:44px;margin:0' +
      (kind === 'del' ? ' 0 0 12px' : '') + ';padding:0 2px;border:0;border-radius:50%;box-sizing:border-box;' +
      'display:inline-flex;align-items:center;justify-content:center;background:' + bg + ';color:' + fg + ';' +
      'font-size:' + (kind === 'yahoo' ? '11px' : '16px') + ';font-weight:700;line-height:1.05;text-align:center;' +
      'text-decoration:none;white-space:normal;cursor:pointer;-webkit-tap-highlight-color:transparent';
  }

  function findBack(container) {
    var els = container.querySelectorAll('button,a,[role="button"],span,div');
    for (var i = 0; i < els.length; i++) {
      var t = norm(els[i].textContent);
      if ((t === '一覧へ' || t === '‹一覧へ' || t === '<一覧へ') &&
          !els[i].querySelector('button,a,[role="button"]')) return els[i];
    }
    return null;
  }

  var productRow = null;
  var productControls = {};
  var productKey = '';

  function parentBar() {
    try {
      if (window.parent && window.parent !== window) return window.parent.document.getElementById('bar');
    } catch (e) {}
    return null;
  }

  function transform(container) {
    if (!container || !container.isConnected) return false;
    if (container.classList && container.classList.contains('kaitori-action-row')) return false;
    var isProduct = container.id === 'itm';
    var controls = controlsIn(container, isProduct ? productRow : null);
    if (!isProduct && container.closest && container.closest('#itm')) return false;
    if (!isProduct && (!controls.han || !controls.del || !controls.yahoo)) return false;
    if (isProduct && !findBack(container)) return false;

    installStyle();
    var row = isProduct && productRow ? productRow : container.querySelector(':scope > .kaitori-action-row, :scope > * > .kaitori-action-row');
    if (isProduct) {
      // 別の商品に変わったら、前の商品のボタンは引き継がない
      var it = window.itemJ;
      var key = it ? String(it.url || it.title || it.row || '') : '';
      if (key && key !== productKey) { productKey = key; productControls = {}; }
      ORDER.forEach(function (kind) { if (!controls[kind] && productControls[kind]) controls[kind] = productControls[kind]; });
    }
    if (!row) {
      row = document.createElement('div');
      row.className = 'kaitori-action-row';
      var back = findBack(container);
      if (back && back.parentElement) {
        back.parentElement.style.display = 'flex';
        back.parentElement.style.alignItems = 'center';
        back.parentElement.style.justifyContent = 'space-between';
        back.parentElement.style.gap = '8px';
        back.insertAdjacentElement('afterend', row);
      } else {
        var first = controls.ken || controls.han || controls.yahoo || controls.del;
        first.insertAdjacentElement('beforebegin', row);
        row.classList.add('kaitori-action-row-inline');
      }
    }

    if (!controls.ken) controls.ken = makeKen(container);
    if (!controls.rakuten) controls.rakuten = makeRakuten(container);
    if (!controls.yahoo) controls.yahoo = makeYahoo(container);
    if (!controls.han) controls.han = makeHan(container);
    if (!controls.del) controls.del = makeDel(container);

    ORDER.forEach(function (kind) {
      var el = controls[kind];
      if (!el) return;
      styleControl(el, kind, container);
      row.appendChild(el);
    });
    // 描き直しで入れ替わった古いボタンを列から取り除く
    Array.prototype.slice.call(row.children).forEach(function (el) {
      if (!ORDER.some(function (k) { return controls[k] === el; })) row.removeChild(el);
    });
    if (isProduct && controls.buy) {
      row.querySelectorAll('.kaitori-action-btn').forEach(function (b) {
        b.style.width = '40px'; b.style.height = '40px'; b.style.minWidth = '40px'; b.style.minHeight = '40px'; b.style.flexBasis = '40px';
      });
    }
    if (isProduct) {
      productRow = row;
      productControls = controls;
      var bar = parentBar();
      if (bar) {
        bar.style.height = 'auto';
        bar.style.minHeight = '52px';
        bar.style.justifyContent = 'space-between';
        bar.style.gap = '8px';
        row.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:6px;flex:1 1 auto;min-width:0';
        bar.querySelectorAll('.kaitori-action-row').forEach(function (r) { if (r !== row) r.remove(); });
        if (row.parentElement !== bar) bar.appendChild(row);
      }
    }
    container.setAttribute('data-kaitori-actions', '1');
    return true;
  }



  function moveGradeButtons() {
    var host = document.getElementById('itm');
    if (!host) return;
    var box = document.getElementById('itmc');
    if (!box || !box.querySelector('.condbtn')) return;
    var back = findBack(host);
    if (!back || !back.parentElement) return;
    var header = back.parentElement;
    header.style.display = 'flex';
    header.style.alignItems = 'center';
    header.style.justifyContent = 'space-between';
    header.style.gap = '8px';
    box.classList.add('kaitori-grade-box');
    if (box.parentElement !== header) header.appendChild(box);
  }

  function cleanupTopBar() {
    var host = document.getElementById('itm');
    var open = host && getComputedStyle(host).display !== 'none' && window.itemOpen !== false;
    if (open) return;
    var bar = parentBar();
    if (bar && productRow && productRow.parentElement === bar) {
      bar.removeChild(productRow);
      bar.style.height = '';
      bar.style.minHeight = '';
    }
  }

  function addKenSeparate() {
    var host = document.getElementById('itm');
    if (!host) return;
    var url = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(searchQuery(host));
    var panels = [];
    host.querySelectorAll('iframe').forEach(function (f) {
      if (/google\.[^/]+\/search|images\.google/.test(f.src || '')) {
        var panel = f.parentElement;
        while (panel && panel.parentElement !== host) panel = panel.parentElement;
        if (panel) panels.push(panel);
      }
    });
    Array.from(host.children).forEach(function (el) {
      if (el.id === 'itmb' || el.classList.contains('kaitori-rakuten-panel')) return;
      if (/Google画像検索|画像検索/.test(el.textContent || '') && el.querySelector('iframe,img')) panels.push(el);
    });
    panels.forEach(function (panel) {
      if (panel.querySelector(':scope > .kaitori-ken-separate')) return;
      if (getComputedStyle(panel).position === 'static') panel.style.position = 'relative';
      var a = document.createElement('a');
      a.className = 'kaitori-ken-separate';
      a.textContent = '別画面';
      a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.style.cssText = 'position:absolute;top:8px;right:76px;z-index:5;padding:7px 10px;border-radius:999px;background:#dcfce7;color:#166534;text-decoration:none;font-size:13px;font-weight:700;box-shadow:0 1px 4px rgba(0,0,0,.18)';
      a.onclick = function (ev) { ev.stopPropagation(); };
      panel.appendChild(a);
    });
  }

  function candidateContainers() {
    var host = document.getElementById('itm');
    return host ? [host] : [];
  }

  function hideStrayButtons() {
    var host = document.getElementById('itm');
    if (!host || !productRow) return;
    var labels = ['検', '楽', 'ヤフオク', '判', '消', '確定'];
    host.querySelectorAll('button,a,[role="button"],span,div').forEach(function (el) {
      if (productRow.contains(el)) return;
      if (el.querySelector('button,a,[role="button"]')) return;
      if (labels.indexOf(norm(el.textContent)) >= 0) el.style.display = 'none';
    });
    var bar = parentBar();
    if (bar) bar.querySelectorAll('.kaitori-action-row').forEach(function (r) { if (r !== productRow) r.remove(); });
  }

  function ensureAiRed() {
    if (document.getElementById('kaitori-ai-red')) return;
    var st = document.createElement('style');
    st.id = 'kaitori-ai-red';
    st.textContent = '.aiw{color:#dc2626 !important}.kaitori-grade-box .condbtn{border-radius:12px !important;width:44px !important;height:44px !important}';
    document.head.appendChild(st);
  }

  function scan() {
    ensureAiRed();
    if (scanning) return;
    scanning = true;
    try {
      installStyle();
      candidateContainers().forEach(transform);
      moveGradeButtons();
      hideStrayButtons();
      cleanupTopBar();
      addKenSeparate();
    } finally {
      scanning = false;
    }
  }

  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 40);
  }

  function start() {
    installStyle();
    scan();
    if (window.MutationObserver && document.documentElement) {
      new MutationObserver(scheduleScan).observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }
    setInterval(scan, 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
