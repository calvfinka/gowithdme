# Footer untuk halaman SEO statis (tools/jelajah.py: /jelajah, /kota/*, /bulan/*; tools/build.py: /e/*).
# Prinsip: footer RINGKAS dan RELEVAN dengan halamannya (bukan semua tautan situs ditumpuk).
#   - satu grup kontekstual (tautan yang nyambung dengan halaman itu),
#   - grup tetap: Bantuan/FAQ + Kontak, Privasi + Syarat + Hak Cipta,
#   - baris bawah: logo, hak cipta, Instagram (+ Discord di EN).
# Halaman pesan/chat dan halaman aplikasi lain TIDAK memakai berkas ini.
import html as _h, datetime as _dt

_G = {
 "id": {"help": "Bantuan", "faq": "Bantuan & FAQ", "contact": "Kontak", "legal": "Legal", "privacy": "Privasi",
        "terms": "Syarat & Ketentuan", "copy": "Hak Cipta GoWithDME", "poster": "Poster dan hak cipta milik penyelenggara.",
        "ctx": "Jelajah terkait", "rel": "Event terkait", "ig": "Instagram GoWithDME", "dc": "Discord GoWithDME", "nav": "Footer"},
 "en": {"help": "Help", "faq": "Help & FAQ", "contact": "Contact", "legal": "Legal", "privacy": "Privacy Policy",
        "terms": "Terms & Conditions", "copy": "GoWithDME Copyright", "poster": "Posters and copyright belong to the organizers.",
        "ctx": "Related browsing", "rel": "Related events", "ig": "GoWithDME on Instagram", "dc": "GoWithDME on Discord", "nav": "Footer"},
}
G = _G

CSS = (
 "html{min-height:100%}body{display:flex;flex-direction:column;min-height:100vh;min-height:100dvh}"
 "main{flex:1 0 auto;width:100%;max-width:752px;box-sizing:border-box}"
 ".sf{flex:none;background:#fff;border-top:1px solid rgba(20,32,27,.1);color:#5b6a63;font-size:13px;line-height:1.5}"
 ".sf-in{max-width:752px;margin:0 auto;padding:24px 16px calc(22px + env(safe-area-inset-bottom,0px));box-sizing:border-box}"
 ".sf-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:18px 24px}"
 ".sf-h{margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#14201b}"
 ".sf ul{list-style:none;margin:0;padding:0}.sf li{margin:0 0 5px}"
 ".sf a{color:#0E5A46;text-decoration:none}.sf a:hover,.sf a:focus-visible{text-decoration:underline}"
 ".sf-b{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;margin-top:20px;padding-top:16px;border-top:1px solid rgba(20,32,27,.1);font-size:12px}"
 ".sf-b .sf-logo{display:inline-flex;align-items:center;gap:7px;color:#14201b;font-weight:700}.sf-b .sf-logo b{color:#0E5A46;font-weight:inherit}"
 ".sf-b img{width:22px;height:22px;border-radius:0;display:block}.sf-soc{display:flex;gap:14px}"
)


def _a(label, href, ext=False):
    r = ' target="_blank" rel="noopener"' if ext else ""
    return f'<li><a href="{_h.escape(href, quote=True)}"{r}>{_h.escape(label)}</a></li>'


def _grp(title, items):
    return f'<div><p class="sf-h">{_h.escape(title)}</p><ul>' + "".join(items) + "</ul></div>" if items else ""


def render(l, pre, up, ctx=None, ctx_title=None, extra=None):
    """Footer HTML. l: bahasa. pre: awalan ke folder bahasa ('' dari /id/x, '../' dari /id/e/x). up: awalan ke akar situs ('../' atau '../../').
    ctx: daftar (label, href) tautan kontekstual halaman ini (href sudah relatif dari halaman itu). ctx_title: judul grup. extra: grup tambahan [(judul, daftar)]."""
    g = _G[l]
    ctx_html = _grp(ctx_title or g["ctx"], [_a(x, h) for x, h in (ctx or [])])
    ctx_html += "".join(_grp(tt, [_a(x, h) for x, h in it]) for tt, it in (extra or []))  # grup kontekstual tambahan: [(judul, [(label, href)])]
    help_html = _grp(g["help"], [_a(g["faq"], pre + "bantuan"), _a(g["contact"], pre + "bantuan#kontak")])
    legal_html = _grp(g["legal"], [_a(g["privacy"], pre + "privacy"), _a(g["terms"], pre + "terms"),
                                   _a(g["copy"], "https://docs.gowithdme.com/hak-cipta/kepemilikan/", True)])
    soc = f'<a href="https://www.instagram.com/gowithdme" target="_blank" rel="noopener">Instagram</a>'
    if l == "en":
        soc += '<a href="https://discord.gg/jRhvn7bV" target="_blank" rel="noopener">Discord</a>'
    year = _dt.date.today().year
    return (f'<footer class="sf" role="contentinfo" aria-label="{g["nav"]}"><div class="sf-in"><div class="sf-g">{ctx_html}{help_html}{legal_html}</div>'
            f'<div class="sf-b"><a class="sf-logo" href="{pre or "./"}" aria-label="GoWithDME"><img src="{up}assets/logo.svg" alt="" width="22" height="22"><span>GoWith<b>DME</b></span></a>'
            f'<span>© {year} GoWithDME. {g["poster"]}</span><span class="sf-soc">{soc}</span></div></div></footer>\n')
