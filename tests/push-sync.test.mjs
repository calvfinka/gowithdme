import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const CORE = fs.readFileSync(new URL("../js/push-core.js", import.meta.url), "utf8");
const SYNC = fs.readFileSync(new URL("../js/push-sync.js", import.meta.url), "utf8");
const KEY = "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U";
const GEO = { Bandung: [-6.9175, 107.6191], Cimahi: [-6.8722, 107.5425] };
const STORE = "gwm_push_v1";
const json = (x) => JSON.parse(JSON.stringify(x));          // objek dari konteks vm punya prototipe lain

/* Peramban + Supabase palsu. o: {uid, perm, sub (null = tak ada langganan), subKey, store (isi localStorage), row (baris server), pushSaveError} */
function world(o = {}) {
  const log = [], ls = new Map();
  if (o.store) ls.set(STORE, JSON.stringify(o.store));
  let n = 0;
  const mkSub = (endpoint, key) => ({
    endpoint, options: { applicationServerKey: key },
    toJSON: () => ({ endpoint, keys: { p256dh: "P".repeat(30), auth: "A".repeat(12) } }),
    unsubscribe: async () => { log.push(["unsubscribe", endpoint]); cur = null; return true; },
  });
  const goodKey = () => { const c = vm.runInContext("IB_PushCore.keyBytes('" + KEY + "')", ctx); return c.buffer.slice(0); };
  let cur = null;
  const sb = {
    auth: { getSession: async () => ({ data: { session: o.uid ? { user: { id: o.uid } } : null } }) },
    from: () => ({ select: () => ({ eq: (_c, ep) => ({ maybeSingle: async () => { log.push(["select", ep]); return { data: o.row ?? null, error: o.selectError ? { message: "x" } : null }; } }) }) }),
    rpc: async (name, args) => { log.push(["rpc", name, args]); return { error: (name === "push_save" && o.pushSaveError) || (name === "push_track_tap" && o.tapError) ? { message: "boom" } : null }; },
  };
  const handlers = {};
  const win = {
    isSecureContext: true, PushManager: function () {}, IB_CONFIG: { VAPID_PUBLIC_KEY: KEY }, IB_GEO: GEO, sb,
    Notification: { permission: o.perm ?? "granted" },
    document: { readyState: "loading", documentElement: { lang: "id" } },
    navigator: {
      userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/120", platform: "Linux", maxTouchPoints: 5,
      serviceWorker: {
        addEventListener: (t, f) => { handlers[t] = f; },
        ready: Promise.resolve({ pushManager: {
          getSubscription: async () => cur,
          subscribe: async (opt) => { n++; log.push(["subscribe", opt.userVisibleOnly]); cur = mkSub("https://push.example/new" + n, opt.applicationServerKey.buffer.slice(0)); return cur; },
        } }),
      },
    },
    location: { search: o.search ?? "", pathname: "/id/event", hash: o.hash ?? "" },
    history: { replaceState: (_a, _b, u) => log.push(["replaceState", u]) },
    localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, v), removeItem: (k) => ls.delete(k) },
    atob: globalThis.atob, Date, JSON, Promise, setTimeout: (f) => setTimeout(f, 0), addEventListener() {}, matchMedia: () => ({ matches: false }),
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(CORE, ctx);
  vm.runInContext(SYNC, ctx);
  if (o.sub !== null && o.sub !== undefined) cur = mkSub(o.sub, o.subKey === "other" ? new Uint8Array(65).buffer : goodKey());
  const stored = () => (ls.has(STORE) ? JSON.parse(ls.get(STORE)) : null);
  return { win, log, ls, stored, handlers, run: (opt) => win.IB_PushSync.run(opt).then(json) };
}
const prefs = (o = {}) => ({ uid: "u1", endpoint: "https://push.example/old", city: "Bandung", radius: 25, categories: ["konser"], ts: 1, ...o });
const names = (w) => w.log.map((l) => l[0] + (l[1] && typeof l[1] === "string" && l[0] === "rpc" ? ":" + l[1] : ""));

