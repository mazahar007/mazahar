import { CONFIG } from '../assets/config.js';
import { complete, media, youtubeId, href, renderBody } from '../assets/render.js';
import { SECTIONS } from './schema.js';
import { sampleStore, liveStore } from './store.js';

const ui = document.getElementById('ui'), toastEl = document.getElementById('toast');
const store = CONFIG.url ? liveStore() : sampleStore();
/* copies share their strings, so an uploaded file is not held again for every undo step */
const clone = v => Array.isArray(v) ? v.map(clone) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v;
const same = (a, b) => a === b || !!(a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b) && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => k in b && same(a[k], b[k])));
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props || {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); } e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false)); return e; };
const icon = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); for (const [k, v] of [['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2.4'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round']]) p.setAttribute(k, v); s.append(p); return s; };
const IC = { up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5', shut: 'M3 3l18 18M10 5.3A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.6M6 7.5A17 17 0 0 0 2 12s4 7 10 7a10 10 0 0 0 4-.8', bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', undo: 'M4 9h10a6 6 0 0 1 0 12h-4M4 9l5-5M4 9l5 5', x: 'M5 5l14 14M19 5L5 19', phone: 'M7 2h10v20H7zM11 18h2', wide: 'M2 4h20v13H2zM8 21h8', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 3' };
const sq = (name, label, onclick, more = {}) => h('button', { type: 'button', class: 'sq', 'aria-label': label, title: label, onclick, ...more }, icon(IC[name]));
const when = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleString('bn-BD', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }); };
const num = n => Number(n).toLocaleString('bn-BD', { useGrouping: false });

let base, doc, versions = [], published = null, edits = 0, saveState = 'ok', saveMsg = '', past = [], view = { page: 'home' }, openItems = new Set(), timer = 0, lastEdit = '', saving = null, again = false;
const uid = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const dirty = () => !same(doc, published);

/* ---------- saving, undo ---------- */
const drawState = () => { const s = document.getElementById('state'); if (!s) return; s.className = 'state ' + (saveState === 'busy' ? 'busy' : saveState === 'bad' ? 'bad' : ''); s.textContent = saveState === 'busy' ? 'সেভ হচ্ছে…' : saveState === 'bad' ? 'সেভ হয়নি' : 'সেভ হয়েছে'; const p = document.getElementById('publish'); if (p) { p.disabled = !dirty(); p.textContent = dirty() ? 'পাবলিশ করুন' : 'সব পাবলিশ করা'; } const u = document.getElementById('undo'); if (u) u.disabled = !past.length; };
const save = async () => {
  clearTimeout(timer); timer = 0; if (saving) { again = true; return saving; }
  saving = (async () => { do { again = false; try { await store.saveDraft(clone(doc)); saveState = 'ok'; } catch (e) { saveState = 'bad'; problem(e); break; } } while (again); })();
  await saving; saving = null; drawState(); return saveState === 'ok';
};
const problem = e => {
  if (e?.conflict) return ask({ title: 'অন্য জায়গা থেকেও বদলানো হয়েছে', body: 'এই সাইট অন্য কোনো ফোন বা ট্যাব থেকেও এডিট হয়েছে। নতুনটা আনলে এখানকার শেষ বদলগুলো থাকবে না।', yes: 'নতুনটা আনুন', act: start });
  if (e?.status === 401) { toast('আবার লগইন করতে হবে। শেষ বদলটা সেভ হয়নি।'); return gate(); }
  toast(e?.name === 'QuotaExceededError' ? 'এই ব্রাউজারে জায়গা শেষ। ছোট ছবি দিন।' : 'ইন্টারনেট বা ডেটাবেস পাওয়া যাচ্ছে না। লেখা এখানেই আছে।', 'আবার চেষ্টা', save);
};
const touched = () => { edits++; saveState = 'busy'; drawState(); clearTimeout(timer); timer = setTimeout(save, 900); refreshSoon(); };
/* one undo step per change; typing in one box counts as one */
const change = (f, key = '') => { if (!key || key !== lastEdit) { past.push(clone(doc)); if (past.length > 60) past.shift(); } lastEdit = key; f(); touched(); };
const undo = () => { const p = past.pop(); if (!p) return; lastEdit = ''; doc = p; touched(); draw(); toast('আগের অবস্থায় ফেরানো হয়েছে'); };
addEventListener('beforeunload', e => { if (timer || saving || saveState === 'bad') e.preventDefault(); });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.target.matches('input,textarea')) { e.preventDefault(); undo(); } });

