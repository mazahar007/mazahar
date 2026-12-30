import { ready, canEmbed } from './live.js';
await ready; // newer published content, if there is any, is on the page now

const $ = id => document.getElementById(id);
const all = (sel, root = document) => [...root.querySelectorAll(sel)];
const root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
$('year').textContent = new Date().getFullYear();

/* ---------- menu ---------- */
const menu = $('menu'), burger = $('burger');
const setMenu = open => { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); } });
const links = all('a', menu), targets = links.map(a => $(a.hash.slice(1)));

/* ---------- headline audio and showreel ---------- */
const spare = (tag, id) => $(id) || Object.assign(document.createElement(tag), { id });
const reel = spare('video', 'reel'), voice = $('voice'), track = $('voiceAudio'), seek = spare('input', 'seek'), playB = spare('button', 'play'), soundB = spare('button', 'sound'), clock = spare('span', 'clock'), hasReel = !!$('reel');
/* Safari refuses a film from a host that can't send it in parts, so on an error the whole file is fetched once and played from memory */
for (const m of [reel, track]) m.addEventListener('error', async () => { const src = m.getAttribute('src'); if (!src || src.startsWith('blob:') || m.dataset.whole) return; m.dataset.whole = 1; try { const r = await fetch(src); if (!r.ok) return; const go = m === track || !m.paused || m.autoplay; m.src = URL.createObjectURL(await r.blob()); if (go) m.play().catch(() => {}); } catch { /* the poster stays */ } });
let stopped = !root.classList.contains('gl'), reelSeen = false, lensOpen = false, whole;
const mmss = s => '0:' + String(Math.floor(s)).padStart(2, '0');
const showReel = () => { playB.textContent = reel.paused ? 'Play' : 'Pause'; soundB.textContent = reel.muted ? 'Turn sound on' : 'Turn sound off'; soundB.setAttribute('aria-pressed', !reel.muted); };
const tick = () => { const len = reel.duration || 26; seek.max = len; if (document.activeElement !== seek || !reel.paused) seek.value = reel.currentTime; clock.textContent = mmss(reel.currentTime) + ' / ' + mmss(len); if (!reel.paused) requestAnimationFrame(tick); };
const run = () => hasReel && reel.play().catch(() => {});
const auto = () => { if ((reelSeen || lensOpen) && !stopped) { if (reel.paused) run(); } else if (!reel.paused) reel.pause(); };
const jump = async t => { // some hosts do not serve byte ranges; then load the file whole
  const s = reel.seekable;
  if (!(s.length && s.end(s.length - 1) >= t) && reel.readyState > 0 && !reel.src.startsWith('blob:')) {
    whole ||= fetch(reel.src).then(r => r.blob()).then(b => new Promise(ok => { reel.addEventListener('loadedmetadata', ok, { once: true }); reel.src = URL.createObjectURL(b); }));
    try { await whole; } catch { whole = null; }
  }
  reel.currentTime = t; tick();
};
['play', 'pause', 'volumechange'].forEach(n => reel.addEventListener(n, () => { showReel(); tick(); }));
playB.addEventListener('click', () => { stopped = !reel.paused; stopped ? reel.pause() : run(); });
reel.addEventListener('click', () => playB.click());
seek.addEventListener('input', () => jump(+seek.value));
soundB.addEventListener('click', () => { reel.muted = !reel.muted; if (!reel.muted) { track.pause(); stopped = false; run(); } showReel(); });
$('full')?.addEventListener('click', () => { const p = $('player'); if (document.fullscreenElement) document.exitFullscreen(); else if (p.requestFullscreen) p.requestFullscreen().catch(() => {}); else reel.webkitEnterFullscreen?.(); });
new IntersectionObserver(es => es.forEach(e => { reelSeen = e.isIntersecting; if (!reelSeen && !reel.muted) reel.muted = true; auto(); }), { threshold: .3 }).observe(reel);
const showVoice = () => { const on = !track.paused && !track.ended; voice.setAttribute('aria-pressed', on); voice.textContent = on ? 'Stop' : voice.dataset.label; };
voice.addEventListener('click', () => { if (track.paused) { reel.muted = true; track.play().catch(() => { voice.textContent = 'Audio could not play'; }); } else { track.pause(); track.currentTime = 0; } });
['play', 'pause', 'ended'].forEach(n => track.addEventListener(n, showVoice));
showReel(); tick();

