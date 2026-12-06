import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

await import("../js/saved-sync-core.js");
const K = globalThis.IB_SavedCore;
const CORE = fs.readFileSync(new URL("../js/saved-sync-core.js", import.meta.url), "utf8");
const SYNC = fs.readFileSync(new URL("../js/saved-sync.js", import.meta.url), "utf8");
const U = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const json = (x) => JSON.parse(JSON.stringify(x));

test("uuids: hanya UUID, huruf kecil, tanpa duplikat; id non-UUID dibuang", () => {
  assert.deepEqual(K.uuids([U(1), U(1).toUpperCase(), "42", "", null, U(2)]), [U(1), U(2)]);
  assert.deepEqual(K.uuids("bukan array"), []);
});
test("merge: gabungan; perangkat kosong tidak menghapus server; id non-UUID lokal tetap ada tapi tidak dikirim", () => {
  const m = K.merge(["42", U(1)], [U(2), U(1)]);
  assert.deepEqual(m.ids, ["42", U(1), U(2)]);
  assert.deepEqual(m.toAdd, []);
  assert.equal(m.changed, true);
  const e = K.merge([], [U(1)]);
  assert.deepEqual(e.ids, [U(1)]);
  const n = K.merge([U(3), "7"], []);
  assert.deepEqual(n.toAdd, [U(3)]);
  assert.equal(n.changed, false);
});
test("diff: tambah dan hapus saja", () => {
  assert.deepEqual(json(K.diff([U(1), U(2)], [U(2), U(3), "9"])), { add: [U(3)], remove: [U(1)] });
  assert.deepEqual(json(K.diff([], [])), { add: [], remove: [] });
});
test("chunks: dipecah per ukuran", () => {
  assert.deepEqual(K.chunks([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(K.chunks([], 2), []);
});

/* Peramban + Supabase palsu */
function world({ uid = "u1", local = [], server = [], tableError = false } = {}) {
  const log = [], ls = new Map([["ib_saved", JSON.stringify(local)]]), L = {}; let srv = server.slice();
  const sb = {
    auth: { getSession: async () => ({ data: { session: uid ? { user: { id: uid } } : null } }), onAuthStateChange: () => {} },
    from: (t) => ({ select: () => ({ limit: async () => { log.push(["select", t]); return tableError ? { error: { message: "no table" } } : { data: srv.map((event_id) => ({ event_id })), error: null }; } }) }),
    rpc: async (name, a) => { log.push([name, a.p_ids]); if (name === "saved_add") srv.push(...a.p_ids); if (name === "saved_remove") srv = srv.filter((x) => !a.p_ids.includes(x)); return { error: null }; },
  };
  const doc = { addEventListener: (t, f) => { L[t] = f; }, dispatchEvent: (e) => { log.push(["event", e.type, e.detail && e.detail.ids]); return true; } };
  const win = { sb, document: doc, localStorage: { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) }, requestIdleCallback: (f) => f(), CustomEvent: class { constructor(type, o) { this.type = type; this.detail = o && o.detail; } } };
  win.window = win;
  const ctx = vm.createContext({ ...win, window: win, setTimeout: (f) => { Promise.resolve().then(f); return 1; }, clearTimeout() {}, CustomEvent: win.CustomEvent, Promise });
  vm.runInContext(CORE, ctx); vm.runInContext(SYNC, ctx);
  return { log, ls, L, srv: () => srv };
}
const settle = () => new Promise((r) => setTimeout(r, 30));

test("login: simpanan perangkat naik ke server, simpanan server turun ke perangkat", async () => {
  const w = world({ local: [U(1), "42"], server: [U(2)] });
  await settle();
  assert.deepEqual(json(JSON.parse(w.ls.get("ib_saved"))), [U(1), "42", U(2)]);
  assert.deepEqual(json(w.srv()).sort(), [U(1), U(2)].sort());                       // "42" tidak dikirim
  assert.ok(w.log.some((l) => l[0] === "event" && l[1] === "ib:saved-merge"));
});
test("tanpa login: tidak ada panggilan ke server sama sekali", async () => {
  const w = world({ uid: null, local: [U(1)] });
  await settle();
  assert.equal(w.log.length, 0);
});
test("tabel belum dipasang: diam, simpanan perangkat utuh, tidak ada RPC", async () => {
  const w = world({ local: [U(1)], tableError: true });
  await settle();
  assert.deepEqual(JSON.parse(w.ls.get("ib_saved")), [U(1)]);
  assert.ok(!w.log.some((l) => l[0] === "saved_add"));
});
test("perubahan sesudahnya: hanya selisih yang dikirim (tambah & hapus)", async () => {
  const w = world({ local: [U(1)], server: [U(1)] });
  await settle();
  w.log.length = 0;
  w.ls.set("ib_saved", JSON.stringify([U(3)]));          // U(1) dibuang, U(3) ditambah
  w.L["ib:saved"]();
  await settle();
  assert.deepEqual(json(w.log.filter((l) => l[0].startsWith("saved_")).map((l) => [l[0], l[1]])), [["saved_add", [U(3)]], ["saved_remove", [U(1)]]]);
  assert.deepEqual(json(w.srv()), [U(3)]);
});