/* ---------- small windows ---------- */
let toastTimer; const toast = (text, act, f) => { toastEl.replaceChildren(h('span', {}, text), act && h('button', { type: 'button', class: 'b', onclick: () => { toastEl.hidden = true; f(); } }, act)); toastEl.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, act ? 9000 : 3500); };
const ask = ({ title, body, extra, yes, act, no = 'থাক', danger }) => {
  const from = document.activeElement, close = () => { veil.remove(); from?.focus?.(); };
  const veil = h('div', { class: 'veil', onclick: e => { if (e.target === veil) close(); }, onkeydown: e => { if (e.key === 'Escape') close(); if (e.key === 'Tab') { const f = [...veil.querySelectorAll('button,input')], i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f.at(e.shiftKey ? -1 : 0).focus(); } } } },
    h('div', { class: 'dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('h2', {}, title), typeof body === 'string' ? h('p', {}, body) : body, extra, h('div', { class: 'row' }, h('button', { type: 'button', class: 'b', onclick: close }, no), yes && h('button', { type: 'button', class: 'b ' + (danger ? 'no' : 'main'), onclick: () => { close(); act(); } }, yes))));
  document.body.append(veil); veil.querySelector('input,.row .b:last-child').focus();
};

/* ---------- pictures and files ---------- */
const pickFile = accept => new Promise(ok => { const i = h('input', { type: 'file', accept }); i.onchange = () => ok(i.files[0]); i.click(); });
const shrink = async file => { // phones make 5 MB photos; the site needs far less
  const pic = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(pic.width, pic.height)), w = Math.round(pic.width * k), ht = Math.round(pic.height * k);
  const c = h('canvas', { width: w, height: ht }); c.getContext('2d').drawImage(pic, 0, 0, w, ht);
  const to = (t, q) => new Promise(r => c.toBlob(r, t, q));
  let out = await to('image/webp', .84); if (!out || out.type !== 'image/webp') out = file.type === 'image/jpeg' ? await to('image/jpeg', .84) : await to('image/png');
  return { blob: out, w, h: ht };
};
const busyUpload = async (box, f) => { box.classList.add('busy'); toast('আপলোড হচ্ছে…'); try { await f(); toast('আপলোড হয়েছে'); } catch (e) { toast(/[ঀ-৿]/.test(e.message) ? e.message : e.status === 413 ? 'ফাইলটা বেশি বড়' : 'আপলোড হয়নি। আবার চেষ্টা করুন।'); } box.classList.remove('busy'); };
const show = v => { const m = media(v); return m && !/^(https:|data:|blob:|\/)/.test(m) ? new URL(m, document.baseURI).href : m; };

/* ---------- fields ---------- */
let fid = 0;
function field(f, obj, path) {
  const id = 'f' + ++fid, key = path + '.' + f.k, val = obj[f.k];
  const hint = f.hint && h('p', { class: 'hint', id: id + 'h' }, f.hint), wrap = (...k) => h('div', { class: 'f' }, ...k), lab = h('label', { htmlFor: id }, f.label);
  const set = v => change(() => { obj[f.k] = v; }, key), attr = { id, class: 'in', 'aria-describedby': f.hint ? id + 'h' : null };
  if (f.type === 'list') return listField(f, obj, path);
  if (f.type === 'area' || f.type === 'lines') { const lines = f.type === 'lines', t = h('textarea', { ...attr, rows: lines ? 4 : 3, value: lines ? (val || []).join('\n') : val || '', oninput: () => set(lines ? t.value.split('\n').map(x => x.trim()).filter(Boolean) : t.value) }); return wrap(lab, t, hint); }
  if (f.type === 'select') { const o = (typeof f.options === 'function' ? f.options(doc) : f.options).map(x => Array.isArray(x) ? x : [x, x]); if (!o.some(x => String(x[0]) === String(val))) o.unshift([val ?? '', val ? val + ' (তালিকায় নেই)' : 'বেছে নিন']); const s = h('select', { ...attr, onchange: () => set(o[s.selectedIndex][0]) }, o.map(([v, l]) => h('option', { value: v, selected: String(v) === String(val) }, l))); return wrap(lab, s, hint); }
  if (f.type === 'color') { const c = h('input', { type: 'color', id, value: val || '#ffb52e', oninput: () => set(c.value) }); return wrap(lab, h('div', { class: 'swatch' }, c, ['#ffb52e', '#2fd0b4', '#ff8fb3', '#ffe0b5', '#8aa2ff', '#c3e63c'].map(x => h('button', { type: 'button', style: 'background:' + x, 'aria-label': 'রং ' + x, onclick: () => { c.value = x; set(x); } })))); }
  if (f.type === 'image') {
    const box = wrap(h('p', { class: 'lab' }, f.label)), src = show(val), y = !src && obj.url && youtubeId(obj.url);
    const pick = async () => { const file = await pickFile('image/*'); if (!file) return; await busyUpload(box, async () => { let s; try { s = await shrink(file); } catch { throw new Error('এই ছবিটা খোলা যায়নি। JPG, PNG বা WebP দিন।'); } const url = await store.upload(s.blob, file.name); change(() => { obj[f.k] = { src: url, w: s.w, h: s.h, alt: val?.alt || '' }; }); draw(); }); };
    box.append(h('div', { class: 'pic' }, src ? h('img', { src, alt: '' }) : h('div', { class: 'none' }, y ? 'YouTube থেকে' : 'ছবি নেই'), h('div', { class: 'row' }, h('button', { type: 'button', class: 'b', onclick: pick }, src ? 'ছবি বদলান' : 'ছবি দিন'), src && h('button', { type: 'button', class: 'b quiet', onclick: () => { change(() => { obj[f.k] = null; }); draw(); } }, 'ছবি সরান'))));
    if (val?.src) { const a = h('input', { id, class: 'in', type: 'text', value: val.alt || '', oninput: () => change(() => { obj[f.k].alt = a.value; }, key + '.alt') }); box.append(h('label', { htmlFor: id, style: 'margin-top:12px;font-weight:600' }, 'ছবিতে কী আছে (ইংরেজিতে, Google-এর জন্য)'), a); }
    if (hint) box.append(hint); return box;
  }
  if (f.type === 'file') {
    const box = wrap(h('p', { class: 'lab' }, f.label)), src = show(val), max = 25;
    const pick = async () => { const file = await pickFile(f.kind === 'video' ? 'video/mp4,video/webm' : 'audio/mpeg,audio/wav'); if (!file) return; if (file.size > max * 1048576) return toast(`ফাইল ${num(max)} MB-এর মধ্যে হতে হবে`); await busyUpload(box, async () => { const url = await store.upload(file, file.name); change(() => { obj[f.k] = { src: url }; }); draw(); }); };
    box.append(h('div', { class: 'pic' }, src ? h(f.kind, { src, controls: true, preload: 'metadata' }) : h('div', { class: 'none' }, 'ফাইল নেই'), h('div', { class: 'row' }, h('button', { type: 'button', class: 'b', onclick: pick }, src ? 'ফাইল বদলান' : 'ফাইল দিন'), src && h('button', { type: 'button', class: 'b quiet', onclick: () => { change(() => { obj[f.k] = { src: '' }; }); draw(); } }, 'সরান'))));
    if (hint) box.append(hint); return box;
  }
  const msg = h('p', {}), check = () => { const v = i.value.trim(); let t = '', c = 'warn'; if (v && f.type === 'youtube') { if (youtubeId(v)) { t = 'ভিডিও পাওয়া গেছে'; c = 'good'; } else t = 'এটা YouTube ভিডিওর লিংক মনে হচ্ছে না'; } if (v && f.type === 'url' && !href(v)) t = 'লিংকটা https:// দিয়ে শুরু করুন'; if (v && f.type === 'email' && !/^\S+@\S+\.\S+$/.test(v)) t = 'ইমেইলটা ঠিক নেই'; msg.className = c; msg.textContent = t; };
  const i = h('input', { ...attr, type: f.type === 'email' ? 'email' : f.type === 'text' ? 'text' : 'url', value: val ?? '', autocomplete: 'off', oninput: () => { set(i.value.trim() === '' ? '' : i.value); check(); if (f.type === 'youtube' && 'kind' in obj) fromYouTube(obj, i.value); } });
  check(); return wrap(lab, i, msg, hint);
}
/* a pasted link fills in the rest: Shorts or long, and the name when YouTube answers */
const asked = new Set();
async function fromYouTube(v, link) {
  const id = youtubeId(link); if (!id || asked.has(id)) return; asked.add(id);
  const short = /\/shorts\//.test(link); if (short !== (v.kind === 'short')) { v.kind = short ? 'short' : 'long'; }
  try { const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id)); const j = await r.json(); if (!v.title) v.title = j.title || ''; if (!v.channel) v.channel = j.author_name || ''; } catch { asked.delete(id); }
  touched(); draw();
}

