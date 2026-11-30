// Mencatat hasil satu putaran pengiriman push. Murni terhadap klien Supabase yang diberikan, jadi bisa diuji dengan klien palsu
// (tests/push-mark.test.mjs). Lihat supabase/push_keandalan.sql untuk fungsi push_mark.
//
// Jalur cepat: SATU panggilan rpc("push_mark"). Bila fungsi itu belum dipasang (atau gagal), jalur cadangan memakai pembaruan massal per
// CHUNK id (bukan satu per langganan) supaya tetap jalan di basis data yang belum dimutakhirkan.

export const CHUNK = 200;

const chunks = (arr, n = CHUNK) => {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};

export async function mark(db, { ok = [], dead = [], failed = [], startedAt, maxFails = 5 }) {
  if (!ok.length && !dead.length && !failed.length) return { via: "none" };

  const { data, error } = await db.rpc("push_mark", {
    p_ok: ok, p_dead: dead, p_failed: failed, p_started: startedAt, p_max_fails: maxFails,
  });
  if (!error) return { via: "rpc", result: data };

  // ---- jalur cadangan ----
  for (const ids of chunks(ok)) {
    await db.from("push_subscriptions").update({ last_sent_at: startedAt, fail_count: 0 }).in("id", ids);
  }
  for (const ids of chunks(dead)) {
    await db.from("push_subscriptions").delete().in("id", ids);
  }
  for (const ids of chunks(failed)) {
    const { data: rows } = await db.from("push_subscriptions").select("id, fail_count").in("id", ids);
    const drop = [];
    const byCount = new Map();
    for (const r of rows ?? []) {
      const n = (r.fail_count ?? 0) + 1;
      if (n >= maxFails) { drop.push(r.id); continue; }
      if (!byCount.has(n)) byCount.set(n, []);
      byCount.get(n).push(r.id);
    }
    if (drop.length) await db.from("push_subscriptions").delete().in("id", drop);
    for (const [n, group] of byCount) await db.from("push_subscriptions").update({ fail_count: n }).in("id", group);
  }
  return { via: "fallback", reason: error.message };
}

// Catat ringkasan satu putaran ke push_log (supabase/push_pengukuran.sql). Pengukuran tidak boleh menggagalkan pengiriman:
// bila SQL-nya belum dipasang atau error, kembalikan {logged:false} tanpa melempar.
export async function logRun(db, { due = 0, sent = 0, dead = 0, failed = 0, via = "" } = {}) {
  try {
    const { error } = await db.rpc("push_log_add", { p_due: due, p_sent: sent, p_dead: dead, p_failed: failed, p_via: String(via || "") });
    return error ? { logged: false, reason: error.message } : { logged: true };
  } catch (e) {
    return { logged: false, reason: String(e && e.message || e) };
  }
}
