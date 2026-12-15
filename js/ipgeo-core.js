/* Fungsi murni untuk menebak kota awal pengunjung dari alamat IP-nya (tanpa GPS, tanpa login). Peramban memanggil layanan IP-ke-lokasi
   (js/ipgeo.js); modul ini hanya menilai jawabannya dan memutuskan kapan boleh dipakai. Prinsipnya konservatif: lebih baik tidak menebak
   daripada salah kota. Perkiraan dari IP sering meleset (IP seluler Indonesia kerap terbaca di Jakarta), jadi hasilnya selalu berupa
   saran yang bisa diubah pengunjung, tidak pernah menimpa pilihan yang dibuat sendiri.
   Diuji di tests/ipgeo-core.test.mjs. */
(function(root, factory){
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.IB_IpGeoCore = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function(){
  var COUNTRY = "ID";                       /* di luar Indonesia: tidak menebak kota */
  var MAX_KM = 35;                          /* kota pilihan tidak boleh lebih jauh dari ini dari titik IP (Cimahi -> Bandung 8 km, Depok -> Jakarta 25 km) */
  var REFRESH_MS = 7 * 24 * 3600 * 1000;    /* tebakan otomatis boleh diperbarui setelah 7 hari, pilihan manual tidak pernah */
  /* Parameter URL yang berarti pengunjung (atau tautan yang dibagikan) sudah menentukan sendiri apa yang ingin dilihat. */
  var EXPLICIT = ["kota", "prov", "macro", "rad", "q", "artis", "artist", "genre", "penyelenggara", "organizer"];

  function key(s){ return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function num(v){ return typeof v === "number" && isFinite(v); }
  function parse(raw){ try { var o = JSON.parse(raw); return o && typeof o === "object" ? o : null; } catch (e) { return null; } }

  /* Nama kota dari layanan IP sering berawalan/berakhiran "Kota", "Kabupaten", "City", "Regency": dibuang sebelum dibandingkan. */
  function bare(name){
    return key(name).replace(/^(kota administrasi|kota|kabupaten|kab|city of|regency of)\s+/, "").replace(/\s+(city|regency|kota|kabupaten)$/, "");
  }

  /* Samakan bentuk jawaban dua layanan (GeoJS: koordinat berupa teks; ipwho.is: angka, plus success:false saat gagal/kena batas).
     Hasil: {country_code, city, lat, lon} atau null bila jawaban tidak berguna. */
  function normalize(j){
    if (!j || typeof j !== "object" || j.success === false) return null;
    var cc = String(j.country_code || j.countryCode || "").toUpperCase();
    if (!cc) return null;
    var lat = parseFloat(j.latitude != null ? j.latitude : j.lat), lon = parseFloat(j.longitude != null ? j.longitude : (j.lon != null ? j.lon : j.lng));
    return { country_code: cc, city: String(j.city || "").trim(), lat: isFinite(lat) ? lat : null, lon: isFinite(lon) ? lon : null };
  }

  /* info: hasil normalize. o: {listed: nama kota yang punya event aktif, geo: IB_GEO, resolve: IB_GeoCore.resolve, maxKm}.
     Hasil: {city, km, via:"name"|"geo"} bila yakin, atau {city:"", reason} bila tidak. Hanya kota yang ADA eventnya yang dipilih,
     supaya tebakan tidak mendarat di halaman kosong. */
  function pick(info, o){
    o = o || {};
    if (!info) return { city: "", reason: "noinfo" };
    if (info.country_code !== COUNTRY) return { city: "", reason: "country" };
    /* Tanpa nama kota, titik koordinat biasanya hanya pusat provinsi: tidak dipakai. */
    if (!info.city) return { city: "", reason: "nocity" };
    var listed = o.listed || [], limit = num(o.maxKm) ? o.maxKm : MAX_KM, want = bare(info.city);
    for (var i = 0; i < listed.length; i++) if (bare(listed[i]) === want) return { city: listed[i], km: 0, via: "name" };
    /* Kota terbaca tapi belum punya event (Cimahi): cari kota ber-event terdekat dengan aturan yang sama seperti "Pakai lokasiku". */
    var g = typeof window !== "undefined" ? window : globalThis, resolve = o.resolve || (g.IB_GeoCore && g.IB_GeoCore.resolve);
    if (!resolve || !num(info.lat) || !num(info.lon)) return { city: "", reason: "nocoord" };
    var r = resolve(info.lat, info.lon, { geo: o.geo, cities: listed });
    if (r && r.kind === "known" && r.km <= limit) return { city: r.city, km: r.km, via: "geo" };
    return { city: "", reason: "far" };
  }

  /* Boleh mulai menebak? s: {loc (isi gwm_loc), flag (isi gwm_ipgeo), search (location.search), bot}.
     "first"   = perangkat ini belum pernah punya pilihan kota dan belum pernah ditebak;
     "refresh" = pilihan sebelumnya hasil tebakan otomatis yang sudah tua (pengunjung pindah kota/jaringan);
     ""        = jangan menebak. Pilihan manual, tautan berparameter, dan perangkat yang pernah ditebak (lalu di-reset) dihormati. */
  function shouldDetect(s, now){
    s = s || {};
    if (s.bot) return "";
    var q = String(s.search || "");
    for (var i = 0; i < EXPLICIT.length; i++) if (new RegExp("[?&]" + EXPLICIT[i] + "=").test(q)) return "";
    if (s.loc) {
      var l = parse(s.loc);
      if (!l || !l.auto) return "";                                   /* pilihan manual (atau rusak): jangan disentuh */
      return (num(now) ? now : Date.now()) - (+l.at || 0) > REFRESH_MS ? "refresh" : "";
    }
    return s.flag ? "" : "first";
  }

  /* Isi gwm_loc untuk kota hasil tebakan. Penanda auto:1 membedakannya dari pilihan manual; pembaca lain hanya memakai city/prov/macro/radiusKm. */
  function stamp(city, now){
    return JSON.stringify({ city: city, prov: "", macro: "", radiusKm: 0, auto: 1, at: num(now) ? now : Date.now() });
  }

  return { COUNTRY: COUNTRY, MAX_KM: MAX_KM, REFRESH_MS: REFRESH_MS, bare: bare, normalize: normalize, pick: pick, shouldDetect: shouldDetect, stamp: stamp };
});
