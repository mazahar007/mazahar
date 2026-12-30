/* One renderer for the whole site: content in, HTML out.
   build.mjs uses it to write index.html, the live page uses it when newer content is published,
   and the admin preview uses it too. No DOM in here. */
const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => map[c]);
const rich = v => esc(v).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
const paras = v => String(v ?? '').split(/\n\s*\n/).filter(x => x.trim()).map(x => `<p>${rich(x.trim())}</p>`).join('');
const list = v => (Array.isArray(v) ? v : []).filter(x => x && !x.hidden);
const words = v => (Array.isArray(v) ? v : []).map(x => String(x ?? '').trim()).filter(Boolean);
/* only addresses a page may use: this keeps javascript: and the like out */
export const href = v => { v = String(v ?? '').trim(); return /^(https?:\/\/|mailto:|tel:|#)/i.test(v) ? v : /^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(v) ? 'https://' + v : ''; };
export const media = v => { v = String((v && v.src) ?? v ?? '').trim(); return /^(https:\/\/|blob:|\/?assets\/|\/[\w-]+\.|data:(image|video|audio)\/[\w.+-]+;base64,)/i.test(v) ? v : ''; };
export const youtubeId = v => (/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})(?![\w-])/.exec(String(v ?? '')) || /^([\w-]{11})$/.exec(String(v ?? '').trim()) || [])[1] || '';
const color = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '#ffb52e';
const secs = v => String(v || '').split(':').reduce((a, n) => a * 60 + (+n || 0), 0);
const img = (i, extra = '', alt) => { const s = media(i); return s ? `<img src="${esc(s)}"${i.w ? ` width="${+i.w}" height="${+i.h}"` : ''}${extra} alt="${esc(alt ?? i.alt)}">` : ''; };
const out = (u, cls, label) => href(u) && label ? `<a class="${cls}" href="${esc(href(u))}"${/^http/i.test(href(u)) ? ' target="_blank" rel="noopener"' : ''}>${esc(label)}</a>` : '';
const slot = (v, n) => Math.min(n, Math.max(1, Math.round(+v) || 1));

const SECTIONS = ['showreel', 'services', 'work', 'channels', 'story', 'formats', 'process', 'about', 'packages', 'brief', 'faq'];
/* the stage "process" has four layers in the 3D scene */
export const MAX_STEPS = 4;