/* ---------- real videos: the YouTube player loads only when someone presses play ---------- */
const playing = a => {
  const box = document.createElement('div'); box.className = 'shot on';
  const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${a.dataset.yt}?autoplay=1&playsinline=1&rel=0`;
  f.title = a.getAttribute('aria-label').replace(/^Play: /, ''); f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
  box.append(f); a.replaceWith(box); f.focus(); return box;
};
let now = null; // [player, the link it replaced]
const stopVideo = () => { if (now) { now[0].replaceWith(now[1]); now = null; } };
all('.vid a.shot').forEach(a => {
  a.addEventListener('click', e => { if (!canEmbed || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); stopVideo(); if (hasReel) { stopped = true; reel.pause(); } track.pause(); now = [playing(a), a]; });
  const pic = a.querySelector('img'), small = () => { if (pic.naturalWidth && pic.naturalWidth <= 120 && !pic.src.includes('hqdefault')) pic.src = `https://i.ytimg.com/vi/${a.dataset.yt}/hqdefault.jpg`; };
  if (pic && pic.src.includes('i.ytimg.com')) { pic.addEventListener('load', small); if (pic.complete) small(); }
});
if (!canEmbed && $('vidNote')) $('vidNote').textContent = 'In this preview the videos open on YouTube. On the live site they play right here.';
document.addEventListener('securitypolicyviolation', e => { if (/frame|child/.test(e.effectiveDirective) && now) { const u = now[1].href; stopVideo(); $('vidNote').textContent = 'This browser blocked the player here. Open the video on YouTube: ' + u; } });

/* ---------- film strip of project types ---------- */
const film = spare('div', 'film'), frames = all('article', film);
const bend = () => { if (!root.classList.contains('gl')) return; const mid = film.clientWidth / 2; frames.forEach(a => { const d = clamp((a.offsetLeft - film.scrollLeft + a.offsetWidth / 2 - mid) / mid, -1.4, 1.4); a.style.setProperty('--ry', (-d * 20).toFixed(2) + 'deg'); a.style.setProperty('--sc', (1 - Math.abs(d) * .07).toFixed(3)); }); };
let bending = false; film.addEventListener('scroll', () => { if (!bending) { bending = true; requestAnimationFrame(() => { bending = false; bend(); }); } }, { passive: true });
const step = n => frames[1] && film.scrollBy({ left: n * (frames[1].offsetLeft - frames[0].offsetLeft), behavior: root.classList.contains('gl') ? 'smooth' : 'auto' });
$('prev')?.addEventListener('click', () => step(-1)); $('next')?.addEventListener('click', () => step(1));
film.addEventListener('keydown', e => { if (e.target === film && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
bend();

/* ---------- packages ---------- */
const tabs = all('#tabs button'), panels = all('#packages article');
let pack = +($('packages')?.dataset.on || 0), packAt = -1;
const showPack = (i, focus) => { pack = i; packAt = -1; tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; }); panels.forEach((p, k) => p.classList.toggle('on', k === i)); if (focus) tabs[i].focus(); };
tabs.forEach((t, i) => { t.addEventListener('click', () => showPack(i)); t.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); showPack((i + d + tabs.length) % tabs.length, true); } }); });
if (tabs.length) showPack(pack);

