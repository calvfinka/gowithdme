// Uji pembayaran Midtrans: harga server harus sama dengan hitungan di browser, tanda tangan, status, dan izin SQL.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as core from "../supabase/functions/midtrans/core.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
globalThis.window = globalThis;
await import("../js/monetize-core.js");
const MC = globalThis.IB_MonetizeCore;
const sql = readFileSync(path.join(root, "supabase/schema_midtrans.sql"), "utf8");

test("harga server = harga browser untuk semua paket dan durasi 1-12 minggu", () => {
  for (const pkg of ["city_spotlight", "national_portal"])
    for (let w = 1; w <= 12; w++)
      assert.equal(core.computeAmount(pkg, w), MC.estimatePromoCampaign({ tierId: pkg, weeks: w, city: "Bandung" }).totalCostIdr, `${pkg} ${w}`);
});

test("paket gratis/tak dikenal = 0; durasi liar dibatasi 1-12", () => {
  assert.equal(core.computeAmount("free", 4), 0);
  assert.equal(core.computeAmount("apa-saja", 4), 0);
  assert.equal(core.computeAmount("city_spotlight", 999), core.computeAmount("city_spotlight", 12));
  assert.equal(core.computeAmount("city_spotlight", -5), 149000);
  assert.equal(core.computeAmount("city_spotlight", null), 149000);
});

test("order_id: unik per percobaan, maks 50 karakter, bisa dikembalikan ke kode lead", () => {
  const code = "GoWithDME-BDG-CTY-AB12CD";
  assert.equal(core.buildOrderId(code, 3), code + "-3");
  assert.notEqual(core.buildOrderId(code, 1), core.buildOrderId(code, 2));
  assert.ok(core.buildOrderId("x".repeat(200), 99).length <= 50);
  assert.equal(core.codeFromOrderId(core.buildOrderId(code, 7)), code);
  assert.equal(core.codeFromOrderId("tanpa-angka-akhir-x"), "");
});

test("tanda tangan: benar lolos; diubah satu karakter, kunci salah, atau kosong ditolak", async () => {
  const n = { order_id: "A-1", status_code: "200", gross_amount: "149000.00" };
  n.signature_key = await core.signatureFor(n, "SB-Mid-server-rahasia");
  assert.equal(await core.verifySignature(n, "SB-Mid-server-rahasia"), true);
  assert.equal(await core.verifySignature({ ...n, gross_amount: "1000.00" }, "SB-Mid-server-rahasia"), false);
  assert.equal(await core.verifySignature(n, "kunci-lain"), false);
  assert.equal(await core.verifySignature({ ...n, signature_key: "" }, "SB-Mid-server-rahasia"), false);
  assert.equal(await core.verifySignature(n, ""), false);
});

test("status: settlement dan capture+accept = paid; capture+challenge menunggu; deny/expire = failed", () => {
  assert.equal(core.mapStatus({ transaction_status: "settlement" }), "paid");
  assert.equal(core.mapStatus({ transaction_status: "capture", fraud_status: "accept" }), "paid");
  assert.equal(core.mapStatus({ transaction_status: "capture", fraud_status: "challenge" }), "pending");
  assert.equal(core.mapStatus({ transaction_status: "pending" }), "pending");
  for (const t of ["deny", "cancel", "expire", "failure"]) assert.equal(core.mapStatus({ transaction_status: t }), "failed", t);
  assert.equal(core.mapStatus({ transaction_status: "refund" }), "pending");
  assert.equal(core.mapStatus(null), "pending");
});

test("gross_amount string desimal -> angka rupiah", () => {
  assert.equal(core.grossToIdr("149000.00"), 149000);
  assert.ok(Number.isNaN(core.grossToIdr("abc")));
});

test("Snap body: jumlah dan item cocok, nama item <= 50 karakter, telepon berawalan +", () => {
  const b = core.buildSnapBody({ package: "national_portal", weeks: 2, organizer_name: "EO Maju", contact_wa: "628123456789" }, 918160, "C-1", "https://gowithdme.com/id/");
  assert.equal(b.transaction_details.gross_amount, 918160);
  assert.equal(b.item_details[0].price, 918160);
  assert.ok(b.item_details[0].name.length <= 50);
  assert.equal(b.customer_details.phone, "+628123456789");
  assert.equal(b.callbacks.finish, "https://gowithdme.com/id/");
});

test("SQL: fungsi pembayaran hanya untuk service_role, bukan anon/authenticated", () => {
  assert.match(sql, /revoke all on function midtrans_prepare\(text, bigint\) from public, anon, authenticated/);
  assert.match(sql, /revoke all on function midtrans_record\(text, text, text, bigint, text\) from public, anon, authenticated/);
  assert.doesNotMatch(sql, /grant execute on function midtrans_(prepare|record)[^;]*\b(anon|authenticated)\b/);
  assert.match(sql, /pay_expected_idr = p_paid_idr/); // nominal bayar harus sama dengan harga yang dikunci server
});
