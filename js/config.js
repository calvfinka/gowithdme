// Isi setelah proyek Supabase dibuat (Project Settings > API). Kosong = pakai data contoh.
window.IB_CONFIG = {
  SUPABASE_URL: "https://jhqkylnqvhrljpaknjcg.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_WEpourxfk4IKga2XyxKucQ_hkmxuJnY",
  TURNSTILE_SITE_KEY: "0x4AAAAAAGsBhUlp68W44bhN",   // Cloudflare Turnstile "Site Key" (publik). Secret Key hanya di Supabase. Kosong = widget mati
  EVENTS_SOURCE: "static",
  DEFAULT_CITY: "Bandung",
  VAPID_PUBLIC_KEY: "BK1qjnpi9oj0cjeRgS1uBCduniyd_sHQVzzOHrCs4eg0OsfV6xg7LDmL5YDUN4qAl5KAsou19kYZzxjJXJEqzB8",                         // kunci publik Web Push (lihat supabase/PUSH.md). Kosong = kartu "Notifikasi konser" di Profil disembunyikan
  CONTACT_EMAIL: "halo@gowithdme.com",          // umum: bantuan, tentang, order promosi, syarat
  CONTACT_EMAIL_ADMIN: "admin@gowithdme.com",   // administrasi: hak cipta / DMCA
  CONTACT_EMAIL_PERSONAL: "personal@gowithdme.com", // data pribadi: permintaan hak subjek data (privasi)
  CONTACT_WA: "6282243562960",
  OWNER_NAME: "Kalfin Agus Setiawan",
  OWNER_LEGAL: "Kalfin Agus Setiawan",
  COPYRIGHT_YEAR: "2026",
  SITE_NAME: "GoWithDME",
  FEATURED_ENABLED: true,
  FEATURED_LABEL_ID: "Disorot",
  FEATURED_LABEL_EN: "Featured",
  SPONSOR_LEADS_ENABLED: true,
  MIDTRANS_ENABLED: true,
  MIDTRANS_ENV: "sandbox",
  MIDTRANS_CLIENT_KEY: "Mid-client-04HxHft0tF_AAH8X",
  ADS_ENABLED: true,                            // lencana iklan dari admin > Iklan & Lencana (false = matikan semua)
  AFFILIATE_TICKET_BASE: "",
  AD_SLOT_HOME: "",
  AD_SLOT_SIDE: ""
};
/* tombol WhatsApp tanpa nomor di HTML */
/* Pakai: <a href="bantuan#kontak" data-wa data-wa-text="pesan awal (opsional)">Hubungi kami</a>
   Nomor tidak ada di HTML/tampilan; baru dipakai saat tombol ditekan. Tanpa JS, tautan jatuh ke halaman Bantuan. */
(function () {
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-wa]");
    if (!a) return;
    var n = String((window.IB_CONFIG && window.IB_CONFIG.CONTACT_WA) || "").replace(/\D/g, "");
    if (!n) return;
    e.preventDefault();
    var t = a.getAttribute("data-wa-text");
    window.open("https://wa.me/" + n + (t ? "?text=" + encodeURIComponent(t) : ""), "_blank", "noopener,noreferrer");
  });
})();
