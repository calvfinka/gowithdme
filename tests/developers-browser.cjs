/* Uji browser halaman /developers (Playwright). Supabase dipalsukan: tidak butuh internet atau akun.
   Jalankan: node tests/developers-browser.cjs   (PW=/jalur/ke/playwright bila lokasinya beda; SHOTS=1 untuk simpan tangkapan layar ke tests/shots/) */
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const { spawn } = require("child_process"), path = require("path"), fs = require("fs");
const root = path.join(__dirname, ".."), PORT = 8900 + Math.floor(Math.random() * 90);
const KEY = "gwd_live_" + "ab12cd34".repeat(6);
const iso = (d) => new Date(Date.now() + d * 864e5).toISOString();
const APPS = [
  { id: "a1", name: "Info Konser Bandung", site_url: "https://konser.example.id", status: "approved", scopes: ["events:read"], scopes_wanted: ["events:read"], rate_per_min: 60, daily_quota: 2000, review_note: null, created_at: iso(-5) },
  { id: "a2", name: "Peta Gunung", site_url: "https://gunung.example.id", status: "pending", scopes: [], scopes_wanted: ["mountains:read"], rate_per_min: 60, daily_quota: 2000, review_note: null, created_at: iso(-1) },
  { id: "a3", name: "<img src=x onerror=window.__xss=1>", site_url: null, status: "rejected", scopes: [], scopes_wanted: ["events:read"], rate_per_min: 60, daily_quota: 2000, review_note: "Tujuan kurang jelas.", created_at: iso(-9) },
];
const K1 = { id: "k1", app_id: "a1", key_prefix: "ab12cd34", created_at: iso(-4), expires_at: null, revoked_at: null, last_used_at: iso(-1) };
const K2 = { id: "k2", app_id: "a1", key_prefix: "ee99ee99", created_at: iso(-3), expires_at: null, revoked_at: iso(-2), last_used_at: null };
const K3 = { id: "k3", app_id: "a1", key_prefix: "ff00ff00", created_at: iso(-2), expires_at: null, revoked_at: null, last_used_at: null };
const stub = `window.supabase={createClient:function(){
 var M=window.__M||{};var cols="";
 function chain(table){var q={table:table,f:[]},one=false;
  var o=new Proxy({},{get:function(t,k){
   if(k==="then")return function(f,g){var rows=(M.tables&&M.tables[table])||[];(window.__q=window.__q||[]).push(q);if(M.noName&&table==="api_keys"&&/name/.test(cols))return Promise.resolve({data:null,error:{message:"column api_keys.name does not exist"}}).then(f,g);return Promise.resolve({data:one?(rows[0]||null):rows,error:null}).then(f,g)};
   if(k==="single"||k==="maybeSingle")return function(){one=true;return o};
   if(k==="select")return function(c){cols=String(c||"");return o};
   if(k==="eq"||k==="in")return function(c,v){q.f.push([k,c,v]);return o};
   return function(){return o}}});return o}
 function R(d){return Promise.resolve({data:d,error:null})}
 return{auth:{getSession:function(){return R({session:M.session?{user:{id:"u1",email:"budi@contoh.id"}}:null})},getUser:function(){return R({user:null})},onAuthStateChange:function(){return{data:{subscription:{unsubscribe:function(){}}}}},signOut:function(){return R(null)}},
  from:chain,rpc:function(n,a){(window.__calls=window.__calls||[]).push({n:n,a:a});var r=M.rpc&&M.rpc[n];return Promise.resolve(r||{data:null,error:null})},
  channel:function(){return{on:function(){return this},subscribe:function(){return this}}},removeChannel:function(){},storage:{from:function(){return chain("storage")}}}}};`;
let fail = 0;
const ok = (c, m) => { console.log((c ? "ok   " : "GAGAL ") + m); if (!c) fail = 1; };

