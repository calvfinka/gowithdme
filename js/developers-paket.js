/* Kartu paket API: status trial/berbayar dan tombol Upgrade. Harga dibaca dari tabel api_plans; pembayaran lewat function midtrans. */
(function(){
var sb=window.sb,wrap=document.getElementById("wrap"),nav=document.getElementById("dvNav");
if(!sb||!wrap||!nav)return;
var id=document.documentElement.lang==="id";
var T=id?{h:"Paket API",none:"Trial 14 hari aktif otomatis setelah aplikasi disetujui.",until:"aktif sampai",over:"sudah habis. Pilih paket untuk melanjutkan.",per:"request/hari",up:"Bayar",days:"hari",note:"Memperpanjang paket yang sama menambah masa aktif. Ganti paket memulai masa baru dan sisa hari lama hangus.",fail:"Pembayaran belum bisa dibuat. Coba lagi sebentar.",legacy:"Masa tenggang"}
 :{h:"API plan",none:"A 14-day trial starts automatically once your app is approved.",until:"active until",over:"has expired. Choose a plan to continue.",per:"requests/day",up:"Pay",days:"days",note:"Renewing the same plan adds time. Switching plans starts a new period and the remaining days are lost.",fail:"The payment could not be created. Please try again shortly.",legacy:"Grace period"};
var box=document.createElement("div");box.className="dv-app";box.hidden=true;wrap.insertBefore(box,nav);
function add(tag,text,cls){var e=document.createElement(tag);if(cls)e.className=cls;e.textContent=text;box.appendChild(e);return e}
function nameOf(c){return c==="legacy"?T.legacy:c.charAt(0).toUpperCase()+c.slice(1)}
function pay(plan,btn){
  btn.disabled=true;
  sb.rpc("api_order_create",{p_plan:plan}).then(function(r){
    if(r.error)throw r.error;
    return sb.functions.invoke("midtrans/pay",{body:{code:r.data.code}});
  }).then(function(r){
    if(r.error||!r.data||!/^https:\/\/app(\.sandbox)?\.midtrans\.com\//.test(r.data.redirect_url))throw new Error("pay");
    location.href=r.data.redirect_url;
  }).catch(function(){btn.disabled=false;add("div",T.fail,"meta")});
}
function load(){
  Promise.all([sb.from("api_plans").select("code,price_idr,days,daily_quota").gt("price_idr",0).order("price_idr"),
    sb.auth.getUser()]).then(function(x){
    var plans=x[0],user=x[1].data&&x[1].data.user;
    if(plans.error||!user)return;
    return sb.from("api_subscriptions").select("plan,expires_at,daily_quota").eq("owner_id",user.id).maybeSingle().then(function(r){
      if(r.error)return;
      var s=r.data;box.textContent="";box.hidden=false;add("h3",T.h);
      if(!s){add("div",T.none,"meta");return}
      var end=new Date(s.expires_at),live=end>new Date();
      add("div",nameOf(s.plan)+" "+(live?T.until+" "+end.toLocaleDateString(id?"id-ID":"en-GB",{day:"numeric",month:"short",year:"numeric"})+" · "+s.daily_quota.toLocaleString(id?"id-ID":"en-US")+" "+T.per:T.over));
      plans.data.forEach(function(p){
        var b=add("button",T.up+" "+nameOf(p.code)+" · Rp"+Number(p.price_idr).toLocaleString("id-ID")+" / "+p.days+" "+T.days,"btn block");
        b.type="button";b.style.marginTop="8px";b.addEventListener("click",function(){pay(p.code,b)});
      });
      add("div",T.note,"meta");
    });
  }).catch(function(){});
}
load();
})();