function video(v, short) {
  const id = youtubeId(v.url), pic = media(v.image) || (id ? `https://i.ytimg.com/vi/${id}/hq720.jpg` : '');
  if (!id) return '';
  const link = short ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`;
  return `<article class="vid${short ? ' short' : ''}"><a class="shot" href="${link}" target="_blank" rel="noopener" data-yt="${id}" aria-label="Play: ${esc(v.title)}">${pic ? `<img src="${esc(pic)}" width="${short ? 560 : 1200}" height="${short ? 840 : 675}" loading="lazy" alt="${esc(v.image?.alt || '')}">` : ''}<i class="go" aria-hidden="true"></i>${v.length ? `<span class="len">${esc(v.length)}</span>` : ''}</a><h3>${esc(v.title)}</h3><p>${esc(v.channel)}</p></article>`;
}

const S = {
  hero: c => { const h = c.hero || {}; return `
<section class="stage hero" id="hero" data-stage="hero">
  <div class="pin">
    <div class="flat-word" aria-hidden="true">${esc(c.brand?.name)}</div>
    ${img(h.photo || {}, ' class="flat-me"', c.brand?.name)}
    <img class="still flat-cam" src="assets/still-camera.webp" width="640" height="560" alt="">
    <div class="hero-a"><h1>${rich(h.title)}</h1></div>
    <div class="hero-b">
      <p>${rich(h.subtitle)}</p>
      <div class="row"><a class="btn" href="#brief">${esc(h.button)}</a><button class="btn line" id="voice" type="button" aria-pressed="false" data-label="${esc(h.audioButton)}"${media(h.audio) ? '' : ' hidden'}>${esc(h.audioButton)}</button></div>
      <audio id="voiceAudio" src="${esc(media(h.audio))}" preload="none"></audio>
    </div>
  </div>
</section>`; },

  showreel: (c, s) => `
<section class="solid reel" id="showreel">
  <div class="head"><h2>${rich(s.title)}</h2><p>${rich(s.text)}</p></div>
  <div class="player" id="player">
    <video id="reel" src="${esc(media(s.video))}" poster="${esc(media(s.poster))}" width="1280" height="720" muted loop playsinline preload="auto" aria-label="${esc(c.brand?.name)} showreel"></video>
    <div class="deck">
      <button type="button" class="btn small" id="play">Play</button>
      <input type="range" id="seek" min="0" max="26" step="0.05" value="0" aria-label="Showreel position">
      <span class="clock" id="clock">0:00 / 0:26</span>
      <button type="button" class="btn small line" id="sound" aria-pressed="false">Turn sound on</button>
      <button type="button" class="btn small line" id="full">Full screen</button>
    </div>
  </div>
</section>`,

  services: (c, s) => { const it = list(s.items); return it.length ? `
<section class="stage services" id="services" data-stage="services" style="--n:${it.length}">
  <div class="pin">
    <h2>${rich(s.title)}</h2>
    <div class="cards">${it.map(a => `
      <article data-word="${esc(a.word || a.title)}" data-bg="${color(a.color)}" data-model="${slot(a.model, 6)}">
        <img class="still" src="assets/still-${slot(a.model, 6)}.webp" width="640" height="560" loading="lazy" alt="">
        <h3>${esc(a.title)}</h3><p>${rich(a.text)}</p>
        <ul>${words(a.points).map(p => `<li>${rich(p)}</li>`).join('')}</ul>
      </article>`).join('')}
    </div>
    <div class="picks" id="picks" aria-label="Services">${it.map(a => `<button type="button">${esc(a.title)}</button>`).join('')}</div>
  </div>
</section>` : ''; },

  work: (c, s) => { const it = list(s.items), long = it.filter(v => v.kind !== 'short'), short = it.filter(v => v.kind === 'short'); return `
<section class="solid videos" id="work">
  <div class="head"><h2>${rich(s.title)}</h2><p>${rich(s.text)}</p></div>
  ${long.length ? `<div class="longs n${Math.min(long.length, 3)}">${long.slice(0, 3).map(v => video(v)).join('')}</div>` : ''}
  ${long.length > 3 ? `<div class="longs more">${long.slice(3).map(v => video(v)).join('')}</div>` : ''}
  ${short.length ? `<div class="shorts"><div class="lead"><h3>${rich(s.shortsTitle)}</h3><p>${rich(s.shortsText)}</p></div><div class="rail">${short.map(v => video(v, true)).join('')}</div></div>` : ''}
  <p class="vid-note" id="vidNote" role="status"></p>
</section>`; },

  channels: (c, s) => `
<section class="solid channels" id="channels">
  <div class="head"><h2>${rich(s.title)}</h2><p>${rich(s.text)}</p></div>
  <div class="plates">${list(s.items).map(a => `
    <article>${img(a.image || {}, ' loading="lazy"')}<div><h3>${esc(a.name)}</h3><p class="at">${esc(a.handle)}</p><p>${rich(a.text)}</p>${out(a.url, 'btn small', a.button)}</div></article>`).join('')}
  </div>
</section>`,

  story: (c, s) => { const ch = list(s.chapters), end = secs(s.length), id = youtubeId(s.url); return `
<section class="solid story" id="story">
  <div class="head"><h2>${rich(s.title)}</h2><p>${rich(s.text)}</p></div>
  <ol class="beats">${list(s.items).map(b => `
    <li><p class="beat">${esc(b.label)}</p><div><h3>${rich(b.title)}</h3><p>${rich(b.text)}</p>${b.quote ? `<blockquote>${rich(b.quote)}</blockquote>` : ''}</div></li>`).join('')}
  </ol>
  ${ch.length ? `<div class="cut"><h3>${rich(s.chaptersTitle)}</h3><ol>${ch.map((x, i) => { const a = secs(x.at), z = i + 1 < ch.length ? secs(ch[i + 1].at) : Math.max(end, a + 30); return `<li style="--s:${Math.max(20, z - a)}"><a${id ? ` href="https://www.youtube.com/watch?v=${id}&amp;t=${a}s" target="_blank" rel="noopener"` : ''}><b>${esc(x.at)}</b><span>${esc(x.title)}</span></a></li>`; }).join('')}</ol>
    <div class="row">${out(s.url, 'btn', s.button)}</div></div>` : ''}
</section>`; },

  formats: (c, s) => { const it = list(s.items); return it.length ? `
<section class="solid work" id="formats">
  <div class="head"><h2>${rich(s.title)}</h2><p>${rich(s.text)}</p></div>
  <div class="film" id="film" tabindex="0" role="group" aria-label="Project types, scroll sideways">${it.map(a => `
    <article>
      <div class="txt"><p class="tag">${esc(a.tag)}</p><h3>${esc(a.title)}</h3><p>${rich(a.text)}</p>${a.includes ? `<p><b>Includes</b> ${rich(a.includes)}</p>` : ''}
        <a class="btn small" href="#brief" data-platform="${esc(a.platform)}" data-service="${esc(a.service)}">${esc(a.button)}</a></div>
      ${img(a.image || {}, ' loading="lazy"')}
    </article>`).join('')}
  </div>
  <div class="film-ctl"><button type="button" class="btn small line" id="prev">Previous</button><button type="button" class="btn small line" id="next">Next</button></div>
</section>` : ''; },

  process: (c, s) => { const it = list(s.items).slice(0, MAX_STEPS); return it.length ? `
<section class="stage process" id="process" data-stage="process">
  <div class="pin"><div class="copy">
    <h2>${rich(s.title)}</h2><p class="sub">${rich(s.text)}</p>
    <ol id="steps">${it.map(a => `
      <li data-word="${esc(a.word || a.title)}"><h3>${esc(a.title)}</h3>${img(a.image || {}, ' class="still" loading="lazy"')}<p>${rich(a.text)}</p></li>`).join('')}
    </ol>
  </div></div>
</section>` : ''; },

  about: (c, s) => `
<section class="solid about" id="about">
  <div class="frame" id="frame">${img(s.image || {}, ' loading="lazy"')}</div>
  <div>
    <h2>${rich(s.title)}</h2>
    ${paras(s.text)}
    <ul class="skills">${words(s.skills).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <div class="row">${out(c.contact?.facebook, 'btn', s.facebookButton)}${c.contact?.email ? out('mailto:' + c.contact.email, 'btn line', s.emailButton) : ''}</div>
  </div>
</section>`,

  packages: (c, s) => { const it = list(s.items), on = Math.max(0, it.findIndex(a => a.badge)); return it.length ? `
<section class="stage packages" id="packages" data-stage="pile" data-on="${on}">
  <div class="pin"><div class="copy">
    <h2>${rich(s.title)}</h2>
    <div class="tabs" id="tabs" role="tablist" aria-label="Packages">${it.map((a, i) => `<button type="button" role="tab" id="t${i}" aria-controls="p${i}" aria-selected="${i === on}">${esc(a.tab || a.title)}</button>`).join('')}</div>${it.map((a, i) => `
    <article role="tabpanel" id="p${i}" aria-labelledby="t${i}" data-word="${esc(a.word || a.title)}" data-pile="${slot(a.pile, 3)}">
      <img class="still" src="assets/still-pack-${slot(a.pile, 3)}.webp" width="640" height="560" loading="lazy" alt="">
      <h3>${esc(a.title)}${a.badge ? ` <small>${esc(a.badge)}</small>` : ''}</h3><p>${rich(a.text)}</p>
      <ul>${words(a.points).map(p => `<li>${rich(p)}</li>`).join('')}</ul>
      <a class="btn" href="#brief" data-package="${esc(a.title)}" data-vol="${esc(a.volume)}">${esc(a.button)}</a>
    </article>`).join('')}
  </div></div>
</section>` : ''; },

  brief: (c, s) => { const packs = c.packages?.hidden ? [] : list(c.packages?.items), on = Math.max(0, packs.findIndex(a => a.badge)); const names = [...packs.map(a => a.title), ...words(s.extraPackages)], vols = words(s.volumes); const vol = packs[on]?.volume; return `
<section class="solid brief" id="brief">
  <div class="head"><h2>${rich(s.title)}</h2><p>${rich(s.text)}</p></div>
  <div class="brief-grid">
    <form id="form" novalidate>
      <label for="fName">Your name or brand</label>
      <input id="fName" type="text" autocomplete="name" placeholder="Alex, fitness coach">
      <div class="two">
        <div><label for="fPlatform">Main platform</label><select id="fPlatform">${words(s.platforms).map(x => `<option>${esc(x)}</option>`).join('')}</select></div>
        <div><label for="fPackage">Package</label><select id="fPackage">${names.map((x, i) => `<option${i === on ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      </div>
      <fieldset id="fServices"><legend>Services you need (select all that apply)</legend>${words(s.services).map((x, i) => `<label><input type="checkbox" id="s${i + 1}" value="${esc(x)}"${x === 'Video Editing' ? ' checked' : ''}><span>${esc(x)}</span></label>`).join('')}</fieldset>
      <fieldset id="fVolume"><legend>Videos per month</legend>${vols.map((x, i) => `<label><input type="radio" name="vol" id="v${i + 1}" value="${esc(x)}"${x === vol ? ' checked' : ''}><span>${esc(x)}</span></label>`).join('')}</fieldset>
      <label for="fGoal">Your goal in one line</label>
      <textarea id="fGoal" rows="3" placeholder="Grow my YouTube channel to 10k subs with US viewers and get monetized in 90 days"></textarea>
    </form>
    <div class="ticket" id="ticket" data-email="${esc(c.contact?.email)}" data-name="${esc(c.brand?.name)}">
      <h3>Your project brief</h3>
      <pre id="out"></pre>
      <div class="row">
        <button class="btn small" type="button" id="copy">Copy brief</button>
        <a class="btn small line" id="fb" href="${esc(href(c.contact?.facebook) || '#contact')}" target="_blank" rel="noopener"${href(c.contact?.facebook) ? '' : ' hidden'}>Send on Facebook</a>
        <a class="btn small line" id="mail" href="mailto:${esc(c.contact?.email)}"${c.contact?.email ? '' : ' hidden'}>Send by email</a>
      </div>
      <p class="status" id="status" role="status"></p>
      <h3>${esc(s.nextTitle)}</h3>
      <ol>${words(s.next).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    </div>
  </div>
</section>`; },

  faq: (c, s) => `
<section class="solid faq" id="faq">
  <h2>${rich(s.title)}</h2>
  <div>${list(s.items).map((x, i) => `
    <details${i ? '' : ' open'}><summary>${esc(x.q)}</summary>${paras(x.a)}</details>`).join('')}
  </div>
</section>`
};

/* everything a page shows, inside <div id="app"> */
export function renderBody(c) {
  /* the quote form is where every button leads, so it is always there */
  const shown = SECTIONS.map(k => [k, c[k] || {}]).filter(([k, s]) => k === 'brief' || !s.hidden).map(([k, s]) => [k, s, S[k](c, s)]).filter(x => x[2]);
  const f = c.footer || {}, t = c.contact || {}, name = esc(c.brand?.name);
  return `<a class="skip" href="#main">Skip to content</a>
<div class="stage-bg" id="bgA" aria-hidden="true"></div><div class="stage-bg" id="bgB" aria-hidden="true"></div>
<div class="word" id="word" aria-hidden="true"></div>
${img(c.hero?.photo || {}, ' class="me" id="me" aria-hidden="true"', '') || '<img class="me" id="me" alt="" aria-hidden="true">'}
<canvas id="gl" aria-hidden="true"></canvas>
<header class="top" id="top">
  <a class="logo" href="#top">${name}</a>
  <nav id="menu" aria-label="Main">${shown.filter(x => x[1].nav).map(([k, s]) => `<a href="#${k}">${esc(s.nav)}</a>`).join('')}</nav>
  <a class="btn small" href="#brief">${esc(c.hero?.button)}</a>
  <button class="burger" id="burger" type="button" aria-expanded="false" aria-controls="menu" aria-label="Open menu"><i></i><i></i></button>
</header>
<main id="main">${S.hero(c)}${shown.map(x => x[2]).join('')}
</main>
<footer class="solid" id="contact">
  <div class="foot">
    <div><h2>${rich(f.title)}</h2><p>${rich(f.text)}</p>
      <div class="row"><a class="btn hot" href="#brief">${esc(f.button)}</a>${out(t.facebook, 'btn ghost', f.facebookButton)}</div></div>
    <address>${t.email ? `<a href="mailto:${esc(t.email)}">${esc(t.email)}</a>` : ''}${out(t.facebook, '', t.facebookLabel)}${list(t.links).map(l => out(l.url, '', l.label)).join('')}<a href="#top">Back to top</a></address>
  </div>
  <div class="foot-word" aria-hidden="true">${name}</div>
  <p class="copyr">© <span id="year">2026</span> ${esc(f.copyright)}</p>
</footer>`;
}

const absolute = (c, i) => { const m = media(i); return /^https:/.test(m) ? m : m && c.seo?.url && !/^(data|blob):/.test(m) ? String(c.seo?.url || '').replace(/\/$/, '') + '/' + m.replace(/^\//, '') : ''; };
/* title, description and share card */
export function renderHead(c) {
  const s = c.seo || {}, share = esc(absolute(c, s.shareImage)), u = esc(href(s.url));
  const ld = { '@context': 'https://schema.org', '@type': 'ProfessionalService', name: s.title, url: href(s.url) || undefined, image: absolute(c, s.shareImage) || undefined, email: c.contact?.email, sameAs: [c.contact?.facebook, ...list(c.channels?.items).map(x => x.url), ...list(c.contact?.links).map(x => x.url)].map(href).filter(Boolean), description: s.description, areaServed: 'Worldwide', serviceType: list(c.services?.items).map(x => x.title) };
  return `<title>${esc(s.title)}</title>
<meta name="description" content="${esc(s.description)}">
${u ? `<link rel="canonical" href="${u}">
<meta property="og:url" content="${u}">
` : ''}<meta property="og:title" content="${esc(s.title)}">
<meta property="og:description" content="${esc(s.shareText || s.description)}">
${share ? `<meta property="og:image" content="${share}">
<meta name="twitter:image" content="${share}">
` : ''}<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(s.title)}">
<meta name="twitter:description" content="${esc(s.shareText || s.description)}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
}

/* fill gaps from the shipped content, so an old or half-saved version can never break the page */
export function complete(c, base) {
  if (base === undefined || base === null) return c;
  if (Array.isArray(base)) return Array.isArray(c) ? c : base;
  if (typeof base === 'object') { if (!c || typeof c !== 'object' || Array.isArray(c)) return base; const o = { ...c }; for (const k in base) if (!(k in o) && k !== 'hidden') o[k] = base[k]; else if (k in o && k !== 'image' && k !== 'photo') o[k] = complete(o[k], base[k]); return o; }
  return c === undefined || c === null || typeof c === 'object' ? base : c;
}
