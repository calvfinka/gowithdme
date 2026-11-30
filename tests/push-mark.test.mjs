import test from "node:test";
import assert from "node:assert/strict";
import { mark, logRun, CHUNK } from "../supabase/functions/push-digest/mark.js";

/* Klien Supabase palsu: mencatat setiap panggilan. rpc: hasil yang diatur; tabel: baris fail_count. */
function fake({ rpc = { data: { ok: 1 }, error: null }, rows = {} } = {}) {
  const log = [];
  const db = {
    rpc: async (name, args) => { log.push(["rpc", name, args]); return rpc; },
    from: (t) => {
      const q = { t, op: null, vals: null };
      const api = {
        update: (v) => { q.op = "update"; q.vals = v; return api; },
        delete: () => { q.op = "delete"; return api; },
        select: () => { q.op = "select"; return api; },
        in: async (_c, ids) => {
          log.push([q.op, q.t, q.vals, ids]);
          if (q.op === "select") return { data: ids.filter((i) => i in rows).map((i) => ({ id: i, fail_count: rows[i] })) };
          return { data: null, error: null };
        },
      };
      return api;
    },
  };
  return { db, log };
}
const T = "2026-11-30T03:00:00.000Z";

test("tanpa apa-apa untuk dicatat -> tidak memanggil basis data", async () => {
  const { db, log } = fake();
  assert.deepEqual(await mark(db, { startedAt: T }), { via: "none" });
  assert.equal(log.length, 0);
});
test("SQL sudah dipasang: tepat SATU panggilan rpc push_mark", async () => {
  const { db, log } = fake();
  const r = await mark(db, { ok: [1, 2], dead: [3], failed: [4], startedAt: T, maxFails: 5 });
  assert.equal(r.via, "rpc");
  assert.equal(log.length, 1);
  assert.deepEqual(log[0], ["rpc", "push_mark", { p_ok: [1, 2], p_dead: [3], p_failed: [4], p_started: T, p_max_fails: 5 }]);
});
test("SQL belum dipasang: jatuh ke pembaruan massal per 200 id (bukan satu per langganan)", async () => {
  const ids = Array.from({ length: 450 }, (_, i) => i + 1);
  const { db, log } = fake({ rpc: { data: null, error: { message: "Could not find the function public.push_mark" } } });
  const r = await mark(db, { ok: ids, startedAt: T });
  assert.equal(r.via, "fallback");
  const upd = log.filter((l) => l[0] === "update");
  assert.deepEqual(upd.map((l) => l[3].length), [CHUNK, CHUNK, 50]);
  assert.deepEqual(upd[0][2], { last_sent_at: T, fail_count: 0 });
});
test("cadangan: yang mati dihapus; gagal dinaikkan, dan dibuang saat mencapai batas", async () => {
  const { db, log } = fake({ rpc: { data: null, error: { message: "x" } }, rows: { 10: 0, 11: 1, 12: 4, 13: 1 } });
  await mark(db, { dead: [7, 8], failed: [10, 11, 12, 13], startedAt: T, maxFails: 5 });
  assert.deepEqual(log.find((l) => l[0] === "delete" && l[3].includes(7))[3], [7, 8]);
  assert.deepEqual(log.find((l) => l[0] === "delete" && l[3].includes(12))[3], [12]);
  const upd = log.filter((l) => l[0] === "update");
  assert.equal(upd.length, 2);                                   // dikelompokkan per nilai baru, bukan per langganan
  assert.deepEqual(upd.find((l) => l[2].fail_count === 1)[3], [10]);
  assert.deepEqual(upd.find((l) => l[2].fail_count === 2)[3], [11, 13]);
});

test("logRun: satu panggilan push_log_add dengan angka putaran", async () => {
  const { db, log } = fake({ rpc: { data: null, error: null } });
  const r = await logRun(db, { due: 5, sent: 3, dead: 1, failed: 1, via: "rpc" });
  assert.deepEqual(r, { logged: true });
  assert.deepEqual(log, [["rpc", "push_log_add", { p_due: 5, p_sent: 3, p_dead: 1, p_failed: 1, p_via: "rpc" }]]);
});
test("logRun: SQL belum dipasang (error) -> tidak melempar, logged false", async () => {
  const { db } = fake({ rpc: { data: null, error: { message: "Could not find the function push_log_add" } } });
  const r = await logRun(db, { due: 1, sent: 1 });
  assert.equal(r.logged, false);
  assert.match(r.reason, /push_log_add/);
});
test("logRun: klien melempar -> tetap tidak melempar", async () => {
  const db = { rpc: async () => { throw new Error("jaringan putus"); } };
  assert.deepEqual(await logRun(db, {}), { logged: false, reason: "jaringan putus" });
});