function listField(f, obj, path) {
  const arr = obj[f.k] ||= [], box = h('section', { class: 'items' }, h('h2', {}, f.label), f.note && h('p', { class: 'lead', style: 'margin:0' }, f.note));
  const move = (i, d) => { change(() => { const [x] = arr.splice(i, 1); arr.splice(i + d, 0, x); }); draw(); document.querySelector(`[data-id="${CSS.escape(arr[i + d].id)}"] [data-move="${d}"]`)?.focus(); };
  arr.forEach((it, i) => {
    it.id ||= uid(); const on = openItems.has(it.id), name = it[f.title] || f.one, pic = show(it.image);
    const card = h('div', { class: 'item' + (it.hidden ? ' off' : '') + (on ? ' on' : ''), 'data-id': it.id },
      h('div', { class: 'hd' }, h('button', { type: 'button', class: 'tt', 'aria-expanded': on, onclick: () => { on ? openItems.delete(it.id) : openItems.add(it.id); draw(); document.querySelector(`[data-id="${CSS.escape(it.id)}"] .tt`)?.focus(); } }, pic && h('img', { src: pic, alt: '' }), h('span', {}, name, it.hidden && h('small', {}, ' (লুকানো)')))),
      h('div', { class: 'tools' }, sq('up', 'উপরে নিন', () => move(i, -1), { disabled: !i, 'data-move': '-1' }), sq('down', 'নিচে নিন', () => move(i, 1), { disabled: i === arr.length - 1, 'data-move': '1' }), sq(it.hidden ? 'shut' : 'eye', it.hidden ? 'আবার দেখান' : 'লুকান', () => { change(() => { if (it.hidden) delete it.hidden; else it.hidden = true; }); draw(); }), sq('bin', 'মুছুন', () => { change(() => { arr.splice(i, 1); }); draw(); toast(`"${name}" মোছা হয়েছে`, 'ফিরিয়ে আনুন', undo); })));
    if (on) card.append(h('div', { class: 'bd' }, f.fields.map(x => field(x, it, path + '.' + f.k + '.' + it.id)))); box.append(card);
  });
  const full = f.max && arr.length >= f.max;
  box.append(h('button', { type: 'button', class: 'b go', disabled: full, onclick: () => { const it = { id: uid(), ...clone(f.fresh) }; change(() => { arr.push(it); }); openItems.add(it.id); draw(); const c = document.querySelector(`[data-id="${it.id}"]`); c?.scrollIntoView({ block: 'center' }); c?.querySelector('.in')?.focus(); } }, full ? `সর্বোচ্চ ${num(f.max)}টা দেওয়া যায়` : `নতুন ${f.one} যোগ করুন`));
  return box;
}

