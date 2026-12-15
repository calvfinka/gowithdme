/* Fungsi murni untuk formulir "Ajukan open trip gunung" (ajukan.html): jenis trip, paket & harga, jadwal, include/exclude, rundown.
   Hasilnya menyusun deskripsi terstruktur (gaya yang sama dengan trip Atlantik Traveller Indonesia) dan label harga otomatis.
   Tidak menyentuh DOM, jadi bisa diuji di tests/ajukan-trip-core.test.mjs. */
(function(root, factory){
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.IB_TripCore = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function(){
  var MAX_DESC = 3900, MAX_TIERS = 8, MAX_DATES = 20, MAX_LINES = 40, MAX_RUNDOWN = 2000;

  /* Jenis trip -> teks kolom "durasi" (maks 40 karakter di server). "other" memakai isian bebas. */
  var TYPES = {
    odt:   { dur: "One Day Trip (ODT)" },
    camp2: { dur: "Camp 2D1N" },
    camp3: { dur: "Camp 3D2N" },
    other: { dur: "" }
  };
  /* Usulan cepat untuk kolom include / exclude (satu ketukan = satu baris). */
  var INCLUDE = ["Transportasi PP", "BBM, driver, tol & parkir", "Simaksi / tiket masuk", "Guide & sweeper", "Porter team",
    "Makan sesuai program", "Tenda kapasitas 4", "Peralatan masak & makan", "P3K standar", "Basecamp", "Dokumentasi", "Sertifikat"];
  var EXCLUDE = ["Perlengkapan pribadi", "Porter pribadi", "Cemilan pribadi", "Makan di luar program", "Matras", "Obat pribadi", "Ojek (bila diperlukan)", "Surat sehat (bila diperlukan)"];

  function tidy(s){ return String(s == null ? "" : s).replace(/[ \t]+/g, " ").trim(); }

  /* "Rp 325.000", "325rb", "325k", "1,2jt" -> angka rupiah; tidak terbaca -> 0 */
  function parseRupiah(s){
    s = String(s == null ? "" : s).toLowerCase().replace(/rp\.?/g, "").trim();
    if (!s) return 0;
    var mult = 1;
    if (/(juta|jt)\s*$/.test(s)) { mult = 1e6; s = s.replace(/(juta|jt)\s*$/, ""); }
    else if (/(ribu|rb|k)\s*$/.test(s)) { mult = 1e3; s = s.replace(/(ribu|rb|k)\s*$/, ""); }
    s = s.trim();
    if (mult > 1) {
      /* "1,2" atau "1.5" di depan satuan = desimal; "325" = bilangan biasa */
      var d = s.replace(",", ".");
      var f = parseFloat(d);
      return isFinite(f) && f > 0 ? Math.round(f * mult) : 0;
    }
    var digits = s.replace(/[^\d]/g, "");
    var n = parseInt(digits, 10);
    return isFinite(n) && n > 0 ? n : 0;
  }
  function fmtRp(n){ return "Rp" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }

  /* tiers: [{name, price}] -> hanya baris berisi harga valid (maks MAX_TIERS), harga dalam angka */
  function cleanTiers(tiers){
    var out = [];
    (tiers || []).forEach(function(t){
      var p = parseRupiah(t && t.price), n = tidy(t && t.name).slice(0, 60);
      if (p > 0 && p < 1e8 && out.length < MAX_TIERS) out.push({ name: n, price: p });
    });
    return out;
  }
  function priceLabel(tiers){
    var t = cleanTiers(tiers);
    if (!t.length) return "";
    var min = Math.min.apply(null, t.map(function(x){ return x.price; }));
    var label = (t.length > 1 ? "Mulai " : "") + fmtRp(min);
    return label.slice(0, 60);
  }

  function isDate(s){ return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + "T00:00:00Z").getTime()); }
  function dayDiff(a, b){ return Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 864e5); }
  /* Gabungkan tanggal mulai + tanggal tambahan: unik, terurut, paling banyak MAX_DATES */
  function sortDates(start, extra){
    var seen = {}, out = [];
    [start].concat(extra || []).forEach(function(d){ d = tidy(d); if (isDate(d) && !seen[d]) { seen[d] = 1; out.push(d); } });
    out.sort();
    return out.slice(0, MAX_DATES);
  }
  /* Server menolak rentang tanggal mulai-selesai > 60 hari. Kembalikan {ok, end, last}. */
  function dateSpan(start, extra, today){
    var all = sortDates(start, extra);
    if (!all.length) return { ok: false, reason: "none", all: all, end: "" };
    var first = all[0], last = all[all.length - 1];
    if (today && first < today) return { ok: false, reason: "past", all: all, end: last };
    if (dayDiff(first, last) > 60) return { ok: false, reason: "span", all: all, end: last };
    return { ok: true, all: all, start: first, end: last === first ? "" : last };
  }
  var MON = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  function dateId(d){ var p = d.split("-"); return parseInt(p[2], 10) + " " + MON[parseInt(p[1], 10) - 1] + " " + p[0]; }
  /* "5, 6, 12 Des 2026 • 2, 3 Jan 2027": tanggal sebulan digabung supaya ringkas */
  function datesText(all){
    var groups = [], cur = null;
    (all || []).forEach(function(d){
      var p = d.split("-"), key = p[0] + "-" + p[1];
      if (!cur || cur.key !== key) { cur = { key: key, y: p[0], m: parseInt(p[1], 10), days: [] }; groups.push(cur); }
      cur.days.push(parseInt(p[2], 10));
    });
    return groups.map(function(g){ return g.days.join(", ") + " " + MON[g.m - 1] + " " + g.y; }).join(" • ");
  }

  /* Satu baris per butir; buang duplikat, awalan "-", "•", "*", nomor; batasi jumlah dan panjang */
  function lines(text, max){
    var seen = {}, out = [];
    String(text == null ? "" : text).split(/\r?\n/).forEach(function(l){
      l = tidy(l.replace(/^\s*(?:[-•*·]+|\d+[.)])\s*/, "")).slice(0, 120);
      var k = l.toLowerCase();
      if (l && !seen[k] && out.length < (max || MAX_LINES)) { seen[k] = 1; out.push(l); }
    });
    return out;
  }
  /* Tambah / hapus satu butir dari teks include/exclude (untuk tombol usulan cepat) */
  function toggleLine(text, item){
    var cur = lines(text), k = item.toLowerCase(), i = cur.map(function(x){ return x.toLowerCase(); }).indexOf(k);
    if (i >= 0) cur.splice(i, 1); else cur.push(item);
    return cur.join("\n");
  }
  function hasLine(text, item){ return lines(text).some(function(x){ return x.toLowerCase() === item.toLowerCase(); }); }

  /* Rundown: satu slot per baris "Hari | Jam | Acara" (format yang dibaca tools/build.py). Baris rusak dikembalikan di bad. */
  function cleanRundown(text){
    var good = [], bad = [];
    String(text == null ? "" : text).split(/\r?\n/).forEach(function(l){
      l = tidy(l); if (!l) return;
      var p = l.split("|").map(tidy);
      if (p.length === 3 && p[0] && p[1] && p[2] && p[2].length <= 120 && p[0].length <= 20 && p[1].length <= 30) good.push(p.join(" | "));
      else bad.push(l);
    });
    var out = good.slice(0, MAX_LINES).join("\n");
    if (out.length > MAX_RUNDOWN) out = out.slice(0, MAX_RUNDOWN);
    return { text: out, bad: bad, count: good.length };
  }

  /* Susun deskripsi. f: {summary, type, route, tiers, dates(array tanggal terurut), meets, include, exclude, terms} */
  function buildDescription(f){
    f = f || {};
    var parts = [], sum = String(f.summary == null ? "" : f.summary).trim();
    if (sum) parts.push(sum);
    var meta = [];
    var ty = TYPES[f.type];
    if (f.route && tidy(f.route)) meta.push("Jalur / basecamp: " + tidy(f.route));
    if (ty && ty.dur) meta.push("Jenis trip: " + ty.dur);
    if (meta.length) parts.push(meta.join("\n"));
    var tiers = cleanTiers(f.tiers);
    if (tiers.length) parts.push("Paket & harga per orang: " + tiers.map(function(t){ return (t.name ? t.name + " " : "") + fmtRp(t.price); }).join(" • "));
    if (f.dates && f.dates.length > 1) parts.push("Jadwal keberangkatan: " + datesText(f.dates));
    var meets = lines(f.meets, 12);
    if (meets.length) parts.push("Titik kumpul: " + meets.join(" • "));
    var inc = lines(f.include), exc = lines(f.exclude);
    if (inc.length) parts.push("Include: " + inc.join("; ") + ".");
    if (exc.length) parts.push("Exclude: " + exc.join("; ") + ".");
    var terms = String(f.terms == null ? "" : f.terms).trim();
    if (terms) parts.push("Syarat & ketentuan: " + terms);
    return parts.join("\n\n");
  }

  /* Rentang tanggal lengkap: tanggal mulai + jadwal lain + tanggal pulang (bila diisi). Dipakai untuk validasi dan untuk event_date/end_date. */
  function span(f, today){ return dateSpan(f.start, (f.extraDates || []).concat(f.end ? [f.end] : []), today); }

  /* Pemeriksaan sebelum kirim. Mengembalikan kode kesalahan pertama (atau "") supaya UI memilih pesan bahasanya sendiri. */
  function problems(f, today){
    f = f || {};
    var sp = span(f, today);
    if (!sp.ok) return sp.reason === "span" ? "span" : (sp.reason === "past" ? "past" : "date");
    if (f.type === "other" && !tidy(f.duration)) return "dur";
    var desc = buildDescription(Object.assign({}, f, { dates: sortDates(f.start, f.extraDates) }));
    if (desc.length > MAX_DESC) return "long";
    var hasTier = cleanTiers(f.tiers).length > 0;
    if (!hasTier && !tidy(f.price)) return "price";
    var rd = cleanRundown(f.rundown);
    if (rd.bad.length) return "rundown";
    return "";
  }

  return {
    TYPES: TYPES, INCLUDE: INCLUDE, EXCLUDE: EXCLUDE, MAX_DESC: MAX_DESC, MAX_TIERS: MAX_TIERS, MAX_DATES: MAX_DATES,
    parseRupiah: parseRupiah, fmtRp: fmtRp, cleanTiers: cleanTiers, priceLabel: priceLabel,
    sortDates: sortDates, dateSpan: dateSpan, dateId: dateId, datesText: datesText,
    lines: lines, toggleLine: toggleLine, hasLine: hasLine, cleanRundown: cleanRundown,
    buildDescription: buildDescription, span: span, problems: problems
  };
});
