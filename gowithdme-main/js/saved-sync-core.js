/* Fungsi murni untuk sinkronisasi event tersimpan (localStorage "ib_saved") ke server (tabel event_saved), supaya server bisa
   mengingatkan event tersimpan lewat notifikasi. Hanya id event berbentuk UUID yang dikirim. Penggabungan = gabungan (union):
   perangkat baru yang kosong tidak pernah menghapus simpanan di server. Diuji di tests/saved-sync-core.test.mjs. */
(function(root, factory){
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.IB_SavedCore = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function(){
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var CHUNK = 100;   /* id per panggilan RPC */

  function uuids(a){
    var out = [], seen = {};
    (Array.isArray(a) ? a : []).forEach(function(x){
      var s = String(x == null ? "" : x).toLowerCase();
      if (UUID.test(s) && !seen[s]) { seen[s] = 1; out.push(s); }
    });
    return out;
  }
  /* local = isi ib_saved (bisa memuat id non-UUID dari data cadangan; tetap disimpan di perangkat), server = id dari event_saved.
     Hasil: ids = daftar baru untuk ib_saved (urutan lokal dulu, lalu tambahan dari server), toAdd = UUID lokal yang belum ada di server. */
  function merge(local, server){
    var l = (Array.isArray(local) ? local : []).map(String), sv = uuids(server), have = {}, ids = l.slice(), seen = {};
    l.forEach(function(x){ seen[x.toLowerCase()] = 1; });
    sv.forEach(function(x){ have[x] = 1; if (!seen[x]) { seen[x] = 1; ids.push(x); } });
    return { ids: ids, toAdd: uuids(l).filter(function(x){ return !have[x]; }), changed: ids.length !== l.length };
  }
  /* prev = yang diketahui ada di server, next = isi ib_saved sekarang */
  function diff(prev, next){
    var p = uuids(prev), n = uuids(next), ps = {}, ns = {};
    p.forEach(function(x){ ps[x] = 1; }); n.forEach(function(x){ ns[x] = 1; });
    return { add: n.filter(function(x){ return !ps[x]; }), remove: p.filter(function(x){ return !ns[x]; }) };
  }
  function chunks(a, n){
    var out = [], k = n || CHUNK;
    for (var i = 0; i < a.length; i += k) out.push(a.slice(i, i + k));
    return out;
  }
  return { UUID: UUID, CHUNK: CHUNK, uuids: uuids, merge: merge, diff: diff, chunks: chunks };
});