/* ---------- pages ---------- */
const go = (page, sec) => { view = { page, sec }; lastEdit = ''; const want = page === 'edit' ? 's-' + sec : page; if (location.hash.slice(1) !== want) history.pushState(null, '', '#' + want); draw(); document.querySelector('.pane').scrollTop = 0; scrollTo(0, 0); refreshSoon(50); };
const fromHash = () => { const x = location.hash.slice(1), s = x.startsWith('s-') && SECTIONS.find(y => y.k === x.slice(2)); view = s ? { page: 'edit', sec: s.k } : ['versions', 'setup'].includes(x) ? { page: x } : { page: 'home' }; };
addEventListener('popstate', () => { if (doc) { fromHash(); draw(); } });

const home = () => h('div', {}, h('h2', {}, 'কোন অংশ বদলাবেন?'), h('p', { class: 'lead' }, 'লেখার সঙ্গে সঙ্গে সেভ হয়। পাবলিশ চাপার আগে সাইটে কিছু বদলায় না।'),
  h('ul', { class: 'rows' }, SECTIONS.map(s => { const o = doc[s.k], n = Array.isArray(o.items) ? o.items.filter(x => !x.hidden).length : 0; return h('li', { class: o.hidden ? 'off' : '' }, h('button', { type: 'button', class: 'open', onclick: () => go('edit', s.k) }, h('b', {}, s.name), h('span', {}, s.about + (n ? `, ${num(n)}টা` : ''))), !s.fixed && sq(o.hidden ? 'shut' : 'eye', (o.hidden ? 'আবার দেখান: ' : 'লুকান: ') + s.name, () => { change(() => { if (o.hidden) delete o.hidden; else o.hidden = true; }); draw(); })); })),
  h('h3', { class: 'group' }, 'আরও'),
  h('ul', { class: 'rows' }, h('li', {}, h('button', { type: 'button', class: 'open', onclick: () => go('versions') }, h('b', {}, 'আগের ভার্সন'), h('span', {}, versions.length ? `${num(versions.length)}টা ভার্সন জমা আছে` : 'পাবলিশ করলে এখানে জমা হবে'))),
    !store.practice && h('li', {}, h('button', { type: 'button', class: 'open', onclick: () => go('setup') }, h('b', {}, 'সেটিংস ও লগআউট'), h('span', {}, 'সাইট আপডেট লিংক'))),
    store.practice && h('li', {}, h('button', { type: 'button', class: 'open', onclick: () => ask({ title: 'অনুশীলন নতুন করে শুরু?', body: 'এই ব্রাউজারে আপনার অনুশীলনের সব বদল মুছে যাবে। আসল সাইটে কিছু হবে না।', yes: 'হ্যাঁ, মুছুন', danger: true, act: async () => { await store.reset(); past = []; openItems.clear(); start(); } }) }, h('b', {}, 'অনুশীলন নতুন করে শুরু'), h('span', {}, 'সব আগের মতো হয়ে যাবে')))));

