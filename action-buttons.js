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
    buy: '#dc2626',
    han: '#2563eb',
    yahoo: '#facc15',
    del: '#374151'
  };
  var TEXT = {
    ken: '検',
    buy: '買',
    han: '判',
    yahoo: 'ヤフオク',
    del: '消'
  };
  var ORDER = ['ken', 'buy', 'yahoo', 'han', 'del'];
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
      // 素早く2回押しても拡大しないようにする（指2本の拡大・縮小はそのまま使える）
      '*{touch-action:manipulation}',
      '.kaitori-action-row{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:6px!important;flex:1 1 auto!important;width:auto!important;min-width:0!important;box-sizing:border-box!important;padding:0!important;background:transparent!important;border:0!important}',
      '.kaitori-action-row.kaitori-action-row-inline{width:100%!important;padding:8px 0!important}',
      '.kaitori-action-btn{flex:0 1 44px!important;min-width:36px!important;width:44px!important;height:44px!important;min-height:44px!important;aspect-ratio:1/1!important;margin:0!important;padding:0 2px!important;border:0!important;border-radius:50%!important;box-sizing:border-box!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;color:#fff!important;font-size:16px!important;font-weight:700!important;line-height:1!important;text-align:center!important;text-decoration:none!important;white-space:nowrap!important;cursor:pointer!important;-webkit-tap-highlight-color:transparent}',
      '.kaitori-action-btn[data-kaitori-action="ken"]{background:' + COLORS.ken + '!important;color:#111827!important}',
      '.kaitori-action-btn[data-kaitori-action="han"]{background:' + COLORS.han + '!important;color:#fff!important}',
      '.kaitori-action-btn[data-kaitori-action="yahoo"]{background:' + COLORS.yahoo + '!important;color:#111827!important}',
      '.kaitori-action-btn[data-kaitori-action="del"]{background:' + COLORS.del + '!important;margin-left:12px!important}',
      '.kaitori-action-btn[data-kaitori-action="del"].kaitori-action-armed{background:#b42318!important}',
      '.kaitori-action-btn[data-kaitori-action="yahoo"]{font-size:11px!important;line-height:1.05!important;white-space:normal!important}',
      '.kaitori-action-btn.kaitori-action-seen{box-shadow:inset 0 0 0 3px rgba(255,255,255,.75)!important}',
      // 一覧は行を詰め、上の見出しも薄くして、商品を1画面に多く出す
      '#list .item{padding-top:7px!important;padding-bottom:7px!important}',
      '#list .item .n{line-height:1.35!important}',
      '#list .item .s{margin-top:2px!important}',
      'body.wait-view #list .item{margin-top:4px!important;margin-bottom:4px!important}',
      'header{padding-top:4px!important;padding-bottom:4px!important}',
      'header h1,header h2{margin-top:0!important;margin-bottom:2px!important}',
      '#msg:empty{display:none!important}'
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

  function searchWords(container) {
    var stop = /^(1円スタート|ショルダーバッグ|トートバッグ|ハンドバッグ|バッグ|レザー|PVC|ゴールド金具|シルバー金具|ブラウン|ブラック|ベージュ|ヴィンテージ|中古|美品|極美品)$/;
    return searchQuery(container).split(/\s+/).filter(function (w) { return w.length > 1 && !stop.test(w); }).slice(0, 4);
  }

  var KEY_STORE = 'kaitoriYahooAppId';

  function loadKeys() {
    try { return localStorage.getItem(KEY_STORE) || null; } catch (e) { return null; }
  }

  function make(tag, css, text) {
    var el = document.createElement(tag);
    if (css) el.style.cssText = css;
    if (text) el.textContent = text;
    return el;
  }

  var BTN = 'display:block;box-sizing:border-box;width:100%;padding:9px;border:0;border-radius:8px;text-align:center;font-size:14px;font-weight:700;text-decoration:none;';

  function newTab(text, url, css) {
    var a = make('a', BTN + css, text);
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  }

  function openPanel(container, mode) {
    var host = document.getElementById('itm');
    if (!host) return;
    var old = host.querySelector(':scope > .kaitori-buy-panel');
    if (old) old.remove();
    var panel = make('div', 'flex:0 0 52%;height:52vh;min-height:0;display:flex;flex-direction:column;background:#fff;border-top:4px solid ' + (mode === 'ken' ? '#65a30d' : '#dc2626'));
    panel.className = 'kaitori-buy-panel';
    var bar = make('div', 'flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 12px;border-bottom:1px solid #e5e7eb;font-size:13px;font-weight:700');
    var label = make('span', 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap', (mode === 'ken' ? '型の確認：' : '販売額(Yahoo!)：') + searchWords(container).join(' '));
    var close = make('button', 'flex:none;padding:7px 10px;border:0;border-radius:999px;background:#e5e7eb;color:#111827;font-size:13px;font-weight:700', '閉じる');
    close.type = 'button';
    close.onclick = function () { panel.remove(); };
    bar.appendChild(label); bar.appendChild(close);
    var body = make('div', 'flex:1 1 auto;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:8px 12px;color:#111827;font-size:14px');
    panel.appendChild(bar); panel.appendChild(body);
    host.appendChild(panel);
    searchItems(container, mode, body, searchWords(container));
  }

  function showSetup(container, mode, body, message) {
    body.textContent = '';
    body.appendChild(make('p', 'margin:0 0 8px', message || '下に画像と値段を並べるには、Yahoo!のClient IDを最初の1回だけ入れます。保存すると、どの端末でも使えます。'));
    var input = make('input', 'display:block;box-sizing:border-box;width:100%;margin:0 0 8px;padding:9px;border:1px solid #d1d5db;border-radius:8px;font-size:16px');
    input.placeholder = 'Client ID'; input.autocomplete = 'off'; input.autocapitalize = 'off'; input.spellcheck = false;
    body.appendChild(input);
    var save = make('button', BTN + 'background:#dc2626;color:#fff;margin:0 0 8px', '保存して表示');
    save.type = 'button';
    save.onclick = function () {
      var id = input.value.trim();
      if (!id) return;
      searchItems(container, mode, body, searchWords(container), id);
    };
    body.appendChild(save);
    body.appendChild(newTab('Yahoo!の登録画面を開く', 'https://e.developer.yahoo.co.jp/register', 'background:#f3f4f6;color:#111827'));
  }

  function searchItems(container, mode, body, words, typed) {
    // Client IDはApps Script側に保存する。以前このスマホに保存した分は、一度渡して引き継ぐ
    var id = typed || loadKeys() || '';
    body.textContent = '読み込み中…';
    var fail = function (e) {
      if (!body.isConnected) return;
      var msg = String((e && e.message) || e);
      if (!id && msg.indexOf('Client ID') >= 0) { showSetup(container, mode, body); return; }
      showSetup(container, mode, body, '読み込めませんでした（' + ((e && e.message) || e) + '）。少し待って押し直すか、Client IDを入れ直してください。');
    };
    try {
      window.google.script.run.withSuccessHandler(function (items) {
        if (!body.isConnected) return;
        items = items || [];
        if (id) { try { localStorage.removeItem(KEY_STORE); } catch (e) {} }
        if (!items.length && words.length > 2) { searchItems(container, mode, body, words.slice(0, 2)); return; }
        setTimeout(function () { showItems(container, mode, body, items); }, 0);
      }).withFailureHandler(fail).yahooSearch(id, words.join(' '));
    } catch (e) { fail(e); }
  }

  function priceSummary(label, items) {
    var p = items.map(function (i) { return Number(i.price); }).filter(function (n) { return n > 0; }).sort(function (x, y) { return x - y; });
    if (!p.length) return null;
    var n = p.length;
    var mid = n % 2 ? p[(n - 1) / 2] : Math.round((p[n / 2 - 1] + p[n / 2]) / 2);
    var yen = function (v) { return v.toLocaleString('ja-JP') + '円'; };
    return make('p', 'margin:0 0 6px;font-weight:700', label + ' 中央値 ' + yen(mid) + '（' + yen(p[0]) + '〜' + yen(p[n - 1]) + '・' + n + '件）');
  }

  function showItems(container, mode, body, items) {
    body.textContent = '';
    if (!items.length) {
      body.appendChild(make('p', 'margin:0 0 8px', 'Yahoo!ショッピングに該当する商品がありませんでした。'));
      return;
    }
    if (mode === 'raku') {
      [['中古', true], ['新品', false]].forEach(function (g) {
        var el = priceSummary(g[0], items.filter(function (i) { return !!i.used === g[1]; }));
        if (el) body.appendChild(el);
      });
    }
    var grid = make('div', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px');
    items.forEach(function (item) {
      var card = make('div', 'display:flex;flex-direction:column;gap:4px;border:1px solid #e5e7eb;border-radius:10px;padding:6px');
      if (/^https:\/\//.test(item.image || '')) {
        var img = make('img', 'width:100%;aspect-ratio:1/1;object-fit:contain');
        img.src = item.image; img.alt = item.name || ''; img.loading = 'lazy';
        card.appendChild(img);
      }
      card.appendChild(make('div', 'font-size:11px;line-height:1.3;height:2.6em;overflow:hidden', item.name));
      card.appendChild(make('div', 'font-size:15px;font-weight:700', (item.used ? '中古 ' : '新品 ') + Number(item.price).toLocaleString('ja-JP') + '円'));
      if (/^https:\/\//.test(item.url || '')) card.appendChild(newTab('移動', item.url, 'background:#2563eb;color:#fff'));
      grid.appendChild(card);
    });
    body.appendChild(grid);
    body.appendChild(newTab('Web Services by Yahoo! JAPAN', 'https://developer.yahoo.co.jp/sitemap/', 'background:none;color:#6b7280;font-size:11px;font-weight:400'));
  }

  function hideGooglePanels() {
    var host = document.getElementById('itm');
    if (!host) return;
    host.querySelectorAll('iframe').forEach(function (f) {
      if (!/google\.[^/]+\/search|images\.google/.test(f.src || '')) return;
      var panel = f.parentElement;
      while (panel && panel.parentElement !== host) panel = panel.parentElement;
      (panel || f).style.display = 'none';
    });
  }

  function makeBuy(container) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = TEXT.buy;
    b.setAttribute('aria-label', 'Yahoo!ショッピングの画像と値段を表示');
    b.onclick = function (ev) { ev.preventDefault(); ev.stopPropagation(); openPanel(container, 'raku'); };
    return b;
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
      if (key && key !== productKey) {
        productKey = key; productControls = {};
        // 前の商品の下画面も閉じる
        container.querySelectorAll('.kaitori-buy-panel').forEach(function (p) { p.remove(); });
      }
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
    if (!controls.buy) controls.buy = makeBuy(container);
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
    st.textContent = '.aiw{color:#dc2626 !important;background:#fff;border-radius:6px;padding:1px 4px;margin-right:3px}.kaitori-grade-box .condbtn{border-radius:12px !important;width:44px !important;height:44px !important}';
    document.head.appendChild(st);
  }

  // ホーム画面アプリでヤフオクを開いて戻ると、画面の高さが縮んだままになり下に余白が出る。
  // 縮まない高さ(lvh)を指定し、戻ったときに並べ直させる
  var fillHooked = false;
  function fillScreen(w) {
    var d = w.document;
    if (w.CSS && w.CSS.supports('height', '100lvh')) {
      d.documentElement.style.height = '100lvh';
      d.body.style.height = '100lvh';
    }
    if (fillHooked) return;
    fillHooked = true;
    var redo = function () {
      if (d.visibilityState === 'hidden') return;
      [50, 400, 1000].forEach(function (ms) {
        setTimeout(function () {
          d.body.style.display = 'block';
          void d.body.offsetHeight;
          d.body.style.display = '';
          w.scrollTo(0, 0);
        }, ms);
      });
    };
    d.addEventListener('visibilitychange', redo);
    w.addEventListener('pageshow', redo);
    w.addEventListener('focus', redo);
  }

  // ホーム画面アプリでは上端がぼやけるので、上の帯を下げる
  // （app.html が端末に古いまま残っていても効くように、ここで指定する）
  function lowerTopBar() {
    var bar = parentBar();
    if (!bar) return;
    var w = window.parent;
    if (w.navigator.standalone || (w.matchMedia && w.matchMedia('(display-mode: standalone)').matches)) {
      bar.style.paddingTop = '20px';
      fillScreen(w);
    }
  }

  // ボタンを上へ移したあとの空の枠が、下に白い余白として残らないようにする
  function collapseEmptyBlocks() {
    var host = document.getElementById('itm');
    if (!host || !host.offsetHeight) return;
    Array.prototype.forEach.call(host.children, function (el) {
      if (/^(SCRIPT|STYLE)$/.test(el.tagName)) return;
      if (el.getAttribute('data-kaitori-empty')) { el.style.display = ''; el.removeAttribute('data-kaitori-empty'); }
      if (!el.offsetHeight || norm(el.innerText)) return;
      var content = el.matches('img,iframe,video,canvas,svg,input,select,textarea,button') ||
        Array.prototype.some.call(el.querySelectorAll('img,iframe,video,canvas,svg,input,select,textarea,button,a'),
          function (c) { return c.offsetWidth && c.offsetHeight; });
      if (content) return;
      el.setAttribute('data-kaitori-empty', '1');
      el.style.display = 'none';
    });
  }

  // メールのリンクから開くと、端末に残っていた古い一覧（終了待ちなど）で商品画面が出る。
  // 新しい一覧で状態か査定額が変わったら、開いている商品画面を描き直して金額を出す
  function refreshOpenItem() {
    var cur = window.itemJ;
    if (!document.getElementById('itm') || !cur || !Array.isArray(window.lastA) || typeof window.openItem !== 'function') return;
    var fresh = null;
    for (var i = 0; i < window.lastA.length; i++) {
      var x = window.lastA[i];
      if (cur.url ? x.url === cur.url : (String(x.row) === String(cur.row) && x.title === cur.title)) { fresh = x; break; }
    }
    if (!fresh || fresh === cur) return;
    var sig = function (j) { return [j.status, j.bid, !!j.busy].join('|'); };
    if (sig(fresh) === sig(cur)) return;
    var body = document.getElementById('itmb');
    var top = body ? body.scrollTop : 0;
    productKey = ''; // 前の状態のボタンは引き継がない
    window.openItem(fresh);
    body = document.getElementById('itmb');
    if (body) body.scrollTop = top;
  }

  // 「一覧へ」の右の空きに「コピー」ボタンを置き、出品ページのURLをコピーする
  function showCopyButton() {
    var host = document.getElementById('itm');
    if (!host) return;
    var back = findBack(host);
    if (!back || !back.parentElement) return;
    var header = back.parentElement;
    var btn = header.querySelector(':scope > .kaitori-copy-url');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kaitori-copy-url';
      btn.textContent = 'コピー';
      btn.style.cssText = 'flex:none;margin-left:8px;margin-right:auto;padding:9px 14px;border:0;border-radius:999px;background:#e5e7eb;color:#111827;font-size:14px;font-weight:700;cursor:pointer;-webkit-tap-highlight-color:transparent';
      btn.onclick = function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var url = window.itemJ && window.itemJ.url ? String(window.itemJ.url) : '';
        if (!url) return;
        var done = function () {
          btn.textContent = 'コピー済み';
          setTimeout(function () { btn.textContent = 'コピー'; }, 1500);
        };
        var fallback = function () {
          var ta = document.createElement('textarea');
          ta.value = url;
          ta.style.cssText = 'position:fixed;left:-9999px;top:0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); done(); } catch (e) {}
          ta.remove();
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(done, fallback);
        } else {
          fallback();
        }
      };
    }
    if (btn.parentElement !== header) back.insertAdjacentElement('afterend', btn);
  }

  // 「選ぶ」：一覧にあるブランドだけをプルに出し、選んだブランドの品だけを表示する（待ち・結果の両方）
  var pickBrand = '';
  var BRAND_NAMES = [['ルイ・ヴィトン', /ヴィトン|LOUIS ?VUITTON|\bLV\b/i], ['シャネル', /シャネル|CHANEL/i], ['エルメス', /エルメス|HERMES/i], ['グッチ', /グッチ|GUCCI/i], ['ディオール', /ディオール|DIOR/i], ['フェンディ', /フェンディ|FENDI/i], ['プラダ', /プラダ|PRADA/i], ['ロエベ', /ロエベ|LOEWE/i], ['セリーヌ', /セリーヌ|CELINE/i], ['バレンシアガ', /バレンシアガ|BALENCIAGA/i], ['サンローラン', /サンローラン|SAINT ?LAURENT|YSL/i], ['ボッテガ', /ボッテガ|BOTTEGA/i], ['バーバリー', /バーバリー|BURBERRY/i], ['フェラガモ', /フェラガモ|FERRAGAMO/i], ['カルティエ', /カルティエ|CARTIER/i], ['クロエ', /クロエ|CHLOE|CHLOÉ/i], ['ミュウミュウ', /ミュウミュウ|MIU ?MIU/i], ['ジバンシィ', /ジバンシ|GIVENCHY/i], ['ジミーチュウ', /ジミー ?チュウ|JIMMY ?CHOO/i], ['コーチ', /コーチ|COACH/i], ['カシオ', /カシオ|CASIO|G-?SHOCK|Gショック/i], ['セイコー', /セイコー|SEIKO/i], ['シチズン', /シチズン|CITIZEN/i]];

  function brandName(s) {
    for (var i = 0; i < BRAND_NAMES.length; i++) if (BRAND_NAMES[i][1].test(s)) return BRAND_NAMES[i][0];
    return '';
  }

  function rowBrand(el) {
    var item = itemFor(el.querySelector('[data-r]') || el);
    var own = item ? cleanPart(item.brand) : '';
    var t = el.querySelector('.n');
    return brandName(own) || own || brandName((item && item.title) || (t && t.textContent) || el.textContent) || 'その他';
  }

  function brandPicker() {
    var list = document.getElementById('list');
    var del = document.getElementById('delSel');
    if (!list || !del) return;
    var wrap = document.getElementById('kaitori-brand-pick');
    if (!wrap) {
      wrap = document.createElement('span');
      wrap.id = 'kaitori-brand-pick';
      wrap.style.cssText = 'position:relative;display:inline-flex;min-width:0';
      var face = document.createElement('button');
      face.type = 'button';
      face.className = del.className;
      face.textContent = '選ぶ';
      var sel = document.createElement('select');
      sel.setAttribute('aria-label', 'ブランドを選ぶ');
      sel.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;font-size:16px;cursor:pointer';
      sel.onchange = function () {
        pickBrand = sel.value;
        var un = document.getElementById('unSel');
        if (un && !un.disabled) un.click();
        brandPicker();
      };
      wrap.appendChild(face);
      wrap.appendChild(sel);
    }
    // 査定と削除の間に置く（並び順がどちらでも間に入る）
    var flaw = document.getElementById('flawSel');
    var ref = del;
    if (flaw && flaw.parentNode === del.parentNode && (del.compareDocumentPosition(flaw) & 4)) ref = flaw;
    if (wrap.nextSibling !== ref) ref.parentNode.insertBefore(wrap, ref);
    // 大きさは隣の削除ボタンにそろえる
    var cs = getComputedStyle(del);
    var fb = wrap.querySelector('button');
    if (cs.display !== 'none') {
      if (wrap.style.flex !== cs.flex) wrap.style.flex = cs.flex;
      ['fontSize', 'fontWeight', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius', 'minHeight', 'height'].forEach(function (p) {
        if (fb.style[p] !== cs[p]) fb.style[p] = cs[p];
      });
      fb.style.width = '100%';
      fb.style.margin = '0';
      fb.style.whiteSpace = 'nowrap';
    }

    var rows = list.querySelectorAll('.item');
    var names = [], count = {}, brands = [];
    Array.prototype.forEach.call(rows, function (el) {
      var b = rowBrand(el);
      brands.push(b);
      if (!count[b]) names.push(b);
      count[b] = (count[b] || 0) + 1;
    });
    if (pickBrand && !count[pickBrand]) pickBrand = '';
    Array.prototype.forEach.call(rows, function (el, i) {
      var hide = !!pickBrand && brands[i] !== pickBrand;
      if (hide) { el.style.setProperty('display', 'none', 'important'); el.setAttribute('data-kaitori-off', '1'); }
      else if (el.getAttribute('data-kaitori-off')) { el.style.removeProperty('display'); el.removeAttribute('data-kaitori-off'); }
    });
    // 絞り込み中の「すべて選ぶ」は、隠れた品まで選んで削除しかねないので隠す
    var all = document.getElementById('allSel');
    if (all) {
      var v = pickBrand ? 'none' : '';
      if (all.style.display !== v) all.style.display = v;
    }

    var box = wrap.querySelector('select');
    names.sort(function (a, b) { return count[b] - count[a]; });
    var key = names.map(function (n) { return n + count[n]; }).join('|');
    // 開いている最中に作り直すと閉じるので、中身が変わったときだけ
    if (box.getAttribute('data-key') !== key) {
      box.setAttribute('data-key', key);
      box.textContent = '';
      [''].concat(names).forEach(function (n) {
        var o = document.createElement('option');
        o.value = n;
        o.textContent = n ? n + '（' + count[n] + '）' : 'すべて（' + rows.length + '）';
        box.appendChild(o);
      });
    }
    if (box.value !== pickBrand) box.value = pickBrand;
    var label = pickBrand || '選ぶ';
    var btn = wrap.querySelector('button');
    if (btn.textContent !== label) btn.textContent = label;
  }


  // 「判」の参考写真一覧：枠は緑1本だけにし、偽物は「偽」、比較は「比較」を左上に付ける
  // 画面は「このメモごと削除」のあるメモ一覧とは限らない（商品画面内の参考写真一覧もある）ため、
  // 緑・赤・赤緑しまの外枠を持つ写真そのものを探して直す
  function frameInfo(el) {
    var cs = getComputedStyle(el);
    var bg = String(cs.backgroundImage || '') + ' ' + String(cs.borderImageSource || '');
    var striped = /gradient/.test(bg) && /(220|239|185|153|255),\s*(38|68|28|27|0)/.test(bg);
    var m = String(cs.borderTopColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    var w = parseFloat(cs.borderTopWidth) || 0;
    if ((!m || w < 1) && cs.outlineStyle && cs.outlineStyle !== 'none') {
      var om = String(cs.outlineColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (om) { m = om; w = parseFloat(cs.outlineWidth) || 2; }
    }
    if (!m || w < 1) {
      var bm = String(cs.backgroundColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
      if (bm && (bm[4] === undefined || +bm[4] > 0)) { m = bm; w = 2; }
    }
    if ((!m || w < 1) && cs.boxShadow && cs.boxShadow !== 'none') {
      var sm = String(cs.boxShadow).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (sm) { m = sm; w = 2; }
    }
    var color = '';
    if (m && w >= 1 && cs.borderTopStyle !== 'none') {
      var r = +m[1], g = +m[2], b = +m[3];
      if (r > 150 && g < 110 && b < 110) color = 'red';
      else if (g > 90 && r < 130 && b < 160) color = 'green';
      else if (b > 150 && r < 110) color = 'blue';
    }
    return { striped: striped, color: color, width: w };
  }
  function memoFramesIn(root, document) {
    document = document || root.ownerDocument || root;
    // 参考写真パネル（検索欄「例：リベット」）内の写真は、内側の枠をCSSでも消す
    root.querySelectorAll('input').forEach(function (inp) {
      if (String(inp.placeholder || '').indexOf('リベット') < 0) return;
      var panel = inp.parentElement;
      while (panel && panel.parentElement && panel.querySelectorAll('img').length < 2) panel = panel.parentElement;
      if (panel) panel.classList.add('kaitori-memo-panel');
    });
    if (!document.getElementById('kaitori-frame-force-style')) {
      var fst2 = document.createElement('style');
      fst2.id = 'kaitori-frame-force-style';
      fst2.textContent = 'img{border-color:#2563eb!important;outline-color:#2563eb!important}';
      (document.head || document.documentElement).appendChild(fst2);
    }
    if (!document.getElementById('kaitori-memo-panel-style')) {
      var mst = document.createElement('style');
      mst.id = 'kaitori-memo-panel-style';
      mst.textContent = '.kaitori-memo-panel img{border:0!important;outline:0!important;box-shadow:none!important}';
      (document.head || document.documentElement).appendChild(mst);
    }
    root.querySelectorAll('div,span,a,figure').forEach(function (el) {
      if (el.querySelector('img')) return;
      var cs = document.defaultView.getComputedStyle(el);
      if (!/url\(/.test(String(cs.backgroundImage || ''))) return;
      var info = frameInfo(el);
      var t = norm(el.parentElement ? el.parentElement.textContent : '');
      var prevT = el.previousElementSibling ? norm(el.previousElementSibling.textContent) : '';
      if (prevT && prevT.length < 120) t = prevT;
      if (!info.color && !info.striped && !/参考写真/.test(norm(document.body ? document.body.textContent : '').slice(0, 8000))) return;
      var kind = info.striped || /本物偽物比較|Real|Fake/.test(t) ? 'cmp' : (info.color === 'red' || /[:：]偽物/.test(t) ? 'x' : (/本物/.test(t) ? 'o' : 'cmp'));
      el.style.setProperty('border', '5px solid #2563eb', 'important');
      el.style.setProperty('outline', '0', 'important');
      el.style.setProperty('box-shadow', 'none', 'important');
      if (cs.position === 'static') el.style.position = 'relative';
      if ((kind === 'x' || kind === 'cmp') && !el.querySelector(':scope > .kaitori-frame-label')) {
        var lab = document.createElement('span');
        lab.className = 'kaitori-frame-label';
        lab.textContent = kind === 'x' ? '偽' : '比較';
        lab.style.cssText = 'position:absolute;top:4px;left:4px;z-index:5;background:#dc2626;color:#fff;font-size:12px;font-weight:700;line-height:1;padding:3px 6px;border-radius:6px;pointer-events:none';
        el.appendChild(lab);
      }
    });
    root.querySelectorAll('div,p,span,li,figure').forEach(function (capEl) {
      var t = norm(capEl.textContent);
      if (!t || t.length > 60 || capEl.children.length > 2) return;
      if (!/参考写真/.test(norm(document.body ? document.body.textContent : '').slice(0, 8000))) return;
      var nxt = capEl.nextElementSibling;
      if (!nxt) return;
      var r = nxt.getBoundingClientRect();
      if (r.width < 80 || r.height < 60) return;
      if (/本物/.test(t) && !/本物偽物比較/.test(t)) return;
      var kind = /[:：]偽物/.test(t) ? 'x' : 'cmp';
      nxt.style.setProperty('border', '5px solid #2563eb', 'important');
      if (!nxt.querySelector(':scope > .kaitori-frame-label')) {
        if (getComputedStyle(nxt).position === 'static') nxt.style.position = 'relative';
        var lab = document.createElement('span');
        lab.className = 'kaitori-frame-label';
        lab.textContent = kind === 'x' ? '偽' : '比較';
        lab.style.cssText = 'position:absolute;top:4px;left:4px;z-index:5;background:#dc2626;color:#fff;font-size:12px;font-weight:700;line-height:1;padding:3px 6px;border-radius:6px;pointer-events:none';
        nxt.appendChild(lab);
      }
    });
    root.querySelectorAll('canvas').forEach(function (cv) {
      var r = cv.getBoundingClientRect();
      if (r.width < 80 || r.height < 60) return;
      if (!/参考写真/.test(norm(document.body ? document.body.textContent : '').slice(0, 8000))) return;
      var t = norm(cv.parentElement ? cv.parentElement.textContent : '');
      var prev = cv.previousElementSibling ? norm(cv.previousElementSibling.textContent) : '';
      if (prev && prev.length < 120) t = prev;
      var kind = /[:：]偽物/.test(t) ? 'x' : (/本物/.test(t) && !/本物偽物比較/.test(t) ? 'o' : 'cmp');
      var host = cv.parentElement || cv;
      host.style.setProperty('border', '5px solid #2563eb', 'important');
      if (kind !== 'o' && !host.querySelector(':scope > .kaitori-frame-label')) {
        if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
        var lab = document.createElement('span');
        lab.className = 'kaitori-frame-label';
        lab.textContent = kind === 'x' ? '偽' : '比較';
        lab.style.cssText = 'position:absolute;top:4px;left:4px;z-index:5;background:#dc2626;color:#fff;font-size:12px;font-weight:700;line-height:1;padding:3px 6px;border-radius:6px;pointer-events:none';
        host.appendChild(lab);
      }
    });
    root.querySelectorAll('img').forEach(function (img) {
      // 写真1枚だけを含む入れ物を上へたどる（隣の写真の見出しを拾わないため）
      var chain = [img], el = img.parentElement;
      while (el && el !== document.body && el !== root && chain.length < 7 && el.querySelectorAll('img').length === 1) {
        chain.push(el);
        el = el.parentElement;
      }
      var outer = null, outerInfo = null;
      chain.forEach(function (node) {
        if (node === img) return;
        var info = frameInfo(node);
        if (info.striped || info.color) { outer = node; outerInfo = info; }
      });
      if (!outer) {
        // 参考写真（見出しに本物・偽物・比較）で枠が画像自体に入っている場合は、
        // 画像の縁を切り取って青・赤枠を隠し、緑枠1本と表示を付ける
        var cap = '';
        chain.forEach(function (node) { var t = norm(node.textContent); if (t && t.length < 120) cap = t; });
        var prev = img.previousElementSibling;
        if (prev) { var pt = norm(prev.textContent); if (pt && pt.length < 120) cap = pt; }
        if (img.parentElement && img.parentElement.previousElementSibling) { var pt2 = norm(img.parentElement.previousElementSibling.textContent); if (pt2 && pt2.length < 120) cap = pt2; }
        var anc = img.parentElement, hops = 0;
        while (anc && hops < 4) { var at = norm(anc.textContent); if (!/本物|偽物|比較|Real|Fake/.test(cap) && at && at.length < 200 && /本物|偽物|比較|Real|Fake/.test(at)) cap = at; anc = anc.parentElement; hops++; }
        var nm = [img.getAttribute('alt'), img.getAttribute('title'), img.getAttribute('data-name')].join(' ');
        if (/本物|偽物|比較|Real|Fake/.test(cap) || /本物|偽物|比較/.test(nm) || /参考写真/.test(norm(document.body ? document.body.textContent : '').slice(0, 8000))) {
          var kind2 = /本物偽物比較|Real|Fake/.test(cap + nm) || /^比較/.test(cap) ? 'cmp' : (/[:：]偽物/.test(cap) || (/偽物/.test(nm) && !/本物(参考)?\d*$/.test(nm.replace(/\.(jpe?g|png)$/i, ''))) ? 'x' : 'o');
          if (kind2 === 'o') {
            // 比較画像は見出しに印がないことがあるため、画像内のオレンジ枠で見分ける
            try {
              var cv = document.createElement('canvas'); cv.width = 60; cv.height = 60;
              var cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, 60, 60);
              var px = cx.getImageData(0, 0, 60, 60).data, orange = 0;
              for (var pi = 0; pi < px.length; pi += 4) { if (px[pi] > 200 && px[pi+1] > 80 && px[pi+1] < 180 && px[pi+2] < 80) orange++; }
              if (orange > 10 || !/本物|偽物/.test(cap)) kind2 = 'cmp';
            } catch (e) {}
          }
          if (kind2 === 'o') { img.style.removeProperty('clip-path'); return; }
          img.style.setProperty('clip-path', 'inset(7%)', 'important');
          img.style.setProperty('border', '0', 'important');
          if (img.parentElement) img.parentElement.style.setProperty('border', '5px solid #2563eb', 'important');
          img.style.setProperty('outline', '0', 'important');
          img.style.setProperty('box-shadow', 'none', 'important');
          if ((kind2 === 'x' || kind2 === 'cmp') && img.parentElement && !img.parentElement.querySelector(':scope > .kaitori-frame-label')) {
            if (document.defaultView.getComputedStyle(img.parentElement).position === 'static') img.parentElement.style.position = 'relative';
            var lab2 = document.createElement('span');
            lab2.className = 'kaitori-frame-label';
            lab2.textContent = kind2 === 'x' ? '偽' : '比較';
            lab2.style.cssText = 'position:absolute;top:4px;left:4px;z-index:5;background:#dc2626;color:#fff;font-size:12px;font-weight:700;line-height:1;padding:3px 6px;border-radius:6px;pointer-events:none';
            img.parentElement.appendChild(lab2);
          }
          return;
        }
        // 拡大表示など、写真自体に赤・青枠が付いている場合も緑1本にする
        var ics = document.defaultView.getComputedStyle(img);
        var im = String(ics.borderTopColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        var iw = parseFloat(ics.borderTopWidth) || 0;
        if ((!im || iw < 1) && ics.outlineStyle && ics.outlineStyle !== 'none') {
          im = String(ics.outlineColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
          iw = parseFloat(ics.outlineWidth) || 2;
        }
        if (!im || iw < 1) return;
        var ir = +im[1], ig = +im[2], ib = +im[3];
        var isRed = ir > 150 && ig < 110 && ib < 110;
        var isBlue = ib > 150 && ir < 110;
        if (!isRed && !isBlue) return;
        img.style.setProperty('border', '5px solid #2563eb', 'important');
        img.style.setProperty('outline', '0', 'important');
        img.style.setProperty('box-shadow', 'none', 'important');
        if (isRed && img.parentElement && !img.parentElement.querySelector(':scope > .kaitori-frame-label')) {
          if (document.defaultView.getComputedStyle(img.parentElement).position === 'static') img.parentElement.style.position = 'relative';
          var flab = document.createElement('span');
          flab.className = 'kaitori-frame-label';
          flab.textContent = '偽';
          flab.style.cssText = 'position:absolute;top:4px;left:4px;z-index:5;background:#dc2626;color:#fff;font-size:12px;font-weight:700;line-height:1;padding:3px 6px;border-radius:6px;pointer-events:none';
          img.parentElement.appendChild(flab);
        }
        return;
      }
      // 内側の赤枠＝偽物、青枠＝本物。その意味を消す前に読み取る
      var innerRed = false;
      chain.forEach(function (node) {
        if (node === outer) return;
        var cs = document.defaultView.getComputedStyle(node);
        var vals = [cs.borderTopColor, cs.outlineColor, cs.backgroundColor, cs.boxShadow].join(' ');
        var mm = vals.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g) || [];
        mm.forEach(function (v) {
          var c = v.match(/(\d+),\s*(\d+),\s*(\d+)/);
          if (c && +c[1] > 150 && +c[2] < 110 && +c[3] < 110) innerRed = true;
        });
      });
      var label = '';
      chain.forEach(function (node) {
        var t = norm(node.textContent);
        if (t && t.length < 120) label = t;
      });
      var name = [img.getAttribute('alt'), img.getAttribute('title'), img.getAttribute('data-name')].join(' ');
      var kind = 'o';
      if (outerInfo.striped || name.indexOf('本物偽物比較') >= 0 || label.indexOf('本物偽物比較') >= 0 || /^比較/.test(label)) kind = 'cmp';
      else if (innerRed || outerInfo.color === 'red' || (/偽物/.test(name) && !/本物(参考)?\d*$/.test(name.replace(/\.(jpe?g|png)$/i, ''))) || (/[:：]偽物/.test(label) && !/本物(参考)?\d*$/.test(label))) kind = 'x';
      // 内側の青枠など、外枠より内側の枠は全部消す
      var node = img;
      while (node && node !== outer) {
        node.style.setProperty('border', '0', 'important');
        node.style.setProperty('outline', '0', 'important');
        node.style.setProperty('box-shadow', 'none', 'important');
        node.style.setProperty('background-image', 'none', 'important');
        if (node !== img) {
          node.style.setProperty('background-color', 'transparent', 'important');
          node.style.setProperty('padding', '0', 'important');
        }
        node = node.parentElement;
      }
      outer.style.setProperty('border', '5px solid #2563eb', 'important');
      outer.style.setProperty('border-image', 'none', 'important');
      outer.style.setProperty('background-image', 'none', 'important');
      outer.style.setProperty('outline', '0', 'important');
      outer.style.setProperty('box-shadow', 'none', 'important');
      if (outerInfo.striped) outer.style.setProperty('padding', '0', 'important');
      outer.classList.add('kaitori-frame-one');
      if (!document.getElementById('kaitori-frame-one-style')) {
        var fst = document.createElement('style');
        fst.id = 'kaitori-frame-one-style';
        fst.textContent = '.kaitori-frame-one::before,.kaitori-frame-one::after{border:0!important;outline:0!important;box-shadow:none!important;background:none!important}.kaitori-frame-one img{border:0!important;outline:0!important;box-shadow:none!important}';
        (document.head || document.documentElement).appendChild(fst);
      }
      if (document.defaultView.getComputedStyle(outer).position === 'static') outer.style.position = 'relative';
      if ((kind === 'x' || kind === 'cmp') && !outer.querySelector(':scope > .kaitori-frame-label')) {
        var lab = document.createElement('span');
        lab.className = 'kaitori-frame-label';
        lab.textContent = kind === 'x' ? '偽' : '比較';
        lab.style.cssText = 'position:absolute;top:4px;left:4px;z-index:5;background:#dc2626;color:#fff;font-size:12px;font-weight:700;line-height:1;padding:3px 6px;border-radius:6px;pointer-events:none';
        outer.appendChild(lab);
      }
    });
    try {
      root.querySelectorAll('*').forEach(function (el) {
        if (el.shadowRoot) memoFramesIn(el.shadowRoot, document);
      });
    } catch (e) {}
  }

  function memoFrames() {
    var seen = [];
    function walk(doc, depth) {
      if (!doc || depth > 4 || seen.indexOf(doc) >= 0) return;
      seen.push(doc);
      try { memoFramesIn(doc); } catch (e) {}
      try {
        doc.querySelectorAll('iframe').forEach(function (f) {
          try { walk(f.contentDocument, depth + 1); } catch (e) {}
        });
      } catch (e) {}
    }
    walk(document, 0);
    try {
      var pd = window.parent && window.parent !== window ? window.parent.document : null;
      if (pd && pd !== document) walk(pd, 0);
    } catch (e) {}
  }

  function scan() {
    try { memoFrames(); } catch (e) {}
    lowerTopBar();
    ensureAiRed();
    if (scanning) return;
    scanning = true;
    try {
      installStyle();
      refreshOpenItem();
      candidateContainers().forEach(transform);
      showCopyButton();
      moveGradeButtons();
      hideStrayButtons();
      collapseEmptyBlocks();
      cleanupTopBar();
      brandPicker();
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

  // 「検」はアプリ内に埋め込まず、Googleの画像検索を新しい画面で直接開く
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest('[data-kaitori-action="ken"]');
    if (!b || b.getAttribute('aria-label') === '確認済みにする') return;
    var host = document.getElementById('itm');
    var q = host && searchQuery(host);
    if (!q) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    var a = document.createElement('a');
    a.href = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, true);

  // 「一覧へ」で商品画面が閉じないときの予備。閉じ直し、だめなら一覧を読み込み直す
  document.addEventListener('click', function (ev) {
    var host = document.getElementById('itm');
    var back = host && findBack(host);
    if (!back || !back.contains(ev.target)) return;
    var open = function () { return host.isConnected && host.offsetParent !== null || host.getClientRects().length > 0; };
    setTimeout(function () {
      if (!open()) return;
      try { if (typeof window.closeItem === 'function') window.closeItem(); } catch (e) {}
      setTimeout(function () {
        if (!open()) return;
        var w = window.parent;
        w.history.replaceState(null, '', w.location.pathname);
        w.location.reload();
      }, 300);
    }, 600);
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
