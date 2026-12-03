// supabase/functions/discord-sync/index.ts
// Menyambungkan akun Discord pengguna ke akun website, lalu memasukkan ke server GoWithDME dengan peran "Member".
//
// Dipanggil dari js/auth.js setelah pengguna MASUK DENGAN DISCORD (POST, header Authorization: Bearer <token login>).
// Body (opsional): {"provider_token": "<access token Discord dari sesi OAuth>"}  -> dipakai SEKALI untuk menambahkan
// pengguna ke server (scope guilds.join). Token itu TIDAK disimpan dan tidak pernah dicatat.
//
// Secret (Edge Functions > Secrets):
//   DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, DISCORD_INVITE_URL (opsional, tautan undangan untuk yang belum masuk server)
// SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY tersedia otomatis.
// Setelan: Verify JWT = OFF (fungsi memeriksa token sendiri). Deploy lewat dashboard.
// Bot butuh izin: Manage Roles, Create Instant Invite (dan role bot di atas role "Member").

import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BOT = Deno.env.get("DISCORD_BOT_TOKEN") ?? "";
const GUILD = Deno.env.get("DISCORD_GUILD_ID") ?? "";
const INVITE = Deno.env.get("DISCORD_INVITE_URL") ?? "";
const ORIGINS = ["https://gowithdme.com", "https://www.gowithdme.com", "https://calvfinka.github.io"];
const DISCORD = "https://discord.com/api/v10";
const UA = "DiscordBot (https://gowithdme.com, 1.0)";

const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function reply(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}
function bot(method: string, path: string, body?: unknown) {
  return fetch(DISCORD + path, {
    method,
    headers: { Authorization: "Bot " + BOT, "Content-Type": "application/json", "User-Agent": UA },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return reply(req, { error: "method" }, 405);
  if (!BOT || !GUILD) return reply(req, { error: "belum dikonfigurasi" }, 503);

  // 1) siapa yang memanggil
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return reply(req, { error: "login dulu" }, 401);
  const { data: u, error: ue } = await db.auth.getUser(jwt);
  if (ue || !u?.user) return reply(req, { error: "sesi tidak valid" }, 401);
  const user = u.user;

  // 2) identitas Discord milik akun ini (bukan dari body, supaya tidak bisa dipalsukan)
  const ident = (user.identities ?? []).find((i) => i.provider === "discord");
  if (!ident) return reply(req, { linked: false });
  const d = (ident.identity_data ?? {}) as Record<string, unknown>;
  const discordId = String(d.provider_id ?? d.sub ?? ident.id ?? "");
  if (!/^[0-9]{5,25}$/.test(discordId)) return reply(req, { error: "id discord tidak valid" }, 422);
  const cc = (d.custom_claims ?? {}) as Record<string, unknown>;
  const username = String(cc.global_name ?? d.full_name ?? d.name ?? "").slice(0, 100) || null;

  let body: { provider_token?: string } = {};
  try { body = await req.json(); } catch { /* body kosong */ }

  // 3) peran "Member"
  const rr = await bot("GET", `/guilds/${GUILD}/roles`);
  if (!rr.ok) return reply(req, { error: "bot tidak bisa membaca server" }, 502);
  const roles = (await rr.json()) as { id: string; name: string }[];
  const member = roles.find((r) => r.name.toLowerCase() === "member");

  // 4) masukkan ke server (bila ada token sekali pakai), lalu pastikan perannya
  let inGuild = false;
  const tok = typeof body.provider_token === "string" ? body.provider_token : "";
  if (tok) {
    const j = await bot("PUT", `/guilds/${GUILD}/members/${discordId}`, {
      access_token: tok,
      ...(member ? { roles: [member.id] } : {}),
    });
    inGuild = j.status === 201 || j.status === 204;   // 201 baru masuk, 204 sudah anggota
    await j.body?.cancel();
  }
  if (member) {
    const pr = await bot("PUT", `/guilds/${GUILD}/members/${discordId}/roles/${member.id}`);
    if (pr.status === 204) inGuild = true;            // 404 = belum anggota server
    await pr.body?.cancel();
  }

  // 5) simpan sambungan (service role; tabel dilindungi RLS)
  const { error: se } = await db.from("discord_links").upsert({
    user_id: user.id, discord_id: discordId, discord_username: username,
    in_guild: inGuild, synced_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (se) {
    const dup = se.code === "23505";
    return reply(req, { error: dup ? "akun Discord ini sudah tersambung ke akun lain" : "gagal menyimpan" }, dup ? 409 : 500);
  }
  return reply(req, { linked: true, in_guild: inGuild, ...(inGuild || !INVITE ? {} : { invite: INVITE }) });
});
