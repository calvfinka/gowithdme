// Teks ringkasan notifikasi (id/en). Murni, tanpa jaringan, diuji di tests/push-digest.test.mjs.
// events: [{title, title_en, slug, city, date: "YYYY-MM-DD", poster?}] urut tanggal. Hasil: {title, body, url, tag, image?}.
// Ringkasan beberapa event membuka kartu "Yang Baru Di Daerah Kamu" di beranda (?terbaru=1); satu event langsung ke halamannya.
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
  return { title: cut(title, 90), body: cut(body, 230), url: `/${l}/?terbaru=1${SRC.replace("?", "&")}`, tag: "gwm-digest" };
}

// ---------- Notifikasi lanjutan (antrean): status pengajuan + pengingat event tersimpan ----------
// items: [{kind: "status_ok"|"status_no"|"saved_start"|"saved_end", title, title_en, slug, city, date, end?, note?}]
// today: "YYYY-MM-DD" (WIB) untuk kata "hari ini / besok". Hasil: {title, body, url, tag} atau null. Tidak ada poster (hanya digest yang memakainya).
const dayNum = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) : NaN;
};
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function whenWord(lang, iso, today) {
  const d = dayNum(iso) - dayNum(today);
  const en = lang === "en";
  if (d === 0) return en ? "today" : "hari ini";
  if (d === 1) return en ? "tomorrow" : "besok";
  return shortDate(lang, iso);
}

export function buildQueuePayload({ lang, items, today }) {
  const l = lang === "en" ? "en" : "id";
  const list = (Array.isArray(items) ? items : []).filter((e) => e && e.title && e.slug && e.kind);
  if (!list.length) return null;
  const e = list[0];

  if (e.kind === "status_ok" || e.kind === "status_no") {
    const t = titleOf(l, e);
    if (e.kind === "status_ok") {
      return {
        title: l === "en" ? "Your event is now live" : "Eventmu sudah terbit",
        body: cut(t, 120),
        url: `/${l}/e/${encodeURIComponent(e.slug)}${SRC}`,
        tag: "gwm-status",
      };
    }
    const note = cut(e.note, 120);
    return {
      title: l === "en" ? "Your event wasn't approved" : "Pengajuan eventmu belum bisa terbit",
      body: cut(note ? `${t} · ${note}` : t, 200),
      url: `/${l}/ajukan${SRC}`,
      tag: "gwm-status",
    };
  }

  const saved = list.filter((x) => x.kind === "saved_start" || x.kind === "saved_end");
  if (!saved.length) return null;
  const one = (x) => {
    const w = x.kind === "saved_end" ? whenWord(l, x.end || x.date, today) : whenWord(l, x.date, today);
    const head = x.kind === "saved_end" ? (l === "en" ? `Ends ${w}` : `Berakhir ${w}`) : cap(w);
    return `${head}: ${titleOf(l, x)}`;
  };
  if (saved.length === 1) {
    const x = saved[0];
    return {
      title: cut(one(x), 90),
      body: [x.city, shortDate(l, x.date)].filter(Boolean).join(" · "),
      url: `/${l}/e/${encodeURIComponent(x.slug)}${SRC}`,
      tag: "gwm-saved",
    };
  }
  const shown = saved.slice(0, 3).map((x) => titleOf(l, x));
  const more = saved.length - shown.length;
  const body = shown.join(" · ") + (more > 0 ? (l === "en" ? ` +${more} more` : ` +${more} lainnya`) : "");
  return {
    title: l === "en" ? `${saved.length} saved events coming up` : `${saved.length} event tersimpanmu segera tiba`,
    body: cut(body, 230),
    url: `/${l}/event?kat=tersimpan${SRC.replace("?", "&")}`,
    tag: "gwm-saved",
  };
}
