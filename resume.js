// 前回開いていたページを覚えて、開き直したときにそこへ戻る
(function(){
  var KEY='appraisalLast', FLAG='appraisalOpen';
  var base=new URL('.',document.currentScript.src).pathname;
  var isHome=location.pathname===base+'yahoo/'||location.pathname===base+'yahoo/index.html';
  try{
    var fresh=!sessionStorage.getItem(FLAG);
    sessionStorage.setItem(FLAG,'1');
    if(fresh&&isHome&&!location.search&&!location.hash){
      var last=localStorage.getItem(KEY)||'';
      if(last.indexOf(base)===0&&!/^[^?#]*yahoo\/(index\.html)?$/.test(last)){location.replace(last);return}
    }
  }catch(e){}
  function save(){
    try{
      var u=window.resumeUrl?window.resumeUrl():location.pathname+location.search+location.hash;
      if(!/[#&]t=/.test(u))localStorage.setItem(KEY,u);
    }catch(e){}
  }
  save();
  addEventListener('hashchange',save);
  addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',save);
})();

// 端末に古いホーム画面が残っていたら、一度だけ取り直す
document.addEventListener('DOMContentLoaded',function(){
  try{
    if(!document.querySelector('a.h[href="watch.html"]')||sessionStorage.getItem('homeRefreshed'))return;
    sessionStorage.setItem('homeRefreshed','1');
    fetch(location.pathname+location.search,{cache:'reload'}).then(function(r){if(r.ok)location.reload()}).catch(function(){});
  }catch(e){}
});
