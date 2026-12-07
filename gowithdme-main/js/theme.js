/* Tema terang/gelap. Dimuat di <head> supaya tidak berkedip. Bawaan SELALU terang; gelap hanya bila pengunjung memilihnya sendiri (tombol tema), dan pilihan itu diingat. Pengaturan gelap di ponsel/PC tidak dipakai. */
(function(){
  var K="gwm-theme",root=document.documentElement,pref=null;
  try{pref=localStorage.getItem(K)}catch(e){}
  function set(t,save){root.setAttribute("data-theme",t);if(save){try{localStorage.setItem(K,t)}catch(e){}}}
  set(pref==="dark"?"dark":"light");
  document.addEventListener("DOMContentLoaded",function(){
    [].forEach.call(document.querySelectorAll("#theme,#mmTheme"),function(b){
      b.addEventListener("click",function(){set(root.getAttribute("data-theme")==="dark"?"light":"dark",true)});
    });
  });
})();
