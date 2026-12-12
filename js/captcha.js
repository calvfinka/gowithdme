/* Cloudflare Turnstile untuk Supabase Auth (Attack Protection > CAPTCHA).
   IB_CAPTCHA(tombol, ok, gagal): tampilkan widget di bawah tombol, lalu ok(token). Token sekali pakai, jadi selalu dibuat baru.
   IB_CONFIG.TURNSTILE_SITE_KEY kosong = ok(undefined), perilaku seperti tanpa CAPTCHA. */
(function(){
  var SRC="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",lib=null,current=null;
  var EN=window.IB_LANG==="en";
  var FAIL=EN?"Security check failed. Please try again.":"Verifikasi keamanan gagal. Coba lagi.";
  function load(){
    if(window.turnstile)return Promise.resolve();
    if(!lib)lib=new Promise(function(res,rej){
      var s=document.createElement("script");s.src=SRC;s.async=true;
      s.onload=function(){res()};s.onerror=function(){lib=null;s.remove();rej()};
      document.head.appendChild(s)});
    return lib}
  window.IB_CAPTCHA=function(anchor,ok,fail){
    var key=(window.IB_CONFIG||{}).TURNSTILE_SITE_KEY;
    if(!key)return ok();
    if(current)current.end();   /* permintaan baru menggantikan yang lama */
    var box=document.createElement("div"),id=null,done=false;
    box.style.margin="10px 0";anchor.insertAdjacentElement("afterend",box);
    function close(){if(done)return false;done=true;current=null;
      if(id!==null)setTimeout(function(){window.turnstile.remove(id);box.remove()},0);else box.remove();
      return true}
    var job=current={end:function(){if(close()&&fail)fail()}};
    function error(){if(close()){msg(FAIL,"err");if(fail)fail()}}
    load().then(function(){
      if(current!==job)return;
      id=window.turnstile.render(box,{sitekey:key,size:"flexible",language:EN?"en":"id",
        theme:document.documentElement.getAttribute("data-theme")||"auto",
        callback:function(token){if(close())ok(token)},
        "error-callback":function(){error();return true},
        "unsupported-callback":error})
    }).catch(error)};
  window.IB_CAPTCHA.isError=function(err){return /captcha/i.test(String(err&&(err.code||""))+" "+String(err&&err.message||""))};
  window.IB_CAPTCHA.message=FAIL;
})();