test("sehat: langganan ada, kunci cocok, baris di server ada -> tidak ada yang diubah", async () => {
  const w = world({ uid: "u1", sub: "https://push.example/old", store: prefs(), row: { city: "Bandung" } });
  const r = await w.run();
  assert.equal(r.act, "none");
  assert.ok(!names(w).some((x) => x.startsWith("rpc") || x === "subscribe"));
  assert.ok(w.stored().ts > 1);                                  // waktu cek diperbarui
});
test("langganan hilang (dibuang peramban): buat baru, simpan, buang alamat lama", async () => {
  const w = world({ uid: "u1", sub: null, store: prefs() });
  const r = await w.run();
  assert.deepEqual(r, { act: "subscribe", saved: true });
  assert.deepEqual(names(w), ["subscribe", "rpc:push_save", "rpc:push_remove"]);
  const save = w.log.find((l) => l[1] === "push_save")[2];
  assert.equal(save.p_city, "Bandung");
  assert.deepEqual(json(save.p_cities), ["Bandung", "Cimahi"]);
  assert.equal(save.p_endpoint, "https://push.example/new1");
  assert.deepEqual(json(w.log.find((l) => l[1] === "push_remove")[2]), { p_endpoint: "https://push.example/old" });
  assert.equal(w.stored().endpoint, "https://push.example/new1");
});
test("alamat langganan berganti: simpan yang baru, buang yang lama; tidak membuat langganan baru", async () => {
  const w = world({ uid: "u1", sub: "https://push.example/rot", store: prefs(), row: null });
  const r = await w.run();
  assert.deepEqual(r, { act: "save", saved: true });
  assert.ok(!names(w).includes("subscribe"));
  assert.equal(w.log.find((l) => l[1] === "push_save")[2].p_endpoint, "https://push.example/rot");
  assert.deepEqual(json(w.log.find((l) => l[1] === "push_remove")[2]), { p_endpoint: "https://push.example/old" });
});
test("kunci VAPID situs berganti: buang langganan lama, buat baru dengan kunci baru", async () => {
  const w = world({ uid: "u1", sub: "https://push.example/old", subKey: "other", store: prefs(), row: { city: "Bandung" } });
  const r = await w.run();
  assert.deepEqual(r, { act: "resubscribe", saved: true });
  assert.deepEqual(names(w).filter((x) => x !== "select"), ["unsubscribe", "subscribe", "rpc:push_save", "rpc:push_remove"]);
});
test("baris di server hilang (alamat sama): simpan ulang tanpa membuang apa pun", async () => {
  const w = world({ uid: "u1", sub: "https://push.example/old", store: prefs(), row: null });
  const r = await w.run();
  assert.deepEqual(r, { act: "save", saved: true });
  assert.ok(!names(w).includes("rpc:push_remove"));
});
test("pengguna lama (belum ada pilihan tersimpan): diambil dari baris server, tanpa mengubah langganan", async () => {
  const w = world({ uid: "u1", sub: "https://push.example/cur", row: { city: "Bandung", radius_km: 10, categories: ["festival"] } });
  const r = await w.run();
  assert.equal(r.act, "none");
  assert.ok(!names(w).some((x) => x.startsWith("rpc")));
  const s = w.stored();
  assert.equal(s.uid, "u1"); assert.equal(s.endpoint, "https://push.example/cur"); assert.equal(s.radius, 10);
  assert.deepEqual(s.categories, ["festival"]);
});
test("pilihan milik akun lain di perangkat ini tidak dipakai", async () => {
  const w = world({ uid: "u2", sub: null, store: prefs({ uid: "u1" }) });
  const r = await w.run();
  assert.equal(r.act, "none");
  assert.ok(!names(w).includes("subscribe"));
});
test("tanpa login, izin belum diberikan, atau ditolak: tidak berbuat apa-apa dan tidak meminta izin", async () => {
  for (const o of [{ uid: "" }, { uid: "u1", perm: "default" }, { uid: "u1", perm: "denied" }]) {
    const w = world({ sub: null, store: prefs(), ...o });
    const r = await w.run({ force: true });
    assert.ok(["none", "skip"].includes(r.act), JSON.stringify(o));
    assert.ok(!names(w).includes("subscribe"));
  }
});
test("push_save gagal (mis. SQL/jaringan): tidak mencatat keberhasilan palsu dan tidak membuang alamat lama", async () => {
  const w = world({ uid: "u1", sub: null, store: prefs(), pushSaveError: true });
  const r = await w.run();
  assert.deepEqual(r, { act: "subscribe", saved: false });
  assert.ok(!names(w).includes("rpc:push_remove"));
  assert.equal(w.stored().endpoint, "https://push.example/old");
});
test("belum waktunya cek (kurang dari 6 jam): tidak bertanya ke server", async () => {
  const w = world({ uid: "u1", sub: "https://push.example/old", store: prefs({ ts: Date.now() - 1000 }), row: null });
  const r = await w.run();
  assert.equal(r.act, "none");
  assert.ok(!names(w).includes("select"));
});
test("pesan dari service worker memaksa cek walau belum waktunya", async () => {
  const w = world({ uid: "u1", sub: "https://push.example/rot", store: prefs({ ts: Date.now() - 1000 }), row: null });
  w.handlers.message({ data: { type: "gwm-push-changed" } });
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(names(w).includes("rpc:push_save"));
  w.handlers.message({ data: { type: "lain" } });                 // pesan lain diabaikan
});
test("remember / forget: pilihan tersimpan per akun, dan dihapus saat dimatikan", async () => {
  const w = world({ uid: "u1", sub: null });
  await w.win.IB_PushSync.remember({ city: "Bandung", radius: 25, categories: ["konser"] }, "https://push.example/a");
  assert.equal(w.stored().uid, "u1");
  assert.equal(w.stored().endpoint, "https://push.example/a");
  w.win.IB_PushSync.forget();
  assert.equal(w.stored(), null);
});
test("galat tak terduga (select melempar) tidak keluar sebagai pengecualian", async () => {
  const w = world({ uid: "u1", sub: "https://push.example/old", store: prefs({ ts: 0 }), row: null });
  w.win.sb.from = () => { throw new Error("kaboom"); };
  const r = await w.run();
  assert.equal(r.act, "error");
});

