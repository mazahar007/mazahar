{
const $ = id => document.getElementById(id);
const all = (sel, root = document) => [...root.querySelectorAll(sel)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const seen = (el, fn, opt) => { if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(fn), opt); [].concat(el).forEach(e => io.observe(e)); } };
document.documentElement.classList.add('js');
$('year').textContent = new Date().getFullYear();

/* menu */
const menu = $('menu'), burger = $('burger');
const setMenu = open => { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); } });
const links = all('a', menu);
seen(links.map(a => $(a.hash.slice(1))), e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id)); }, { rootMargin: '-45% 0px -50% 0px' });

/* billboard */
const board = $('board'), hold = $('hold');
const top7 = ['--grey', '--yellow', '--cyan', '--green', '--pink', '--red', '--blue'];
const mid7 = ['--blue', '--ink', '--pink', '--ink', '--cyan', '--ink', '--grey'];
const low7 = ['--ink', '--paper', '--ink', '--ink', '--blue', '--ink', '--ink'];
board.innerHTML = top7.map((c, i) => `<span class="slat" style="--i:${i};--c:var(${c});--d:var(${mid7[i]});--e:var(${low7[i]})"><b></b><b></b><b></b></span>`).join('');
board.classList.add('live');
let turns = 0, held = calm, onScreen = true, timer;
const turn = () => { turns++; board.style.setProperty('--turn', turns); };
const beat = () => { clearInterval(timer); if (!held && onScreen && !document.hidden) timer = setInterval(turn, 4200); };
const showHold = () => { hold.textContent = held ? 'Let it run' : 'Pause'; hold.setAttribute('aria-pressed', held); };
board.addEventListener('click', () => { turn(); beat(); });
$('turn').addEventListener('click', () => { turn(); beat(); });
hold.addEventListener('click', () => { held = !held; showHold(); beat(); });
document.addEventListener('visibilitychange', beat);
seen(board, e => { onScreen = e.isIntersecting; beat(); });
showHold(); beat();

/* headline audio */
const voice = $('voice'), track = $('voiceAudio');
const showVoice = () => { const on = !track.paused && !track.ended; voice.setAttribute('aria-pressed', on); $('voiceLabel').textContent = on ? 'Stop' : 'Hear the headline'; };
voice.addEventListener('click', () => {
  if (track.paused) { reel.muted = true; showReel(); track.play().catch(() => { $('voiceLabel').textContent = 'Audio could not play'; }); }
  else { track.pause(); track.currentTime = 0; }
});
['play', 'pause', 'ended'].forEach(n => track.addEventListener(n, showVoice));

/* showreel */
const reel = $('reel'), LEN = 26;
let stopped = calm, loading;
const mmss = s => '0:' + String(Math.floor(s)).padStart(2, '0');
const showReel = () => {
  $('play').textContent = reel.paused ? 'Play' : 'Pause';
  $('sound').textContent = reel.muted ? 'Turn sound on' : 'Turn sound off';
  $('sound').setAttribute('aria-pressed', !reel.muted);
};
const needle = () => {
  const len = reel.duration || LEN;
  $('needle').style.left = reel.currentTime / len * 100 + '%';
  $('clock').textContent = mmss(reel.currentTime) + ' / ' + mmss(len);
  if (!reel.paused) requestAnimationFrame(needle);
};
const run = () => reel.play().catch(() => {});
/* Some hosts do not serve byte ranges, so a jump fails; then load the file whole. */
const jump = async t => {
  const s = reel.seekable, ok = s.length && s.end(s.length - 1) >= t;
  if (!ok && reel.readyState > 0 && !reel.src.startsWith('blob:')) {
    loading ||= fetch(reel.src).then(r => r.blob()).then(b => new Promise(done => { reel.addEventListener('loadedmetadata', done, { once: true }); reel.src = URL.createObjectURL(b); }));
    try { await loading; } catch { loading = null; }
  }
  reel.currentTime = t; stopped = false; run();
};
reel.addEventListener('play', () => { showReel(); needle(); });
reel.addEventListener('pause', showReel);
reel.addEventListener('seeked', needle);
reel.addEventListener('volumechange', showReel);
$('play').addEventListener('click', () => { if (reel.paused) { stopped = false; run(); } else { stopped = true; reel.pause(); } });
reel.addEventListener('click', () => $('play').click());
$('sound').addEventListener('click', () => { reel.muted = !reel.muted; if (!reel.muted) { track.pause(); stopped = false; run(); }  showReel(); });
$('scenes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) jump(+b.dataset.t); });
all('#scenes button').forEach(b => { b.setAttribute('aria-label', 'Jump to ' + b.textContent + ', ' + mmss(+b.dataset.t)); b.title = b.textContent; });
$('full').addEventListener('click', () => {
  const p = $('player');
  if (document.fullscreenElement) document.exitFullscreen();
  else if (p.requestFullscreen) p.requestFullscreen().catch(() => {});
  else if (reel.webkitEnterFullscreen) reel.webkitEnterFullscreen();
});
seen(reel, e => { if (e.isIntersecting) { if (!stopped) run(); } else if (!reel.paused) reel.pause(); }, { threshold: .35 });
showReel(); needle();

/* service bars */
const bars = all('#bars article'), wide = matchMedia('(min-width:1200px)');
let openBar = 0;
const showBars = () => bars.forEach((a, i) => {
  const on = !wide.matches || i === openBar;
  a.classList.toggle('on', on); a.querySelector('button').setAttribute('aria-expanded', on);
});
bars.forEach((a, i) => {
  const pick = () => { openBar = i; showBars(); };
  a.addEventListener('click', pick);
  a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pick(); });
  a.querySelector('button').addEventListener('focus', pick);
});
wide.addEventListener('change', showBars); showBars();

