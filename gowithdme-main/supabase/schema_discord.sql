-- GoWithDME: sambungan akun Discord <-> akun website. Jalankan di Supabase > SQL Editor. Aman diulang.
-- Disimpan di tabel TERPISAH (bukan profiles) karena profiles bisa dilihat semua pengguna login;
-- ID Discord hanya boleh dilihat pemiliknya. Penulisan hanya lewat Edge Function discord-sync (service role).

create table if not exists discord_links(
  user_id uuid primary key references auth.users(id) on delete cascade,
  discord_id text not null unique check (discord_id ~ '^[0-9]{5,25}$'),
  discord_username text check (length(discord_username) <= 100),
  in_guild boolean not null default false,
  linked_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

alter table discord_links enable row level security;

drop policy if exists "baca sambungan discord sendiri" on discord_links;
create policy "baca sambungan discord sendiri" on discord_links
  for select to authenticated using (auth.uid() = user_id);

-- Pengguna boleh memutus sambungan sendiri (menghapus barisnya). Tidak ada policy insert/update: hanya service role.
drop policy if exists "putus sambungan discord sendiri" on discord_links;
create policy "putus sambungan discord sendiri" on discord_links
  for delete to authenticated using (auth.uid() = user_id);

revoke all on discord_links from anon;
revoke insert, update on discord_links from authenticated;

-- Cek:
--   select count(*), count(*) filter (where in_guild) as di_server from discord_links;