/* ---- pengukuran: ketukan notifikasi ---- */
const tapped = (w) => w.log.filter((l) => l[0] === "rpc" && l[1] === "push_track_tap").length;
const urlOf = (w) => (w.log.find((l) => l[0] === "replaceState") || [])[1];

test("ketukan notifikasi (login): dicatat satu kali dan ?src=push dihapus dari alamat", async () => {
  const w = world({ uid: "u1", search: "?src=push" });
  assert.equal(await w.win.IB_PushSync.tap(), "ok");
  assert.equal(tapped(w), 1);
  assert.equal(urlOf(w), "/id/event");
});
test("ketukan notifikasi: parameter lain dan hash dipertahankan", async () => {
  for (const [search, want] of [["?src=push&a=1", "/id/event?a=1"], ["?a=1&src=push", "/id/event?a=1"], ["?a=1&src=push&b=2", "/id/event?a=1&b=2"]]) {
    const w = world({ uid: "u1", search, hash: "#x" });
    await w.win.IB_PushSync.tap();
    assert.equal(urlOf(w), want + "#x", search);
  }
});
test("tanpa penanda src=push: tidak ada pencatatan dan alamat tidak diubah", async () => {
  for (const search of ["", "?a=1", "?src=pushy", "?xsrc=push"]) {
    const w = world({ uid: "u1", search });
    assert.equal(await w.win.IB_PushSync.tap(), "no", search);
    assert.equal(tapped(w), 0);
    assert.equal(urlOf(w), undefined);
  }
});
test("ketukan tanpa login: penanda dibuang, tidak memanggil server", async () => {
  const w = world({ uid: "", search: "?src=push" });
  assert.equal(await w.win.IB_PushSync.tap(), "anon");
  assert.equal(tapped(w), 0);
  assert.equal(urlOf(w), "/id/event");
});
test("ketukan: SQL belum dipasang / error -> tidak melempar, penanda tetap dibuang", async () => {
  const w = world({ uid: "u1", search: "?src=push", tapError: true });
  assert.equal(await w.win.IB_PushSync.tap(), "error");
  assert.equal(urlOf(w), "/id/event");
});