/* ---------- project brief ---------- */
const f = { name: $('fName'), platform: $('fPlatform'), pack: $('fPackage'), goal: $('fGoal') };
const boxes = all('#fServices input'), vols = all('#fVolume input'), KEY = 'mazahar-brief-3d';
const VOL = Object.fromEntries(all('[data-package]').map(a => [a.dataset.package, a.dataset.vol]));
const { email, name: owner } = $('ticket').dataset;
const vol = () => vols.find(v => v.checked)?.value || '—';
const setVol = v => vols.forEach(o => { o.checked = o.value === v; });
const write = () => {
  const name = f.name.value.trim(), picked = boxes.filter(b => b.checked).map(b => b.value);
  const text = [`Hi ${owner}! Here is my project brief:`, '', 'Name / brand: ' + (name || '—'), 'Main platform: ' + f.platform.value, 'Package: ' + f.pack.value,
    'Services: ' + (picked.join(', ') || '—'), 'Videos per month: ' + vol(), 'Goal: ' + (f.goal.value.trim() || '—'), '', 'Could you send me next steps and a quote?'].join('\n');
  $('out').textContent = text;
  $('mail').href = 'mailto:' + email + '?subject=' + encodeURIComponent('Project brief — ' + (name || 'New project')) + '&body=' + encodeURIComponent(text);
  try { localStorage.setItem(KEY, JSON.stringify({ n: f.name.value, p: f.platform.value, k: f.pack.value, g: f.goal.value, s: picked, v: vol() })); } catch {}
  return text;
};
try {
  const d = JSON.parse(localStorage.getItem(KEY));
  if (d) { f.name.value = d.n || ''; f.goal.value = d.g || ''; [[f.platform, d.p], [f.pack, d.k]].forEach(([el, v]) => { if ([...el.options].some(o => o.value === v)) el.value = v; }); if (Array.isArray(d.s)) boxes.forEach(b => { b.checked = d.s.includes(b.value); }); if (vols.some(v => v.value === d.v)) setVol(d.v); }
} catch {}
f.pack.addEventListener('change', () => { if (VOL[f.pack.value]) setVol(VOL[f.pack.value]); write(); });
$('form').addEventListener('input', write);
$('form').addEventListener('submit', e => e.preventDefault());
all('[data-package],[data-service]').forEach(a => a.addEventListener('click', () => {
  const { package: p, platform, service, vol: v } = a.dataset;
  if (p) f.pack.value = p; if (v) setVol(v); if (platform) f.platform.value = platform;
  if (service) boxes.forEach(b => { b.checked = b.value === service; });
  write(); $('status').textContent = 'Added to your brief. Finish the form, then send it.';
}));
const bump = () => { $('ticket').classList.add('bump'); setTimeout(() => $('ticket').classList.remove('bump'), 350); };
const copy = async text => { try { await navigator.clipboard.writeText(text); return true; } catch {} const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove(); return ok; };
$('copy').addEventListener('click', async () => { bump(); $('status').textContent = await copy(write()) ? 'Copied. Paste it in a message to me.' : 'Copying was blocked. Select the text above and copy it.'; });
$('fb').addEventListener('click', async () => { bump(); if (await copy(write())) $('status').textContent = 'Brief copied. Paste it in Messenger after the page opens.'; });
$('mail').addEventListener('click', () => { bump(); $('status').textContent = `No email window? Write to ${email}.`; });
write();

/* ---------- 3D ---------- */
const activeNav = () => { let on = -1; targets.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.top < innerHeight * .5 && r.bottom > innerHeight * .5) on = i; }); links.forEach((a, i) => a.classList.toggle('on', i === on)); };
addEventListener('scroll', () => requestAnimationFrame(activeNav), { passive: true }); activeNav();