const back = () => h('button', { type: 'button', class: 'b quiet back', onclick: () => go('home') }, '← সব অংশ');
const edit = () => { const s = SECTIONS.find(x => x.k === view.sec), o = doc[s.k]; return h('div', {}, back(), h('h2', {}, s.name), h('p', { class: 'lead' }, o.hidden ? 'এই অংশ এখন সাইটে লুকানো আছে।' : s.about), s.fields.map(f => field(f, o, s.k))); };

const restore = async (v, content) => { change(() => { doc = complete(clone(content), base); }); await save(); draw(); toast(`ভার্সন ${num(v)} ফিরে এসেছে। সাইটে দিতে পাবলিশ চাপুন।`, 'বাতিল', undo); };
const versionPage = () => h('div', {}, back(), h('h2', {}, 'আগের ভার্সন'), h('p', { class: 'lead' }, 'যতবার পাবলিশ করেন, একটা করে ভার্সন জমা হয়। ভুল হলে আগেরটায় ফিরুন, তারপর আবার পাবলিশ করুন।'), h('div', { style: 'display:grid;gap:10px' },
  versions.map((x, i) => h('div', { class: 'ver' }, h('div', {}, h('b', {}, `ভার্সন ${num(x.v)}`), h('span', {}, when(x.at) + (x.note ? `, ${x.note}` : '')), !i && h('span', { class: 'now' }, ' এখন সাইটে আছে')), h('button', { type: 'button', class: 'b', onclick: async () => { try { const c = await store.version(x.v); if (!c) throw 0; restore(x.v, c); } catch (e) { e ? problem(e) : toast('ভার্সনটা পাওয়া যায়নি'); } } }, i ? 'এটায় ফিরুন' : 'খসড়া বাদ দিয়ে এটায় ফিরুন'))),
  h('div', { class: 'ver' }, h('div', {}, h('b', {}, 'শুরুর কনটেন্ট'), h('span', {}, 'সাইট প্রথম যেভাবে তৈরি হয়েছিল')), h('button', { type: 'button', class: 'b', onclick: () => restore(0, base) }, 'এটায় ফিরুন'))));

