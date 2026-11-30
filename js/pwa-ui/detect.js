/* Tampilan aplikasi (PWA): penentu mode. Dimuat sinkron di <head> supaya versi situs tidak sempat berkedip.
   Aktif HANYA bila dibuka sebagai aplikasi terpasang (display-mode: standalone, atau navigator.standalone di iOS).
   Di browser biasa, termasuk browser HP, tampilan website tidak berubah. */
(function(){
  var d=document.documentElement;
  var standalone=!!(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
  if(standalone){
    d.classList.add("gwm-app");
    if(/^#(blog|deals|promo)$/.test(location.hash))d.classList.add("gwm-app-pane");
  }
})();