(async () => {
  const srv = spawn("python3", [path.join(root, "tools/serve.py"), String(PORT)], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 900));
  const base = "http://localhost:" + PORT, b = await chromium.launch();
  if (process.env.SHOTS) fs.mkdirSync(path.join(__dirname, "shots"), { recursive: true });

  async function open(url, M, lang) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: lang || "id-ID" });
    const pg = await ctx.newPage(), errs = [];
    pg.on("pageerror", (e) => errs.push(e.message));
    await pg.addInitScript((m) => { window.__M = m; }, M);
    await pg.route("**/*", (r) => {
      const u = r.request().url();
      if (/supabase(\.min)?\.js|supabase-js/.test(u)) return r.fulfill({ contentType: "text/javascript", body: stub });
      if (u.startsWith(base)) return r.continue();
      return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "[]" });
    });
    await pg.goto(base + url, { waitUntil: "load" });
    await pg.waitForTimeout(700);
    return { pg, ctx, errs };
  }
  const calls = (pg) => pg.evaluate(() => window.__calls || []);
  const vis = (pg, sel) => pg.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.offsetParent !== null; }, sel);

  // 1) Tamu: kartu masuk tampil, dasbor tersembunyi, tautan login membawa next
  let t = await open("/id/developers", { session: false, tables: {} });
  ok(await vis(t.pg, "#guest") && !(await vis(t.pg, "#wrap")), "Tamu: hanya kartu masuk yang tampil");
  ok((await t.pg.getAttribute("#guest a.btn", "href")) === "login?next=developers", "Tamu: tombol masuk membawa ?next=developers");
  ok(t.errs.length === 0, "Tamu: tanpa error JS " + t.errs.join("|"));
  await t.ctx.close();

  // 2) Masuk: daftar aplikasi, status, batas, kunci
  const M = { session: true, tables: { profiles: [{ id: "u1", nickname: "Budi" }], api_apps: APPS, api_keys: [K1, K2] },
    rpc: { api_key_issue: { data: KEY, error: null }, api_key_revoke: { data: true, error: null }, api_app_submit: { data: "a9", error: null } } };
  t = await open("/id/developers", M);
  ok(await vis(t.pg, "#wrap") && !(await vis(t.pg, "#guest")), "Masuk: dasbor tampil");
  let html = await t.pg.innerHTML("#apps");
  ok(html.includes("Info Konser Bandung") && html.includes("Disetujui") && html.includes("Menunggu tinjauan") && html.includes("Ditolak"), "Masuk: tiga aplikasi dengan status berbahasa Indonesia");
  ok(html.includes("60 permintaan per menit") && /2\.000 per hari/.test(html), "Masuk: batas per menit dan harian tampil");
  ok(html.includes("gwd_live_ab12cd34…") && html.includes("Aktif") && html.includes("Dicabut"), "Masuk: awalan kunci dan status Aktif/Dicabut");
  ok(html.includes("Tujuan kurang jelas."), "Masuk: catatan penolakan tampil");
  ok((await t.pg.evaluate(() => window.__xss)) === undefined && (await t.pg.locator("#apps img").count()) === 0, "XSS: nama aplikasi berisi HTML tampil sebagai teks");
  ok((await t.pg.locator('#apps [data-a="issue"]').count()) === 1 && !(await t.pg.locator('#apps [data-a="issue"]').isDisabled()), "Masuk: tombol Buat kunci aktif untuk aplikasi disetujui (1 kunci aktif)");
  ok((await t.pg.locator('#apps [data-a="revoke"]').count()) === 1, "Masuk: hanya kunci aktif punya tombol Cabut");
  ok((await t.pg.inputValue("#d_email")) === "budi@contoh.id" && (await t.pg.inputValue("#d_cname")) === "Budi", "Form: email dan nama terisi dari akun");
  const q = await t.pg.evaluate(() => window.__q.filter((x) => x.table === "api_apps")[0]);
  ok(JSON.stringify(q.f).includes('"owner_id","u1"'), "Daftar aplikasi disaring dengan owner_id akun sendiri");
  if (process.env.SHOTS) await t.pg.screenshot({ path: path.join(__dirname, "shots", "developers-id.png"), fullPage: true });

  // 3) Buat kunci: tampil sekali, tidak tersimpan, hilang setelah ditutup
  await t.pg.click('#apps [data-a="issue"]');
  await t.pg.waitForSelector("dialog[open] input");
  ok((await t.pg.inputValue("dialog[open] input")) === KEY, "Buat kunci: kunci polos tampil di dialog");
  ok(JSON.stringify((await calls(t.pg)).filter((c) => c.n === "api_key_issue")) === JSON.stringify([{ n: "api_key_issue", a: { p_app: "a1" } }]), "Buat kunci: memanggil api_key_issue dengan p_app yang benar");
  ok(!(await t.pg.evaluate(() => document.querySelector("#apps").innerHTML)).includes(KEY), "Buat kunci: kunci tidak ikut di daftar aplikasi");
  await t.pg.click('dialog[open] [data-x="copy"]').catch(() => {});
  await t.pg.click("dialog[open] button.pri");
  await t.pg.waitForTimeout(400);
  const leak = await t.pg.evaluate((k) => ({ dom: document.documentElement.outerHTML.includes(k), ls: JSON.stringify(localStorage).includes(k), ss: JSON.stringify(sessionStorage).includes(k), dlg: document.querySelectorAll("dialog.aqd").length }), KEY);
  ok(!leak.dom && !leak.ls && !leak.ss && leak.dlg === 0, "Tutup dialog: kunci hilang dari DOM, localStorage, dan sessionStorage");
  ok((await t.pg.locator('#apps [data-a="issue"]').count()) === 1, "Tutup dialog: daftar dimuat ulang");

  // 4) Cabut kunci
  await t.pg.click('#apps [data-a="revoke"]');
  await t.pg.waitForSelector("dialog[open]");
  await t.pg.click("dialog[open] button.pri");
  await t.pg.waitForTimeout(400);
  ok(JSON.stringify((await calls(t.pg)).filter((c) => c.n === "api_key_revoke")) === JSON.stringify([{ n: "api_key_revoke", a: { p_key: "k1" } }]), "Cabut: konfirmasi lalu api_key_revoke dengan p_key yang benar");

  // 5) Form: validasi klien (tanpa RPC), lalu kirim benar
  const next = (pg) => pg.click("#d_next");
  await t.pg.click('#dvNav [data-tab="new"]');
  await t.pg.fill("#d_name", "Aplikasi Baru"); await t.pg.fill("#d_url", "https://baru.example.id");
  await t.pg.fill("#d_purpose", "terlalu pendek"); await next(t.pg);
  ok((await t.pg.textContent("#msg")).includes("minimal 40 karakter") && (await calls(t.pg)).filter((c) => c.n === "api_app_submit").length === 0, "Form: tujuan pendek ditolak di klien, RPC tidak dipanggil");
  await t.pg.fill("#d_purpose", "Menampilkan jadwal konser terdekat di aplikasi komunitas kami.");
  await next(t.pg); await t.pg.fill("#d_est", "300"); await next(t.pg);
  await t.pg.fill("#d_chan", "08123456789"); await t.pg.click("#d_send");
  ok((await t.pg.textContent("#msg")).includes("Centang persetujuan"), "Form: tanpa centang persetujuan ditolak");
  await t.pg.check("#d_ok"); await t.pg.click("#d_send"); await t.pg.waitForTimeout(500);
  const sub = (await calls(t.pg)).filter((c) => c.n === "api_app_submit");
  ok(sub.length === 1 && sub[0].a.p_name === "Aplikasi Baru" && sub[0].a.p_est_daily === 300 && sub[0].a.p_contact_email === "budi@contoh.id" && JSON.stringify(sub[0].a.p_scopes) === '["events:read"]' && sub[0].a.p_url === "https://baru.example.id", "Form: api_app_submit dipanggil dengan parameter benar (est angka, scope, email)");
  ok((await t.pg.inputValue("#d_name")) === "", "Form: dikosongkan setelah berhasil");
  ok(t.errs.length === 0, "Masuk: tanpa error JS " + t.errs.join("|"));
  await t.ctx.close();

  // 6) Dua kunci aktif: tombol Buat kunci nonaktif; galat RPC ditampilkan
  t = await open("/id/developers", { session: true, tables: { profiles: [{ id: "u1", nickname: "Budi" }], api_apps: [APPS[0]], api_keys: [K1, K3] }, rpc: { api_app_submit: { data: null, error: { message: "Kamu sudah mengajukan aplikasi dengan nama itu." } } } });
  ok(await t.pg.locator('#apps [data-a="issue"]').isDisabled() && (await t.pg.textContent("#apps")).includes("Sudah 2 kunci aktif. Cabut satu dulu"), "2 kunci aktif: tombol Buat kunci nonaktif dengan keterangan");
  const dis = await t.pg.evaluate(() => { const b = document.querySelector('#apps [data-a="issue"]'); b.focus(); b.click(); return { focus: document.activeElement === b, bg: getComputedStyle(b).backgroundColor, why: !!document.getElementById(b.getAttribute("aria-describedby")) }; });
  const rgb = dis.bg.match(/\d+/g).map(Number);
  ok(!dis.focus && dis.why && Math.max(...rgb.slice(0, 3)) - Math.min(...rgb.slice(0, 3)) < 10 && (await calls(t.pg)).filter((c) => c.n === "api_key_issue").length === 0, "Tombol disabled: abu-abu, tak bisa fokus/klik, ada alasan " + dis.bg);
  await t.pg.click('#dvNav [data-tab="new"]'); await t.pg.fill("#d_name", "Aplikasi Baru"); await t.pg.fill("#d_url", "https://baru.example.id");
  await t.pg.fill("#d_purpose", "Menampilkan jadwal konser terdekat di aplikasi komunitas kami."); await next(t.pg); await t.pg.fill("#d_est", "300"); await next(t.pg); await t.pg.fill("#d_chan", "@budi_dev");
  await t.pg.check("#d_ok"); await t.pg.click("#d_send"); await t.pg.waitForTimeout(400);
  ok((await t.pg.textContent("#msg")).includes("sudah mengajukan aplikasi dengan nama itu"), "Galat dari database ditampilkan apa adanya");
  await t.ctx.close();

  // 7) Versi Inggris
  t = await open("/en/developers", M, "en-GB");
  html = await t.pg.innerHTML("#apps");
  ok(html.includes("Approved") && html.includes("Awaiting review") && html.includes("Rejected") && html.includes("60 requests per minute"), "EN: status dan batas berbahasa Inggris");
  ok((await t.pg.textContent("h1")) === "Developer API" && (await t.pg.textContent("#d_send")) === "Submit app", "EN: judul dan tombol berbahasa Inggris");
  ok(t.errs.length === 0, "EN: tanpa error JS " + t.errs.join("|"));
  if (process.env.SHOTS) await t.pg.screenshot({ path: path.join(__dirname, "shots", "developers-en.png"), fullPage: true });
  await t.ctx.close();

  // 8) Pemakaian, contoh kode, coba API (layar HP sempit)
  const today = new Date().toISOString().slice(0, 10);
  const U = { today, quota: { limit: 2000, used: 30, remaining: 1970 }, keys: { k1: [1, 0, 5, 2, 0, 9, 13] } };
  t = await open("/id/developers", { ...M, rpc: { api_usage_mine: { data: U, error: null } } });
  await t.pg.setViewportSize({ width: 320, height: 700 });
  const sent = [];
  let reply = { status: 200, body: { ok: true, daily_remaining: 1969 }, left: "59" };
  await t.pg.route("**/functions/v1/api/**", (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization" } });
    sent.push({ url: r.request().url(), auth: r.request().headers().authorization });
    return r.fulfill({ status: reply.status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-expose-headers": "X-RateLimit-Remaining", "x-ratelimit-remaining": reply.left }, body: JSON.stringify(reply.body) });
  });
  const txt = await t.pg.textContent("#apps");
  ok(/1\.970 dari 2\.000/.test(txt) && txt.includes("Hari ini: 13") && txt.includes("7 hari terakhir: 30") && (await t.pg.locator(".dv-bar").count()) === 7 && (await t.pg.locator(".dv-old").count()) === 1, "Pemakaian: sisa kuota, hari ini, 7 hari, 7 batang");
  await t.pg.click('#dvNav [data-tab="use"]');
  ok((await t.pg.locator("#dvCode pre").count()) === 2 && (await t.pg.textContent("#dvCode")).includes("curl "), "Contoh: blok curl dan hasil jawaban");
  await t.pg.click('#dvTabs [data-lang="js"]');
  const code = await t.pg.textContent("#dvCode");
  ok(code.includes("await fetch(") && code.includes("gwd_live_...") && !code.includes(KEY), "Contoh: tab JavaScript, hanya placeholder");
  await t.pg.click('#dvCode [data-copy="1"]');
  await t.pg.click('#dvEps [data-ep="/events"]');
  ok((await t.pg.textContent("#dvCode")).includes("/events?limit=5"), "Contoh: pilihan data event");
  for (const ep of ["/ping", "/events", "/mountains", "/cities", "/categories", "/artists/top"]) {
    await t.pg.click('#dvEps [data-ep="' + ep + '"]');
    const r = await t.pg.evaluate(() => { const p = document.querySelector(".dv-resp"); return { j: p.textContent, wide: p.getBoundingClientRect().right <= innerWidth + 1, ox: getComputedStyle(p).overflowX }; });
    ok(!!JSON.parse(r.j).meta.attribution && r.wide && r.ox === "auto", "Hasil " + ep + ": JSON valid, ada attribution, bisa digeser, muat di layar");
  }
  await t.pg.click('#dvCode [data-copy="resp"]');
  await t.pg.click('#dvNav [data-tab="keys"]');
  await t.pg.fill("#d_try", "bukan-kunci"); await t.pg.click("#dvTryBtn");
  ok(sent.length === 0, "Coba API: format salah tidak dikirim");
  await t.pg.fill("#d_try", KEY); await t.pg.click("#dvTryBtn"); await t.pg.waitForTimeout(500);
  let out = await t.pg.textContent("#dvTryOut");
  ok(sent.length === 1 && sent[0].url.endsWith("/functions/v1/api/ping") && sent[0].auth === "Bearer " + KEY && out.includes("200") && out.includes("1.969"), "Coba API: hanya ke /ping, status dan sisa kuota");
  reply = { status: 401, body: { error: { code: 401, reason: "invalid_key", message: "Kunci tidak valid atau sudah dicabut." } }, left: "" };
  await t.pg.click("#dvTryBtn"); await t.pg.waitForTimeout(500);
  out = await t.pg.textContent("#dvTryOut");
  ok(out.includes("401") && out.includes("reason: invalid_key") && out.includes("sudah dicabut"), "Coba API: galat menampilkan reason dan message");
  const st = await t.pg.evaluate((k) => ({ store: (JSON.stringify(localStorage) + JSON.stringify(sessionStorage)).includes(k), type: document.querySelector("#d_try").type }), KEY);
  ok(!st.store && st.type === "password", "Coba API: kunci tidak disimpan, kolom password");
  await t.pg.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  ok((await t.pg.inputValue("#d_try")) === "", "Coba API: kunci hilang saat halaman ditutup");
  const over = await t.pg.evaluate(() => [...document.querySelectorAll("#wrap *")].filter((e) => !e.closest("pre") && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.tagName + "." + e.className).slice(0, 5));
  ok(over.length === 0, "HP 320px: tidak ada yang melebar keluar layar " + over.join());
  ok((await t.pg.evaluate(() => [...document.querySelectorAll("#wrap .btn")].filter((e) => e.offsetParent).every((e) => e.getBoundingClientRect().height >= 44))), "HP: tombol minimal 44px");
  if (process.env.SHOTS) await t.pg.screenshot({ path: path.join(__dirname, "shots", "developers-hp.png"), fullPage: true });
  ok(t.errs.length === 0, "Fitur baru: tanpa error JS " + t.errs.join("|"));
  await t.ctx.close();

  t = await open("/id/developers", { session: true, tables: { api_apps: [] } });
  ok(await vis(t.pg, "#tab_new") && !(await vis(t.pg, "#tab_keys")), "Tanpa aplikasi: langsung ke form");
  await t.ctx.close();

  // Nama kunci
  t = await open("/id/developers", { session: true, tables: { api_apps: [APPS[0]], api_keys: [{ ...K1, name: "<b>Server utama</b>" }, K3] }, rpc: { api_key_rename: { data: true, error: null } } });
  ok((await t.pg.textContent(".dv-kname")) === "<b>Server utama</b>" && (await t.pg.locator(".dv-kname b").count()) === 0, "Nama kunci: tampil besar sebagai teks");
  await t.pg.locator('#apps [data-a="rename"]').nth(1).click();
  ok((await t.pg.getAttribute("dialog[open] input", "maxlength")) === "40", "Nama kunci: maksimal 40 karakter");
  await t.pg.fill("dialog[open] input", "  Uji coba "); await t.pg.click("dialog[open] button.pri"); await t.pg.waitForTimeout(400);
  ok(JSON.stringify((await calls(t.pg)).filter((c) => c.n === "api_key_rename")) === JSON.stringify([{ n: "api_key_rename", a: { p_key: "k3", p_name: "Uji coba" } }]), "Nama kunci: memanggil api_key_rename");
  ok(t.errs.length === 0, "Nama kunci: tanpa error JS " + t.errs.join("|"));
  await t.ctx.close();
  t = await open("/id/developers", { session: true, noName: true, tables: { api_apps: [APPS[0]], api_keys: [K1] } });
  ok((await t.pg.locator('#apps [data-a="revoke"]').count()) === 1 && (await t.pg.locator('#apps [data-a="rename"]').count()) === 0, "Sebelum SQL nama dipasang: kunci tetap tampil, tanpa tombol nama");
  await t.ctx.close();

  // 9) Fungsi SQL belum dipasang: halaman tetap jalan
  t = await open("/id/developers", { ...M, rpc: { api_usage_mine: { data: null, error: { message: "function not found" } } } });
  ok((await t.pg.textContent("#apps")).includes("Grafik pemakaian belum tersedia") && (await t.pg.locator('#apps [data-a="revoke"]').count()) === 1, "Tanpa fungsi SQL: keterangan tampil, kunci tetap bisa dikelola");
  await t.ctx.close();

  await b.close(); srv.kill();
  console.log(fail ? "\nADA YANG GAGAL" : "\nSEMUA LULUS");
  process.exit(fail);
})().catch((e) => { console.error(e); process.exit(1); });
