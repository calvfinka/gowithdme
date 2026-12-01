/* Tampilan aplikasi (PWA): penentu mode. Dimuat sinkron di <head> supaya versi situs tidak sempat berkedip.
   Aktif HANYA bila dibuka sebagai aplikasi terpasang (display-mode: standalone, atau navigator.standalone di iOS).
   Di browser biasa, termasuk browser HP, tampilan website tidak berubah. */
(function(){
  var d=document.documentElement;
  var standalone=!!(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
  if(standalone){
    d.classList.add("gwm-app");
    /* Warna bilah status langsung sama dengan header aplikasi (--pw-bg), tanpa menunggu adaptive.js.
       Tanpa ini bilah sempat hijau (#0E5A46) di setiap pindah halaman. Aturan tema sama dengan js/theme.js. */
    try{
      var pref=null;try{pref=localStorage.getItem("gwm-theme")}catch(e){}
      var dark=pref==="dark"||(pref!=="light"&&!!(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches));
      var tc=document.querySelector('meta[name="theme-color"]');
      if(tc)tc.setAttribute("content",dark?"#161618":"#FAFAF7");
    }catch(e){}
    if(/^#(blog|deals|promo)$/.test(location.hash))d.classList.add("gwm-app-pane");
  }
})();
