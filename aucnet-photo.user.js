// ==UserScript==
// @name         オークネット相場 写真保存ボタン
// @version      2.0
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
    [/celine/i, /マカダム/]
  ];
  const isTarget = (text) => {
    const t = text.normalize('NFKC');
    return /バッグ|リュック/.test(t) && TARGETS.some(([brand, model]) => brand.test(t) && model.test(t));
  };
  const btn = document.createElement('button');
  const LABEL = '📷 対象モデルの写真を保存';
  btn.textContent = LABEL;
  btn.style.cssText = 'position:fixed;left:12px;bottom:80px;z-index:99999;padding:12px 16px;background:#c2185b;color:#fff;border:0;border-radius:8px;font-size:15px;cursor:pointer';
  document.body.appendChild(btn);

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const cards = () => [...document.querySelectorAll('.thumbnail')].map(t => t.closest('li')).filter(Boolean);
  const sig = () => (cards()[0] || {}).innerText || '';

  // 表示中のページから、対象モデルの写真と落札価格を集める（写真が並ぶ表示）
  function grab(map) {
    for (const li of cards()) {
      const text = li.innerText || '';
      const no = text.match(RECV);
      const img = [...li.querySelectorAll('img')].find(i => i.src && !i.src.includes('/assets/'));
      if (!img || !no || !isTarget(text)) continue;
      const yen = text.match(/[\d,]+\s*円/g) || [];
      const price = yen.length >= 2 ? yen[1].replace(/[^\d]/g, '') : '';   // 「スタート価格, 結果価格」の順
      const rank = (text.normalize('NFKC').match(/^\s*([A-Z]{1,2})\s*\(/m) || [])[1] || 'X';
      if (price && price !== '0') map.set(no[0], { no: no[0], price, rank, url: img.src });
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

  let busy = false;
  async function run() {
    if (busy) return;
    if (!cards().some(li => RECV.test(li.innerText || ''))) return alert('写真が並ぶ表示に切り替えてから使ってください。');
    busy = true;
    const map = new Map();
    try {
      await turn('«');                       // 1ページ目へ
      do { grab(map); btn.textContent = `確認中… 対象 ${map.size}件`; } while (await turn('>'));
      const list = [...map.values()];
      if (!list.length) return alert('対象モデルはありませんでした。');
      if (!confirm(`対象モデル ${list.length}件の写真を保存します。よろしいですか？`)) return;
      let ng = 0;
      for (let i = 0; i < list.length; i++) {
        btn.textContent = `保存中 ${i + 1}/${list.length}`;
        if (!(await save(list[i]))) ng++;
        await sleep(700);
      }
      alert(`完了：${list.length - ng}件保存、失敗${ng}件`);
    } catch (e) {
      alert(`途中で止まりました（${map.size}件まで確認）：${e.message}`);
    } finally {
      busy = false;
      btn.textContent = LABEL;
    }
  }
  btn.onclick = run;

  // 今の「全件爆速抽出(CSV)」を押したときも、続けて写真を取る
  document.addEventListener('click', (e) => {
    if (!e.target.closest || !e.target.closest('#auc_action_btn')) return;
    setTimeout(() => {
      if (confirm('CSVの保存が終わったら「OK」を押してください。続けて写真を取ります。')) run();
    }, 1500);
  }, true);
})();
