-- GoWithDME: pembayaran otomatis Midtrans untuk order promosi (sponsorship_leads).
-- Aman dijalankan berulang. Jalankan SETELAH patch_sponsor_leads.sql.
-- Tabel tetap tertutup untuk aplikasi (RLS). Hanya Edge Function `midtrans` (service role) yang menulis kolom ini;
-- admin melihatnya lewat admin_list_sponsor_leads (setof sponsorship_leads, kolom baru ikut otomatis).

alter table sponsorship_leads
  add column if not exists pay_status        text not null default 'unpaid',  -- unpaid | pending | paid | failed
  add column if not exists pay_expected_idr  bigint,                          -- harga hitungan server (bukan dari browser)
  add column if not exists pay_attempts      int not null default 0,
  add column if not exists midtrans_order_id text,
  add column if not exists payment_type      text,
  add column if not exists pay_updated_at    timestamptz;

alter table sponsorship_leads drop constraint if exists sponsorship_leads_pay_status_chk;
alter table sponsorship_leads add constraint sponsorship_leads_pay_status_chk
  check (pay_status in ('unpaid', 'pending', 'paid', 'failed'));

create index if not exists sponsorship_leads_midtrans_idx on sponsorship_leads (midtrans_order_id) where midtrans_order_id is not null;

-- Tahap 1 (dipanggil Edge Function): siapkan pembayaran. Mengunci harga di server dan menaikkan nomor percobaan.
-- Mengembalikan baris lead atau tidak ada baris bila tidak boleh dibayar (tidak ketemu / gratis / sudah lunas).
create or replace function midtrans_prepare(p_code text, p_amount bigint)
returns table (id uuid, organizer_name text, contact_wa text, contact_email text, package text, weeks int, attempt int)
language plpgsql security definer set search_path = public as $$
begin
  return query
  update sponsorship_leads l
     set pay_expected_idr = p_amount,
         pay_attempts = l.pay_attempts + 1,
         pay_status = 'pending',
         pay_updated_at = now()
   where l.order_code = p_code
     and l.package in ('city_spotlight', 'national_portal')
     and l.pay_status <> 'paid'
     and l.pay_attempts < 10
  returning l.id, l.organizer_name, l.contact_wa, l.contact_email, l.package, l.weeks, l.pay_attempts;
end $$;

-- Tahap 2 (dipanggil webhook): catat hasil. Idempotent: lead yang sudah 'paid' tidak pernah diturunkan lagi.
create or replace function midtrans_record(
  p_code text, p_order_id text, p_status text, p_paid_idr bigint, p_type text
) returns boolean language plpgsql security definer set search_path = public as $$
declare v_ok boolean := false;
begin
  if p_status not in ('pending', 'paid', 'failed') then raise exception 'status tidak valid'; end if;
  if p_status = 'paid' then
    update sponsorship_leads
       set pay_status = 'paid', paid_at = coalesce(paid_at, now()), paid_idr = p_paid_idr,
           invoice_no = coalesce(invoice_no, p_order_id), midtrans_order_id = p_order_id,
           payment_type = p_type, status = case when status in ('new', 'contacted') then 'won' else status end,
           pay_updated_at = now(), updated_at = now()
     where order_code = p_code and pay_expected_idr is not null and pay_expected_idr = p_paid_idr;
    v_ok := found;
  else
    update sponsorship_leads
       set pay_status = p_status, midtrans_order_id = p_order_id, payment_type = coalesce(p_type, payment_type), pay_updated_at = now()
     where order_code = p_code and pay_status <> 'paid';
    v_ok := found;
  end if;
  return v_ok;
end $$;

-- Fungsi di atas HANYA boleh dipanggil service role (Edge Function), tidak oleh browser.
revoke all on function midtrans_prepare(text, bigint) from public, anon, authenticated;
revoke all on function midtrans_record(text, text, text, bigint, text) from public, anon, authenticated;
grant execute on function midtrans_prepare(text, bigint) to service_role;
grant execute on function midtrans_record(text, text, text, bigint, text) to service_role;

-- Pembeli melihat status order sendiri lewat kode order (acak, sulit ditebak). Tidak membuka data pribadi.
create or replace function promo_order_status(p_code text)
returns jsonb language sql security definer stable set search_path = public as $$
  select jsonb_build_object('status', pay_status, 'paid_at', paid_at, 'amount', pay_expected_idr)
    from sponsorship_leads where order_code = left(coalesce(p_code, ''), 60);
$$;
revoke all on function promo_order_status(text) from public;
grant execute on function promo_order_status(text) to anon, authenticated;
