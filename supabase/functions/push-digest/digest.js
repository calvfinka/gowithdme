// Teks ringkasan notifikasi (id/en). Murni, tanpa jaringan, diuji di tests/push-digest.test.mjs.
// events: [{title, title_en, slug, city, date: "YYYY-MM-DD", poster?}] urut tanggal. Hasil: {title, body, url, tag, image?}.
// image (poster besar) hanya untuk notifikasi SATU event; alamat relatif diubah jadi https memakai site.

const MON = {
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

// penanda sumber: halaman menghitung ketukan notifikasi dari sini (js/push-sync.js), lalu menghapusnya dari alamat
export const SRC = "?src=push";

const cut = (s, n) => {
  s = String(s ?? "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;
};

export function shortDate(lang, iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  if (!m) return "";
  const mon = MON[lang === "en" ? "en" : "id"][Number(m[2]) - 1];
  return mon ? `${Number(m[3])} ${mon}` : "";
}

const titleOf = (lang, e) => cut(lang === "en" ? (e.title_en || e.title) : e.title, 70);

export function posterUrl(poster, site) {
  const p = String(poster ?? "").trim();
  if (!p || p.length > 600) return undefined;
  if (/^https:\/\//i.test(p)) return p;
  if (/^[a-z][a-z0-9+.-]*:/i.test(p) || p.startsWith("//")) return undefined;   // http:, data:, dll tidak dipakai
  const base = String(site ?? "").replace(/\/+$/, "");
  return /^https:\/\//i.test(base) ? base + "/" + p.replace(/^\/+/, "") : undefined;
}

export function buildPayload({ lang, city, events, site }) {
  const l = lang === "en" ? "en" : "id";
  const list = (Array.isArray(events) ? events : []).filter((e) => e && e.title && e.slug);
  const n = list.length;
  if (!n) return null;

  if (n === 1) {
    const e = list[0];
    const meta = [e.city, shortDate(l, e.date)].filter(Boolean).join(" · ");
    const out = {
      title: titleOf(l, e),
      body: meta,
      url: `/${l}/e/${encodeURIComponent(e.slug)}${SRC}`,
      tag: "gwm-digest",
    };
    const image = posterUrl(e.poster, site);
    if (image) out.image = image;
    return out;
  }

  const inCity = list.every((e) => String(e.city || "").toLowerCase() === String(city || "").toLowerCase());
  const where = inCity ? city : l === "en" ? `${city} and nearby` : `${city} dan sekitarnya`;
  const title = l === "en" ? `${n} new events in ${where}` : `${n} event baru di ${where}`;
  const shown = list.slice(0, 3).map((e) => titleOf(l, e));
  const more = n - shown.length;
  const body = shown.join(" · ") + (more > 0 ? (l === "en" ? ` +${more} more` : ` +${more} lainnya`) : "");
  return { title: cut(title, 90), body: cut(body, 230), url: `/${l}/event${SRC}`, tag: "gwm-digest" };
}
