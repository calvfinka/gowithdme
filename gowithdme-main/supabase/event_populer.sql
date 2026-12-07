-- Kartu "Yang Baru Di Daerah Kamu" (beranda): daftar event paling banyak dilihat.
-- Aman dijalankan ulang. Hanya MEMBACA site_hits dan hanya mengembalikan event_id + jumlah pengunjung unik per event.
-- Tidak ada kode pengunjung (vid), IP, perangkat, atau waktu yang keluar. Tabel site_hits tetap tertutup untuk publik (RLS).
-- Sebelum SQL ini dipasang, bagian "Paling ramai" di kartu otomatis disembunyikan (bagian lain tetap jalan).

create or replace function public.event_populer(p_days int default 14, p_limit int default 12)
returns table(event_id uuid, views bigint)
language sql stable security definer
set search_path = public
as $$
  select h.event_id, count(distinct h.vid)::bigint as views
  from site_hits h
  join events e on e.id = h.event_id
  where h.kind = 'event'
    and h.at > now() - make_interval(days => least(greatest(coalesce(p_days, 14), 1), 90))
    and e.status = 'published'
    and coalesce(e.end_date, e.event_date) >= (now() at time zone 'Asia/Jakarta')::date
  group by h.event_id
  order by 2 desc, 1
  limit least(greatest(coalesce(p_limit, 12), 1), 30)
$$;

revoke all on function public.event_populer(int, int) from public;
grant execute on function public.event_populer(int, int) to anon, authenticated;
