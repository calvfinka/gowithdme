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
  var slots={},WAIT=EN?"Verifying, one moment...":"Memverifikasi, tunggu sebentar...";
  function options(extra){
    var o={sitekey:(window.IB_CONFIG||{}).TURNSTILE_SITE_KEY,size:"flexible",language:EN?"en":"id",theme:document.documentElement.getAttribute("data-theme")||"auto"};
    for(var k in extra)o[k]=extra[k];
    return o}
  /* Widget yang selalu terlihat di atas tombol form Masuk dan Daftar. */
  function mount(form){
    if(form.hidden||slots[form.id])return;
    var box=document.createElement("div"),slot=slots[form.id]={token:null,job:null,id:null};
    box.style.margin="10px 0";
    form.querySelector('[type="submit"]').insertAdjacentElement("beforebegin",box);
    function fail(){slot.token=null;var j=slot.job;slot.job=null;msg(FAIL,"err");if(j&&j.fail)j.fail()}
    load().then(function(){
      slot.id=window.turnstile.render(box,options({
        callback:function(t){var j=slot.job;
          if(!j){slot.token=t;return}
          slot.job=null;j.ok(t);window.turnstile.reset(slot.id)},
        "expired-callback":function(){slot.token=null},
        "error-callback":function(){fail();return true},
        "unsupported-callback":fail}))
    }).catch(function(){delete slots[form.id];box.remove();fail()})}
  if((window.IB_CONFIG||{}).TURNSTILE_SITE_KEY)["fLogin","fReg"].forEach(function(n){
    var f=document.getElementById(n);if(!f)return;
    mount(f);new MutationObserver(function(){mount(f)}).observe(f,{attributes:true,attributeFilter:["hidden"]})});

  window.IB_CAPTCHA=function(anchor,ok,fail){
    var key=(window.IB_CONFIG||{}).TURNSTILE_SITE_KEY;
    if(!key)return ok();
    var form=anchor.closest("form"),slot=form&&slots[form.id];
    if(slot){
      if(slot.token){var t=slot.token;slot.token=null;ok(t);window.turnstile.reset(slot.id);return}
      if(slot.job&&slot.job.fail)slot.job.fail();
      slot.job={ok:ok,fail:fail};msg(WAIT);
      if(slot.id!==null)window.turnstile.reset(slot.id);
      return}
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
