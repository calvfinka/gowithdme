import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const CORE = fs.readFileSync(new URL("../js/push-core.js", import.meta.url), "utf8");
const NAT = fs.readFileSync(new URL("../js/push-native.js", import.meta.url), "utf8");
const GEO = { Bandung: [-6.9175, 107.6191], Cimahi: [-6.8722, 107.5425] };
const TOKEN = "dXNlci10b2tlbi1mY20tMTIzNDU2Nzg5MDpBUEE5MWJGMTIz";
const json = (x) => JSON.parse(JSON.stringify(x));

function world({ native = true, perm = "granted", regError = "", uid = "u1", store = {}, rpcLog = [] } = {}) {
  const ls = new Map(Object.entries(store)), handlers = {}, listeners = {}, calls = [];
  const PN = {
    checkPermissions: async () => ({ receive: perm }),
    requestPermissions: async () => ({ receive: perm === "prompt" ? "granted" : perm }),
    addListener: async (n, f) => { listeners[n] = f; return { remove() { delete listeners[n]; } }; },
    register: () => { calls.push("register"); setTimeout(() => regError ? listeners.registrationError?.({ error: regError }) : listeners.registration?.({ value: TOKEN }), 0); },
    unregister: async () => calls.push("unregister"),
    createChannel: (c) => calls.push(["channel", c]),
  };
  const win = {
    Capacitor: native ? { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { PushNotifications: PN } } : undefined,
    IB_GEO: GEO,
    localStorage: { getItem: (k) => ls.has(k) ? ls.get(k) : null, setItem: (k, v) => ls.set(k, v), removeItem: (k) => ls.delete(k) },
    document: { readyState: "loading", documentElement: { lang: "id" } },
    location: { href: "https://gowithdme.com/id/profil", origin: "https://gowithdme.com" },
    addEventListener: (t, f) => { handlers[t] = f; },
    sb: {
      auth: { getSession: async () => ({ data: { session: uid ? { user: { id: uid } } : null } }) },
      rpc: async (name, args) => { rpcLog.push([name, args]); return { error: null }; },
    },
    toast: (m) => calls.push(["toast", m]),
    setTimeout, clearTimeout, URL,
  };
  const ctx = vm.createContext(win); win.window = win;
  vm.runInContext(CORE, ctx); vm.runInContext(NAT, ctx);
  return { win, ctx, calls, ls, listeners, handlers, rpcLog };
}

test("peramban biasa: tidak tersedia, tidak berbuat apa-apa", () => {
  const w = world({ native: false });
  assert.equal(w.win.IB_PushNative.available(), false);
  w.handlers.load?.();
  assert.deepEqual(w.calls, []);
});

test("aplikasi native: tersedia; channel prioritas tinggi dibuat saat dimuat", () => {
  const w = world();
  assert.equal(w.win.IB_PushNative.available(), true);
  w.handlers.load();
  const ch = w.calls.find((c) => c[0] === "channel")[1];
  assert.equal(ch.id, "gwm_high"); assert.equal(ch.importance, 5); assert.equal(ch.vibration, true);
});

test("register: izin diberikan -> token tersimpan; ditolak -> galat 'denied'", async () => {
  const w = world();
  assert.equal(await w.win.IB_PushNative.register(), TOKEN);
  assert.equal(w.win.IB_PushNative.endpoint(), "https://fcm.native.invalid/" + TOKEN);
  const d = world({ perm: "denied" });
  await assert.rejects(() => d.win.IB_PushNative.register(), /denied/);
  const e = world({ regError: "SERVICE_NOT_AVAILABLE" });
  await assert.rejects(() => e.win.IB_PushNative.register(), /SERVICE_NOT_AVAILABLE/);
});

test("payload: bentuk sama dengan push_save, endpoint penanda, kota tak dikenal -> null", () => {
  const w = world(), N = w.win.IB_PushNative;
  const p = json(N.payload(TOKEN, { city: "bandung", radius: 25, categories: ["konser"] }, GEO, "id"));
  assert.equal(p.p_endpoint, "https://fcm.native.invalid/" + TOKEN);
  assert.equal(p.p_city, "Bandung"); assert.deepEqual(p.p_cities, ["Bandung", "Cimahi"]);
  assert.ok(p.p_p256dh.length >= 20 && p.p_p256dh.length <= 200 && p.p_auth.length >= 8 && p.p_auth.length <= 100); // lolos pemeriksaan push_save
  assert.equal(N.payload(TOKEN, { city: "Atlantis", radius: 0 }, GEO, "id"), null);
  assert.equal(N.payload("pendek", { city: "Bandung" }, GEO, "id"), null);
});

test("ketuk notifikasi: hanya alamat situs sendiri yang dibuka", () => {
  const w = world(), N = w.win.IB_PushNative;
  assert.equal(N.safeUrl("https://gowithdme.com/id/e/x?src=push"), "https://gowithdme.com/id/e/x?src=push");
  assert.equal(N.safeUrl("/id/event"), "https://gowithdme.com/id/event");
  assert.equal(N.safeUrl("https://evil.example/phish"), "");
  assert.equal(N.safeUrl("javascript:alert(1)"), "");
  w.handlers.load();
  w.listeners.pushNotificationActionPerformed({ notification: { data: { url: "https://gowithdme.com/id/event" } } });
  assert.equal(w.win.location.href, "https://gowithdme.com/id/event");
  w.win.location.href = "https://gowithdme.com/id/profil";
  w.listeners.pushNotificationActionPerformed({ notification: { data: { url: "https://evil.example/" } } });
  assert.equal(w.win.location.href, "https://gowithdme.com/id/profil");
});

test("sync: tanpa pilihan tersimpan atau akun beda -> tidak menyimpan apa pun", async () => {
  const a = world(); assert.equal(await a.win.IB_PushNative.sync(), "none"); assert.deepEqual(a.rpcLog, []);
  const b = world({ store: { gwm_npref: JSON.stringify({ uid: "lain", city: "Bandung", radius: 25, categories: ["konser"] }) } });
  assert.equal(await b.win.IB_PushNative.sync(), "none"); assert.deepEqual(b.rpcLog, []);
});

test("sync: token berganti -> simpan token baru lewat push_save, buang yang lama", async () => {
  const w = world({ store: { gwm_ntoken: "TOKEN-LAMA-1234567890123456", gwm_npref: JSON.stringify({ uid: "u1", city: "Bandung", radius: 25, categories: ["konser"] }) } });
  assert.equal(await w.win.IB_PushNative.sync(), "saved");
  assert.equal(w.rpcLog[0][0], "push_save"); assert.equal(w.rpcLog[0][1].p_endpoint, "https://fcm.native.invalid/" + TOKEN);
  assert.deepEqual(json(w.rpcLog[1]), ["push_remove", { p_endpoint: "https://fcm.native.invalid/TOKEN-LAMA-1234567890123456" }]);
});

test("sync: izin dicabut -> tidak meminta izin baru", async () => {
  const w = world({ perm: "denied", store: { gwm_npref: JSON.stringify({ uid: "u1", city: "Bandung", radius: 25, categories: ["konser"] }) } });
  assert.equal(await w.win.IB_PushNative.sync(), "none");
  assert.ok(!w.calls.includes("register"));
});
