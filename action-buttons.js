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
    var body = document.createElement('div');
    body.style.cssText = 'flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:10px;background:#fff8f8';
    body.innerHTML = '<div style="padding:18px;text-align:center;color:#6b6259">楽天市場を読み込み中…</div>';
    panel.appendChild(bar); panel.appendChild(body);
    host.appendChild(panel);
    var query = searchQuery(container);
    var showFallback = function () {
      body.innerHTML = '<div style="padding:18px;text-align:center;line-height:1.7;color:#6b6259">楽天市場は画面の中への直接表示を止めているため、このままでは映りません。<br>右上の「別画面」を押してください。</div>';
    };
    var tryMojeek = function () {
      var q = 'site:item.rakuten.co.jp ' + query;
      fetch('https://www.mojeek.com/search?q=' + encodeURIComponent(q), { credentials: 'omit' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(function (html) {
          var doc = new DOMParser().parseFromString(html, 'text/html');
          var links = doc.querySelectorAll('a[href*="item.rakuten.co.jp"]');
          var items = [], seen = {};
          links.forEach(function (a) {
            var href = a.href.split('?')[0];
            var title = (a.textContent || '').replace(/\s+/g, ' ').trim();
            if (!title || title.length < 4 || seen[href]) return;
            seen[href] = 1;
            var box = a.closest('li,div') || a.parentElement;
            var text = box ? box.textContent : '';
            var pm = text.match(/([0-9][0-9,]{2,})\s*円/);
            items.push({ title: title, price: pm ? Number(pm[1].replace(/,/g, '')) : 0, url: href, image: '', shop: '' });
          });
          if (!items.length) { showFallback(); return; }
          body.innerHTML = '';
          var list = document.createElement('div');
          items.slice(0, 30).forEach(function (it) {
            var card = document.createElement('a');
            card.href = it.url; card.target = '_blank'; card.rel = 'noopener noreferrer';
            card.style.cssText = 'display:block;background:#fff;border:1px solid #f0d9d9;border-radius:12px;padding:10px;margin-bottom:8px;color:#111827;text-decoration:none';
            card.innerHTML = '<div style="font-size:13px;line-height:1.45"></div>' + (it.price ? '<div style="font-size:16px;font-weight:800;color:#bf0000;margin-top:4px">' + it.price.toLocaleString() + '円</div>' : '');
            card.firstChild.textContent = it.title;
            list.appendChild(card);
          });
          body.appendChild(list);
        })
        .catch(showFallback);
    };
    if (!window.google || !google.script || !google.script.run) { tryMojeek(); return; }
    try {
      google.script.run
        .withSuccessHandler(function (items) {
          if (!panel.isConnected) return;
          if (!items || !items.length) { showFallback(); return; }
          body.innerHTML = '';
          var grid = document.createElement('div');
          grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px';
          items.forEach(function (it) {
            var card = document.createElement('a');
            card.href = it.url; card.target = '_blank'; card.rel = 'noopener noreferrer';
            card.style.cssText = 'display:block;background:#fff;border:1px solid #f0d9d9;border-radius:12px;padding:8px;color:#111827;text-decoration:none';
            if (it.image) {
              var img = document.createElement('img');
              img.src = it.image; img.alt = ''; img.loading = 'lazy';
              img.style.cssText = 'display:block;width:100%;aspect-ratio:1/1;object-fit:contain;background:#fff;border-radius:8px';
              card.appendChild(img);
            }
            var t = document.createElement('div');
            t.textContent = it.title || '';
            t.style.cssText = 'font-size:12px;line-height:1.4;margin-top:6px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden';
            card.appendChild(t);
            var pr = document.createElement('div');
            pr.textContent = it.price ? Number(it.price).toLocaleString() + '円' : '';
            pr.style.cssText = 'font-size:16px;font-weight:800;color:#bf0000;margin-top:4px';
            card.appendChild(pr);
            if (it.shop) {
              var sh = document.createElement('div');
              sh.textContent = it.shop;
              sh.style.cssText = 'font-size:11px;color:#6b6259;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
              card.appendChild(sh);
            }
            grid.appendChild(card);
          });
          body.appendChild(grid);
        })
        .withFailureHandler(tryMojeek)
        .rakutenSearch(query);
    } catch (e) { tryMojeek(); }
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
    a.target = '_top';
    a.onclick = function (ev) { ev.preventDefault(); ev.stopPropagation(); openRakutenPanel(container, rakutenUrl(container)); };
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

  function transform(container) {
    if (!container || !container.isConnected) return false;
    if (container.classList && container.classList.contains('kaitori-action-row')) return false;
    var controls = controlsIn(container);
    var isProduct = container.id === 'itm';
    if (!isProduct && (!controls.han || !controls.del || !controls.yahoo)) return false;
    if (isProduct && !findBack(container)) return false;

    installStyle();
    var row = container.querySelector(':scope > .kaitori-action-row, :scope > * > .kaitori-action-row');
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
    container.setAttribute('data-kaitori-actions', '1');
    return true;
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

  function scan() {
    if (scanning) return;
    scanning = true;
    try {
      installStyle();
      candidateContainers().forEach(transform);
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