const setup = () => { const i = h('input', { id: 'hook', class: 'in', type: 'url', autocomplete: 'off', placeholder: 'https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/…' }); store.hook().then(v => { i.value = v; }).catch(problem);
  return h('div', {}, back(), h('h2', {}, 'সেটিংস ও লগআউট'), h('div', { class: 'f', style: 'margin-top:16px' }, h('label', { htmlFor: 'hook' }, 'Cloudflare আপডেট লিংক (Deploy Hook)'), i, h('p', { class: 'hint' }, 'এটা দিলে পাবলিশের পর Google-এর জন্য সাইটের মূল পেজও নতুন হয়। না দিলেও ভিজিটররা নতুন লেখা দেখবে।')), h('button', { type: 'button', class: 'b main', onclick: async () => { const v = i.value.trim(); if (v && !/^https:\/\/api\.cloudflare\.com\/client\/v4\/workers\/builds\/deploy_hooks\/[\w-]+$/.test(v)) return toast('এটা Cloudflare-এর Deploy Hook লিংক নয়'); try { await store.hook(v); toast('সেভ হয়েছে'); } catch (e) { problem(e); } } }, 'লিংক সেভ করুন'),
    h('p', { style: 'margin-top:36px' }, h('button', { type: 'button', class: 'b no', onclick: async () => { if (timer) await save(); await store.signOut(); doc = null; gate(); } }, 'লগআউট'))); };

