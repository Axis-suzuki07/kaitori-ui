// ==UserScript==
// @name         オークネット相場 写真保存ボタン
// @version      2.6
// @updateURL    https://axis-suzuki07.github.io/kaitori-ui/aucnet-photo.user.js
// @downloadURL  https://axis-suzuki07.github.io/kaitori-ui/aucnet-photo.user.js
// @match        https://e-auc.brand-auc.com/marketPriceItems*
// @grant        GM_download
// @connect      *
// ==/UserScript==
(function () {
  'use strict';
  const RECV = /\d{3}-\d{5}/;
  // 画像判定する対象モデル（増減はここを直す）
  const TARGETS = [
    [/gucci/i, /GGキャンバス|GGスプリーム|シェリー|バンブー/],
    [/prada/i, /ナイロン|テスート/],
    [/chanel/i, /マトラッセ|キャビア|ラムスキン/],
    [/fendi/i, /ズッカ|ズッキーノ|バゲット|マンマ/],
    [/dior/i, /トロッター|レディディオール|カナージュ/],
    [/celine/i, /マカダム/],
    // 次点
    [/balenciaga/i, /シティ|クラシック/],
    [/loewe/i, /アマソナ|アナグラム/],
    [/bottega/i, /イントレチャート/],
    [/burberry/i, /ノ[ヴバ]ァ?チェック/],
    [/ferragamo/i, /ガンチーニ|ヴァラ/],
    [/saint\s*laurent/i, /カサンドラ|モノグラム/],
    [/gucci/i, /ホースビット|グッチシマ/],
    [/coach/i, /シグネチャー?/]
  ];
  const isTarget = (text) => {
    const t = text.normalize('NFKC');
    return /バッグ|リュック/.test(t) && !/財布|ウォレット|キーケース|コインケース|カードケース/.test(t) && TARGETS.some(([brand, model]) => brand.test(t) && model.test(t));
  };
  const btn = document.createElement('button');
  const LABEL = '📷 対象モデルの写真を保存';
  btn.textContent = LABEL;
  btn.style.cssText = 'position:fixed;left:12px;bottom:80px;z-index:99999;padding:12px 16px;background:#c2185b;color:#fff;border:0;border-radius:8px;font-size:15px;cursor:pointer';
  document.body.appendChild(btn);

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  // 一覧でも写真の並ぶ表示でも、受付番号を含む一番近い枠を1商品とする
  const cards = () => [...document.querySelectorAll('.thumbnail')].map(t => {
    let el = t;
    while (el && !RECV.test(el.innerText || '')) el = el.parentElement;
    return el && el.querySelectorAll('.thumbnail').length === 1 ? el : null;
  }).filter(Boolean);
  const sig = () => (cards()[0] || {}).innerText || '';

  // 表示中のページから、対象モデルの写真と落札価格を集める（写真が並ぶ表示）
  function grab(map) {
    for (const li of cards()) {
      const text = li.innerText || '';
      const no = text.match(RECV);
      const img = [...li.querySelectorAll('img')].find(i => i.src && !i.src.includes('/assets/'));
      if (!img || !no || !isTarget(text)) continue;
      const yen = text.match(/[\d,]+\s*円/g) || [];
      // 一覧（開催日がある）は「結果価格, スタート価格」、写真の表示は逆の順
      const raw = yen[/\d{4}\/\d{2}\/\d{2}/.test(text) ? 0 : 1];
      const price = raw ? raw.replace(/[^\d]/g, '') : '';
      const rank = (text.normalize('NFKC').match(/^\s*([A-Z]{1,2})\s*\(/m) || [])[1] || 'X';
      if (price && price !== '0') map.set(no[0], { no: no[0], price, rank, url: img.src.replace('/brand_img/5/', '/brand_img/9/') }); // 一覧の小さい写真(80x60)ではなく大きい写真
    }
  }

  // ページ送り。押せるボタンがあり、表示が変わったら true
  async function turn(mark) {
    const li = [...document.querySelectorAll('li.arrow')].find(x => x.innerText.trim() === mark);
    const a = li && li.querySelector('a');
    if (!a) return false;
    const before = sig();
    a.click();
    for (let k = 0; k < 40; k++) {
      await sleep(500);
      if (sig() && sig() !== before) { await sleep(700); return true; }
    }
    throw new Error('ページが切り替わりませんでした');
  }

  const save = (x) => new Promise((done) => {
    GM_download({
      url: x.url,
      name: `aucnet_${x.no}_${x.rank}_${x.price}.jpg`,
      onload: () => done(true),
      onerror: () => done(false),
      ontimeout: () => done(false),
      timeout: 30000
    });
  });

  // 確認の窓は出さず、ボタンを1回押すだけで最後まで進める（状況はピンクのボタンに表示）
  // 一度保存した受付番号を覚えて、次からは保存しない（同じ写真が増えないように）
  const DONE_KEY = 'aucnetPhotoDone2';
  const loadDone = () => { try { return new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]')); } catch (e) { return new Set(); } };
  const storeDone = (set) => { try { localStorage.setItem(DONE_KEY, JSON.stringify([...set])); } catch (e) {} };

  let busy = false;
  const show = (t) => { btn.textContent = t; };
  async function run() {
    if (busy) return;
    if (!cards().length) return show('📷 先に相場を検索してください');
    busy = true;
    const map = new Map();
    try {
      await turn('«');                       // 1ページ目へ
      do { grab(map); show(`確認中… 対象 ${map.size}件`); } while (await turn('>'));
      const done = loadDone();
      const list = [...map.values()].filter(x => !done.has(x.no));
      const skip = map.size - list.length;
      let ng = 0;
      for (let i = 0; i < list.length; i++) {
        show(`写真を保存中 ${i + 1}/${list.length}`);
        if (await save(list[i])) { done.add(list[i].no); storeDone(done); } else ng++;
        await sleep(700);
      }
      show(map.size ? `📷 完了：保存${list.length - ng}件 失敗${ng}件 保存済み${skip}件` : '📷 対象モデルはありません');
    } catch (e) {
      show(`📷 途中で停止（${map.size}件）：${e.message}`);
    } finally {
      busy = false;
    }
  }
  btn.onclick = run;
  // 「全件爆速抽出(CSV)」を押すと、抽出が終わってから写真も自動で取る（重ならないように「終了」の表示を待つ）
  let waiting = null;
  document.addEventListener('click', (e) => {
    if (!(e.target.closest && e.target.closest('#auc_action_btn'))) return;
    clearInterval(waiting);
    let started = false, n = 0;
    waiting = setInterval(() => {
      const b = document.querySelector('#auc_action_btn');
      const done = !!b && /終了/.test(b.textContent);
      if (!done) started = true;
      if (started && done) { clearInterval(waiting); setTimeout(run, 2000); }
      if (++n > 1800) clearInterval(waiting); // 30分で打ち切り
    }, 1000);
  }, true);
})();
