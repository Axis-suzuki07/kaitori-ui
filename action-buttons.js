(function () {
  'use strict';
  if (window.__kaitoriActionButtons) return;
  window.__kaitoriActionButtons = true;

  var LABELS = {
    '検': 'ken',
    '判': 'han',
    '消': 'del',
    '確定': 'del',
    'ヤフオク': 'yahoo',
    'ヤフオクで開く': 'yahoo',
    '出品ページを開く': 'yahoo'
  };
  var COLORS = {
    ken: '#84cc16',
    rakuten: '#dc2626',
    han: '#2563eb',
    yahoo: '#facc15',
    del: '#374151'
  };
  var TEXT = {
    ken: '検',
    rakuten: '楽',
    han: '判',
    yahoo: 'ヤフオク',
    del: '消'
  };
  var ORDER = ['ken', 'rakuten', 'yahoo', 'han', 'del'];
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

  function controlsIn(root) {
    var out = {};
    var els = root.querySelectorAll('button,a,[role="button"],span,div');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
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


  function searchWords(container) {
    var stop = /^(1円スタート|ショルダーバッグ|トートバッグ|ハンドバッグ|バッグ|レザー|PVC|ゴールド金具|シルバー金具|ブラウン|ブラック|ベージュ|ヴィンテージ|中古|美品|極美品)$/;
    return searchQuery(container).split(/\s+/).filter(function (w) { return w.length > 1 && !stop.test(w); }).slice(0, 4);
  }

  function rakutenImageUrl(container) {
    return 'https://www.google.com/search?tbm=isch&hl=ja&gl=jp&q=' + encodeURIComponent(searchWords(container).join(' ') + ' site:item.rakuten.co.jp');
  }

  var KEY_STORE = 'kaitoriRakutenKeys';

  function loadKeys() {
    try {
      var k = JSON.parse(localStorage.getItem(KEY_STORE) || 'null');
      return k && k.id && k.key ? k : null;
    } catch (e) { return null; }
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
    if (!host) { window.open(rakutenImageUrl(container), '_blank', 'noopener'); return; }
    var old = host.querySelector(':scope > .kaitori-rakuten-panel');
    if (old) old.remove();
    var panel = make('div', 'flex:0 0 52%;height:52vh;min-height:0;display:flex;flex-direction:column;background:#fff;border-top:4px solid ' + (mode === 'ken' ? '#65a30d' : '#dc2626'));
    panel.className = 'kaitori-rakuten-panel';
    var bar = make('div', 'flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 12px;border-bottom:1px solid #e5e7eb;font-size:13px;font-weight:700');
    var label = make('span', 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap', (mode === 'ken' ? '型の確認：' : '販売額：') + searchWords(container).join(' '));
    var close = make('button', 'flex:none;padding:7px 10px;border:0;border-radius:999px;background:#e5e7eb;color:#111827;font-size:13px;font-weight:700', '閉じる');
    close.type = 'button';
    close.onclick = function () { panel.remove(); };
    bar.appendChild(label); bar.appendChild(close);
    var body = make('div', 'flex:1 1 auto;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:8px 12px;color:#111827;font-size:14px');
    panel.appendChild(bar); panel.appendChild(body);
    host.appendChild(panel);
    if (loadKeys()) searchItems(container, mode, body, searchWords(container));
    else showSetup(container, mode, body);
  }

  function showSetup(container, mode, body, message) {
    body.textContent = '';
    body.appendChild(make('p', 'margin:0 0 8px', message || '下に画像と値段を並べるには、楽天の登録情報を最初の1回だけ入れます。このスマホの中にだけ保存します。'));
    var inputs = ['applicationId（アプリID）', 'accessKey（アクセスキー）'].map(function (name) {
      var i = make('input', 'display:block;box-sizing:border-box;width:100%;margin:0 0 8px;padding:9px;border:1px solid #d1d5db;border-radius:8px;font-size:16px');
      i.placeholder = name; i.autocomplete = 'off'; i.autocapitalize = 'off'; i.spellcheck = false;
      body.appendChild(i);
      return i;
    });
    var save = make('button', BTN + 'background:#dc2626;color:#fff;margin:0 0 8px', '保存して表示');
    save.type = 'button';
    save.onclick = function () {
      var id = inputs[0].value.trim(), key = inputs[1].value.trim();
      if (!id || !key) return;
      try { localStorage.setItem(KEY_STORE, JSON.stringify({ id: id, key: key })); }
      catch (e) { showSetup(container, mode, body, 'このブラウザでは保存できませんでした。'); return; }
      searchItems(container, mode, body, searchWords(container));
    };
    body.appendChild(save);
    body.appendChild(newTab('楽天の登録画面を開く', 'https://webservice.rakuten.co.jp/', 'background:#f3f4f6;color:#111827;margin:0 0 8px'));
    body.appendChild(newTab('登録せず画像検索を別タブで開く', rakutenImageUrl(container), 'background:#f3f4f6;color:#111827'));
  }

  function searchItems(container, mode, body, words) {
    var keys = loadKeys();
    body.textContent = '読み込み中…';
    var url = 'https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20260701?format=json&formatVersion=2&hits=30&imageFlag=1' +
      '&applicationId=' + encodeURIComponent(keys.id) + '&accessKey=' + encodeURIComponent(keys.key) +
      '&keyword=' + encodeURIComponent(words.join(' '));
    fetch(url).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    }).then(function (data) {
      if (!body.isConnected) return;
      var items = data.items || data.Items || [];
      if (!items.length && words.length > 2) { searchItems(container, mode, body, words.slice(0, 2)); return; }
      showItems(container, mode, body, items);
    }).catch(function (e) {
      if (!body.isConnected) return;
      showSetup(container, mode, body, '読み込めませんでした（' + e.message + '）。少し待って「楽」か「検」を押し直すか、登録情報を入れ直してください。');
    });
  }

  function showItems(container, mode, body, items) {
    body.textContent = '';
    if (!items.length) {
      body.appendChild(make('p', 'margin:0 0 8px', '楽天に該当する商品がありませんでした。'));
      body.appendChild(newTab('画像検索を別タブで開く', rakutenImageUrl(container), 'background:#f3f4f6;color:#111827'));
      return;
    }
    if (mode === 'raku') {
      var prices = items.map(function (i) { return Number(i.itemPrice); }).filter(function (n) { return n > 0; }).sort(function (x, y) { return x - y; });
      if (prices.length) {
        var n = prices.length;
        var mid = n % 2 ? prices[(n - 1) / 2] : Math.round((prices[n / 2 - 1] + prices[n / 2]) / 2);
        body.appendChild(make('p', 'margin:0 0 8px;font-weight:700',
          '中央値 ' + mid.toLocaleString('ja-JP') + '円（' + prices[0].toLocaleString('ja-JP') + '〜' + prices[n - 1].toLocaleString('ja-JP') + '円・' + n + '件・新品や付属品も含む）'));
      }
    }
    var grid = make('div', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px');
    items.forEach(function (item) {
      var card = make('div', 'display:flex;flex-direction:column;gap:4px;border:1px solid #e5e7eb;border-radius:10px;padding:6px');
      var src = (item.mediumImageUrls || [])[0];
      src = src && (src.imageUrl || src);
      if (src) {
        var img = make('img', 'width:100%;aspect-ratio:1/1;object-fit:contain');
        img.src = String(src).replace(/_ex=\d+x\d+/, '_ex=400x400');
        img.alt = item.itemName || '';
        card.appendChild(img);
      }
      card.appendChild(make('div', 'font-size:11px;line-height:1.3;height:2.6em;overflow:hidden', item.itemName));
      card.appendChild(make('div', 'font-size:15px;font-weight:700', Number(item.itemPrice).toLocaleString('ja-JP') + '円'));
      if (/^https:\/\//.test(item.itemUrl || '')) card.appendChild(newTab('移動', item.itemUrl, 'background:#2563eb;color:#fff'));
      grid.appendChild(card);
    });
    body.appendChild(grid);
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

  // 「検」は元の動き（確認の印）を残したまま、楽天の登録後は下の画面を自前の一覧に差し替える
  function hookKen(el, container) {
    if (el.getAttribute('data-kaitori-ken')) return;
    el.setAttribute('data-kaitori-ken', '1');
    el.addEventListener('click', function () {
      if (!loadKeys()) return;
      setTimeout(function () { hideGooglePanels(); openPanel(container, 'ken'); }, 300);
    }, true);
  }

  function makeRakuten(container) {
    var a = document.createElement('a');
    a.textContent = TEXT.rakuten;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('aria-label', '楽天市場でブランドとモデル名を検索');
    a.href = rakutenImageUrl(container);
    a.onclick = function (ev) { ev.preventDefault(); ev.stopPropagation(); openPanel(container, 'raku'); };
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
      el.href = rakutenImageUrl(container);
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
      hookKen(el, container);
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

  function parentBar() {
    try {
      if (window.parent && window.parent !== window) return window.parent.document.getElementById('bar');
    } catch (e) {}
    return null;
  }

  function transform(container) {
    if (!container || !container.isConnected) return false;
    if (container.classList && container.classList.contains('kaitori-action-row')) return false;
    var controls = controlsIn(container);
    var isProduct = container.id === 'itm';
    if (!isProduct && container.closest && container.closest('#itm')) return false;
    if (!isProduct && (!controls.han || !controls.del || !controls.yahoo)) return false;
    if (isProduct && !findBack(container)) return false;

    installStyle();
    var row = isProduct && productRow ? productRow : container.querySelector(':scope > .kaitori-action-row, :scope > * > .kaitori-action-row');
    if (isProduct) {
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
    var containers = [];
    var seen = [];
    function add(el) {
      if (el && seen.indexOf(el) < 0) {
        seen.push(el);
        containers.push(el);
      }
    }

    add(document.getElementById('itm'));

    var els = document.querySelectorAll('button,a,[role="button"],span,div');
    for (var i = 0; i < els.length; i++) {
      if (!isControl(els[i]) || kindOf(els[i]) !== 'del') continue;
      var el = els[i].parentElement;
      for (var depth = 0; el && depth < 7; depth++, el = el.parentElement) {
        if (el.classList && el.classList.contains('kaitori-action-row')) continue;
        var controls = controlsIn(el);
        if (controls.han && controls.del && controls.yahoo) {
          add(el);
          break;
        }
      }
    }
    return containers;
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