/* piled cards and the process playhead follow the scroll */
const cards = all('#stack article'), line = $('track'), head = line.querySelector('.playhead');
cards.forEach((c, i) => c.style.setProperty('--n', i));
let queued = false;
const follow = () => {
  queued = false;
  if (calm) return;
  const sticky = getComputedStyle(cards[0]).position === 'sticky';
  const tops = cards.map(c => c.getBoundingClientRect().top);
  cards.forEach((c, i) => {
    if (!sticky || i === cards.length - 1) { c.style.transform = ''; return; }
    const h = c.offsetHeight, over = Math.min(1, Math.max(0, 1 - (tops[i + 1] - tops[i]) / h));
    c.style.transform = `scale(${(1 - over * .05).toFixed(4)})`;
  });
  const r = line.getBoundingClientRect();
  const p = Math.min(1, Math.max(0, (innerHeight * .8 - r.top) / (r.height * .55 + innerHeight * .35)));
  head.style.left = p * 100 + '%';
};
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(follow); } };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); follow();

/* project brief */
const f = { name: $('fName'), platform: $('fPlatform'), pack: $('fPackage'), goal: $('fGoal') };
const boxes = all('#fServices input'), vols = all('#fVolume input'), KEY = 'mazahar-brief';
const write = () => {
  const name = f.name.value.trim(), picked = boxes.filter(b => b.checked).map(b => b.value);
  const text = ['Hi Mazahar! Here is my project brief:', '',
    'Name / brand: ' + (name || '—'), 'Main platform: ' + f.platform.value, 'Package: ' + f.pack.value,
    'Services: ' + (picked.join(', ') || '—'), 'Videos per month: ' + vols.find(v => v.checked).value,
    'Goal: ' + (f.goal.value.trim() || '—'), '', 'Could you send me next steps and a quote?'].join('\n');
  $('out').textContent = text;
  $('mail').href = 'mailto:mamadamkoto@gmail.com?subject=' + encodeURIComponent('Project brief — ' + (name || 'New project')) + '&body=' + encodeURIComponent(text);
  try { localStorage.setItem(KEY, JSON.stringify({ n: f.name.value, p: f.platform.value, k: f.pack.value, g: f.goal.value, s: picked, v: vols.find(v => v.checked).value })); } catch {}
  return text;
};
try {
  const d = JSON.parse(localStorage.getItem(KEY));
  if (d) {
    f.name.value = d.n || ''; f.goal.value = d.g || '';
    [[f.platform, d.p], [f.pack, d.k]].forEach(([el, v]) => { if ([...el.options].some(o => o.value === v)) el.value = v; });
    if (Array.isArray(d.s)) boxes.forEach(b => { b.checked = d.s.includes(b.value); });
    vols.forEach(v => { if (v.value === d.v) v.checked = true; });
  }
} catch {}
$('form').addEventListener('input', write);
$('form').addEventListener('submit', e => e.preventDefault());
all('[data-package],[data-service]').forEach(a => a.addEventListener('click', () => {
  const { package: pack, platform, service } = a.dataset;
  if (pack) f.pack.value = pack;
  if (platform) f.platform.value = platform;
  if (service) boxes.forEach(b => { b.checked = b.value === service; });
  write();
  $('status').textContent = 'Added to your brief. Finish the form, then send it.';
}));
const clap = () => { const s = $('slate'); s.classList.add('shut'); setTimeout(() => s.classList.remove('shut'), 700); };
const copy = async text => {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove(); return ok;
};
$('copy').addEventListener('click', async () => { clap(); $('status').textContent = await copy(write()) ? 'Copied. Paste it in a message to me.' : 'Copying was blocked. Select the text above and copy it.'; });
$('fb').addEventListener('click', async () => { clap(); if (await copy(write())) $('status').textContent = 'Brief copied. Paste it in Messenger after the page opens.'; });
$('mail').addEventListener('click', () => { clap(); $('status').textContent = 'No email window? Write to mamadamkoto@gmail.com.'; });
write();
}
