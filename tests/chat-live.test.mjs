import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const SRC = fs.readFileSync(new URL("../js/chat-live.js", import.meta.url), "utf8");
const tick = () => new Promise((r) => setTimeout(r, 20));

async function run(row) {
  let onInsert; const added = [], calls = [];
  const el = () => ({ setAttribute() {}, remove() {}, appendChild() {}, addEventListener() {}, classList: { add() {} }, style: {}, querySelectorAll: () => [], dataset: {} });
  const ls = { "sb-x-auth-token": "{}" };
  const store = new Proxy(ls, { get: (o, k) => k === "getItem" ? (x) => o[x] ?? null : k === "setItem" ? (x, v) => { o[x] = v; } : k === "removeItem" ? (x) => { delete o[x]; } : o[k] });
  const channel = { on(_t, f, cb) { if (f.event === "INSERT") onInsert = cb; return channel; }, subscribe() {} };
  const sb = { auth: { signOut: async () => calls.push("out"), getSession: async () => ({ data: { session: { user: { id: "me" } } } }) },
    rpc: async (n) => { calls.push(n); return { data: n === "chat_inbox" ? [row] : 3 }; }, channel: () => channel };
  const badge = { textContent: "", hidden: true };
  const document = { documentElement: { lang: "id" }, hidden: false, hasFocus: () => true, createElement: el, head: el(), body: { appendChild: (a) => added.push(a) },
    addEventListener() {}, querySelector: () => null, getElementById: (i) => i === "tbMsgBadge" ? badge : null };
  const window = { sb, IB_CONFIG: {} };
  vm.runInNewContext(SRC, { window, sb, document, navigator: {}, localStorage: store, location: { pathname: "/id/event", search: "" }, URLSearchParams, setTimeout, clearTimeout, setInterval: () => 0, Date, JSON, Promise });
  await tick(); onInsert({ new: { id: "m1", thread_id: "t1", sender_id: "other" } }); await tick();
  return { added, badge, calls, sb };
}
test("pesan masuk: muncul pemberitahuan bernama dan badge terisi", async () => {
  const r = await run({ thread_id: "t1", nickname: "Sari" });
  assert.equal(r.added[0].dataset.name, "Sari"); // spanduk melayang memuat nama pengirim
  assert.match(r.added[0].href, /^pesan\?t=t1$/);
  assert.equal(r.badge.textContent, 3);
});
test("diblokir atau dibisukan: tidak ada pemberitahuan", async () => {
  for (const f of ["blocked", "muted"]) assert.equal((await run({ thread_id: "t1", [f]: true })).added.length, 0);
});
test("keluar akun tetap diteruskan ke Supabase", async () => {
  const r = await run({ thread_id: "t1" }); await r.sb.auth.signOut();
  assert.ok(r.calls.includes("out"));
});