/* ---------- publish ---------- */
const mistakes = () => { const m = []; if (!doc.hero.title?.trim()) m.push(['hero', 'প্রথম পর্দার হেডলাইন ফাঁকা']); if (!/^\S+@\S+\.\S+$/.test(doc.contact.email || '')) m.push(['contact', 'ইমেইল ঠিক নেই, ব্রিফ আসবে না']); doc.work.items.forEach(v => { if (!v.hidden && !youtubeId(v.url)) m.push(['work', `ভিডিও "${v.title || 'নাম নেই'}"-এর লিংক ঠিক নেই, তাই দেখাবে না`]); else if (!v.hidden && !v.title?.trim()) m.push(['work', 'একটা ভিডিওর নাম ফাঁকা']); }); doc.channels.items.forEach(v => { if (!v.hidden && !href(v.url)) m.push(['channels', `চ্যানেল "${v.name}"-এর লিংক নেই`]); }); try { renderBody(doc); } catch { m.push(['hero', 'কনটেন্টে এমন কিছু আছে যা সাইট দেখাতে পারছে না']); } return m; };
const publish = async () => {
  if (!await save()) return; const m = mistakes(), note = h('input', { id: 'pnote', class: 'in', type: 'text', maxLength: 120, placeholder: 'যেমন: নতুন ভিডিও যোগ' });
  ask({ title: store.practice ? 'অনুশীলনে পাবলিশ করবেন?' : 'সাইটে পাবলিশ করবেন?', body: h('div', { style: 'display:grid;gap:12px' }, h('p', {}, store.practice ? 'এটা অনুশীলন, আসল সাইটে কিছু যাবে না। শুধু এই ব্রাউজারে একটা ভার্সন জমা হবে।' : 'সবাই নতুন লেখা ও ছবি দেখবে। ভুল হলে আগের ভার্সনে ফিরতে পারবেন।'), m.length ? h('div', {}, h('b', {}, 'আগে একটু দেখে নিন:'), h('ul', {}, m.map(x => h('li', {}, x[1])))) : null, h('div', {}, h('label', { htmlFor: 'pnote' }, 'কী বদলালেন (না লিখলেও চলে)'), note)), yes: 'পাবলিশ করুন', act: async () => { const c = clone(doc); try { const v = await store.publish(c, note.value.trim()); published = c; versions = (await store.load()).versions; draw(); toast(`ভার্সন ${num(v)} পাবলিশ হয়েছে`); } catch (e) { problem(e); } } });
};

/* ---------- preview: the real site in a frame, fed with the draft ---------- */
let frame, seen = '', refreshTimer, phone = true;
const wide = matchMedia('(min-width:1100px)');
const at = () => view.page === 'edit' ? ({ brand: 'hero', seo: 'hero', footer: 'contact' })[view.sec] || view.sec : '';
const reload = () => { if (!frame?.isConnected || !(wide.matches || frame.closest('.see').classList.contains('open'))) return; const now = edits + at(); if (now === seen) return; seen = now; const to = new URL(document.body.dataset.site, document.baseURI).href; try { frame.contentWindow.location.replace(to); } catch { frame.src = to; } /* replace: the Back button stays with the admin */ };
const refreshSoon = (ms = 1200) => { clearTimeout(refreshTimer); refreshTimer = setTimeout(reload, ms); };
addEventListener('message', e => { if (e.source === frame?.contentWindow && e.origin === self.origin && e.data?.type === 'mazahar-ready') frame.contentWindow.postMessage({ type: 'mazahar-content', content: clone(doc), at: at() }, self.origin === 'null' ? '*' : self.origin); });
wide.addEventListener('change', () => reload());
const seePane = () => { frame = h('iframe', { name: 'mazahar-preview', title: 'সাইটের প্রিভিউ', class: phone ? 'phone' : '' }); const size = b => { phone = b; frame.className = b ? 'phone' : ''; }; return h('div', { class: 'see', id: 'see' }, h('div', { class: 'bar2' }, h('span', {}, 'প্রিভিউ, এখনো পাবলিশ হয়নি'), sq('phone', 'ফোনের মাপ', () => size(true)), sq('wide', 'বড় মাপ', () => size(false)), sq('x', 'প্রিভিউ বন্ধ', () => { document.getElementById('see').classList.remove('open'); document.getElementById('look')?.focus(); }, { class: 'sq shut' })), h('div', { class: 'hold' }, frame)); };