const start3D = async () => {
  const [THREE, { makeWorld }] = await Promise.all([import('./three-r160.module.min.js'), import('./scene.js')]);
  const canvas = $('gl'), small = matchMedia('(max-width:900px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.75 : 2);
  const load = src => { const t = new THREE.TextureLoader().load(src); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const here = n => new URL(n, import.meta.url).href;
  const tex = { reel: load(reel.poster || here('reel-poster.webp')) }; tex.reel.colorSpace = THREE.NoColorSpace;
  all('#steps li').forEach((l, i) => { const src = l.querySelector('img')?.src; if (src) tex['step' + i] = load(src); });
  const world = makeWorld(THREE, { tex });
  const film3 = new THREE.VideoTexture(reel), screen = world.screenMat.uniforms.map;

  const word = $('word'), me = $('me'), bgA = $('bgA'), bgB = $('bgB');
  const sections = all('[data-stage]'), cards = all('#services article'), picks = all('#picks button'), steps = all('#steps li');
  const light = c => { const [r, g, b] = [1, 3, 5].map(k => (parseInt(c.slice(k, k + 2), 16) / 255) ** 2.2); return .2126 * r + .7152 * g + .0722 * b > .74; };
  const models = cards.map(c => c.dataset.model - 1), piles = panels.map(c => c.dataset.pile - 1), heroWord = document.querySelector('.flat-word').textContent;
  const GROUND = { hero: '#ff5a36', process: '#8aa2ff', pile: '#ff8fb3' };
  let W = 0, H = 0, ground = '', shown = '', wordY = 0, wipe;
  const size = () => { W = canvas.clientWidth; H = canvas.clientHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); world.resize(W, H); fit(); bend(); };
  const fit = () => { if (!word.firstChild) return; word.style.fontSize = '100px'; const w = [...word.children].reduce((a, s) => a + s.offsetWidth, 0); word.style.fontSize = Math.min(100 * W * .95 / w, H * (W / H < .9 ? (H < 740 ? .2 : .26) : .42)) + 'px'; };
  const setGround = (c, swipe) => {
    if (c === ground) return; const prev = ground; ground = c; wipe?.cancel();
    if (!swipe || !prev || !bgB.animate) { bgA.style.background = c; return; }
    bgA.style.background = prev; bgB.style.background = c;
    wipe = bgB.animate({ clipPath: ['circle(0% at 50% 62%)', 'circle(130% at 50% 62%)'] }, { duration: 620, easing: 'cubic-bezier(.5,0,.2,1)' });
    wipe.onfinish = () => { bgA.style.background = c; };
  };
  const setWord = (text, color) => {
    word.style.color = color; if (text === shown) return; shown = text;
    word.replaceChildren(...[...text].map(ch => { const s = document.createElement('span'); s.textContent = ch; return s; })); fit();
    [...word.children].forEach((s, i) => s.animate?.({ transform: ['translateY(70%) rotate(8deg)', 'none'], opacity: [0, 1] }, { duration: 520, delay: i * 28, easing: 'cubic-bezier(.2,1.2,.3,1)', fill: 'backwards' }));
  };
  let mx = 0, my = 0, tx = 0, ty = 0;
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; const fr = $('frame'); if (!fr) return; fr.style.setProperty('--ry', (-8 + tx * 10).toFixed(1) + 'deg'); fr.style.setProperty('--rx', (2 - ty * 6).toFixed(1) + 'deg'); }, { passive: true });

  const smooth = {}; let svc = -1, stp = -1, last = 0, slow = 0, lost = false;
  const frame = now => {
    requestAnimationFrame(frame);
    if (lost || document.hidden) return;
    const dt = Math.min(60, now - last) || 16; last = now;
    let best = null, area = 1;
    sections.forEach(s => { const r = s.getBoundingClientRect(), v = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); if (v > area) { area = v; best = [s, r]; } });
    const wantLens = best?.[0].id === 'hero' && (smooth.hero || 0) > .2; if (wantLens !== lensOpen) { lensOpen = wantLens; auto(); }
    if (!best) return;
    const [sec, r] = best, stage = sec.dataset.stage, goal = clamp(-r.top / Math.max(1, r.height - innerHeight));
    const k = 1 - Math.pow(.0016, dt / 1000); smooth[stage] = smooth[stage] === undefined ? goal : smooth[stage] + (goal - smooth[stage]) * Math.min(1, k * 1.4);
    const p = smooth[stage], t = now / 1000; mx += (tx - mx) * .07; my += (ty - my) * .07;
    const tall = W / H < .9, st = { stage, p, t, mx, my, lift: tall && H < 740 ? .055 : 0 };
    if (reel.readyState >= 2) screen.value = film3;
    let y = 0, o = 1, x = 0;
    me.style.display = stage === 'hero' && p < .36 ? 'block' : 'none';
    if (stage === 'hero') {
      setGround(GROUND.hero); setWord(heroWord, '#fff0d9');
      const g = clamp(p / .34); y = (tall ? -.27 : -.17) * H - g * H * .05; x = mx * -14; o = 1 - clamp((p - .3) / .2);
      me.style.transform = `translate(calc(-50% + ${(mx * 16).toFixed(1)}px),${(g * g * 105).toFixed(2)}%) rotate(${(mx * .8).toFixed(2)}deg)`;
      sec.querySelector('.hero-a').style.opacity = sec.querySelector('.hero-b').style.opacity = 1 - clamp((p - .12) / .14);
      sec.querySelector('.hero-b').style.visibility = p > .26 ? 'hidden' : 'visible';
    } else if (stage === 'services') {
      const i = clamp(Math.round(goal * cards.length - .5), 0, cards.length - 1), at = models[i], was = smooth.turn ?? at, way = ((at - was) % 6 + 9) % 6 - 3; st.turn = smooth.turn = was + way * Math.min(1, k * 1.2);
      if (i !== svc) { svc = i; cards.forEach((c, n) => c.classList.toggle('on', n === i)); picks.forEach((b, n) => b.setAttribute('aria-current', n === i)); }
      setGround(cards[i].dataset.bg, true); setWord(cards[i].dataset.word, light(cards[i].dataset.bg) ? '#ff5a36' : '#fff0d9'); y = (tall ? -.27 : -.2) * H; x = mx * -12;
    } else if (stage === 'process') {
      const i = clamp(Math.floor((p + .03) / .235), 0, steps.length - 1); if (i !== stp) { stp = i; steps.forEach((c, n) => c.classList.toggle('on', n === i)); }
      setGround(GROUND.process); setWord(steps[i].dataset.word, '#fff0d9'); y = (tall ? -.29 : -.2) * H;
    } else {
      if (packAt < 0 && r.top < innerHeight * .4) packAt = t; st.pack = piles[pack]; st.since = packAt < 0 ? 0 : t - packAt;
      setGround(GROUND.pile); setWord(panels[pack].dataset.word, '#fff0d9'); y = (tall ? -.29 : -.2) * H;
    }
    // while a stage scrolls in or out, its word and models move with it
    const ride = stage === 'hero' ? 0 : r.top > 0 ? r.top : Math.min(0, r.bottom - innerHeight);
    canvas.style.transform = ride ? `translateY(${ride.toFixed(1)}px)` : '';
    word.style.transform = `translate(${x.toFixed(1)}px,${(y + ride).toFixed(1)}px)`; word.style.opacity = o;
    world.update(st); renderer.render(world.scene, world.camera);
    // slow device: draw fewer pixels
    slow = slow * .95 + dt * .05; if (slow > 30 && dpr > 1 && t > 6) { dpr = Math.max(1, dpr - .35); slow = 16; size(); }
  };
  if (packAt < 0 && $('packages')?.getBoundingClientRect().bottom < 0) packAt = 0;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; root.classList.remove('gl', 'ready'); });
  addEventListener('resize', size); document.fonts?.ready.then(fit); size();
  // click a service name to turn the reel to it
  const toService = i => { const s = $('services'), top = s.getBoundingClientRect().top + scrollY; scrollTo({ top: top + (i + .5) / cards.length * (s.offsetHeight - innerHeight), behavior: 'smooth' }); };
  picks.forEach((b, i) => { b.setAttribute('aria-label', b.textContent); b.addEventListener('click', () => toService(i)); });
  requestAnimationFrame(frame); root.classList.add('ready');
};
if (root.classList.contains('gl')) start3D().catch(err => { console.warn('3D could not start, showing the still version', err); root.classList.remove('gl', 'ready'); stopped = true; });