/* ---------- frame of the app ---------- */
function shell() {
  ui.replaceChildren(h('div', { class: 'app' }, h('div', { class: 'pane' },
    h('header', { class: 'top' }, h('h1', {}, 'সাইট এডমিন'), h('span', { class: 'state', id: 'state', role: 'status' }), sq('undo', 'শেষ বদল ফেরান', undo, { id: 'undo' }), sq('clock', 'আগের ভার্সন', () => go('versions'))),
    store.practice && h('p', { class: 'note', id: 'practice' }, 'এটা অনুশীলন। যা বদলাবেন শুধু এই ব্রাউজারে থাকবে, আসল সাইটে যাবে না।'),
    h('main', { class: 'work', id: 'work' }), h('div', { class: 'bar' }, h('button', { type: 'button', class: 'b', id: 'look', onclick: () => { document.getElementById('see').classList.add('open'); seen = ''; reload(); }, hidden: false }, 'প্রিভিউ দেখুন'), h('button', { type: 'button', class: 'b main', id: 'publish', onclick: publish }))), seePane()));
}
function draw() {
  if (!document.getElementById('work')) shell();
  const pane = document.querySelector('.pane'), y = pane.scrollTop, wy = scrollY;
  document.getElementById('work').replaceChildren(({ home, edit, versions: versionPage, setup })[view.page]());
  pane.scrollTop = y; scrollTo(0, wy); drawState();
}
function gate(msg = '') {
  const email = h('input', { id: 'email', class: 'in', type: 'email', autocomplete: 'username', required: true }), pass = h('input', { id: 'password', class: 'in', type: 'password', autocomplete: 'current-password', required: true }), err = h('p', { class: 'err', role: 'alert' }, msg), b = h('button', { class: 'b main' }, 'লগইন');
  ui.replaceChildren(h('main', { class: 'gate' }, h('form', { onsubmit: async e => { e.preventDefault(); b.disabled = true; err.textContent = ''; try { await store.signIn(email.value.trim(), pass.value); pass.value = ''; if (doc && saveState === 'bad') { shell(); draw(); save(); } else await start(); } catch (x) { err.textContent = x.notAdmin ? 'এই একাউন্টের এডমিন অনুমতি নেই।' : x.status === 400 ? 'ইমেইল বা পাসওয়ার্ড মেলেনি।' : x.status === 429 ? 'অনেকবার চেষ্টা হয়েছে। একটু পরে আবার করুন।' : 'ডেটাবেস পাওয়া যাচ্ছে না। ইন্টারনেট দেখুন, অথবা Supabase প্রজেক্ট বন্ধ আছে কি না দেখুন।'; } b.disabled = false; } }, h('h1', {}, 'সাইট এডমিন'), h('p', {}, 'শুধু সাইটের মালিকের জন্য।'), h('div', {}, h('label', { htmlFor: 'email' }, 'ইমেইল'), email), h('div', {}, h('label', { htmlFor: 'password' }, 'পাসওয়ার্ড'), pass), err, b)));
}
async function start() {
  base ||= await fetch(new URL('content/site.json', document.baseURI)).then(r => { if (!r.ok) throw new Error('site.json'); return r.json(); });
  const got = await store.load(); versions = got.versions; const last = versions[0] ? complete(await store.version(versions[0].v), base) : clone(base);
  doc = got.draft ? complete(got.draft, base) : clone(last); published = last; edits++; past = []; saveState = 'ok'; seen = '';
  fromHash(); shell(); draw(); reload();
  if (!await store.keeps()) document.getElementById('practice').textContent = 'এটা অনুশীলন। এই ব্রাউজার কিছু জমা রাখতে দিচ্ছে না, পেজ বন্ধ করলে বদলগুলো থাকবে না।';
}
const stuck = () => ui.replaceChildren(h('main', { class: 'gate' }, h('form', { onsubmit: e => { e.preventDefault(); boot(); } }, h('h1', {}, 'এডমিন খোলা গেল না'), h('p', {}, 'ইন্টারনেট বা ডেটাবেস পাওয়া যাচ্ছে না। আপনার সাইট এতে বন্ধ হয় না, শেষ পাবলিশ করা লেখা দেখায়।'), h('button', { class: 'b main' }, 'আবার চেষ্টা'))));
async function boot() { try { if (await store.signedIn()) await start(); else gate(); } catch (e) { console.warn(e); e?.status === 401 ? gate() : stuck(); } }
boot();
