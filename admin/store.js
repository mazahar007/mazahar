/* Two places to keep content, with the same functions:
   sampleStore keeps it in this browser (practice), liveStore keeps it in Supabase. */
import { CONFIG } from '../assets/config.js';
const asData = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

export function sampleStore() {
  const mem = new Map(); let db = null;
  const open = new Promise(ok => { try { const q = indexedDB.open('mazahar-admin-practice', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(db = q.result); q.onerror = () => ok(null); } catch { ok(null); } });
  const tx = (mode, f) => open.then(d => d ? new Promise((ok, no) => { const t = d.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }) : null);
  const get = k => open.then(d => d ? tx('readonly', s => s.get(k)) : structuredClone(mem.get(k)));
  const put = (k, v) => open.then(d => d ? tx('readwrite', s => s.put(v, k)) : void mem.set(k, structuredClone(v)));
  return {
    practice: true,
    keeps: () => open.then(d => !!d),
    signedIn: async () => true,
    load: async () => ({ draft: await get('draft') || null, versions: await get('versions') || [] }),
    saveDraft: c => put('draft', c),
    publish: async (content, note) => { const vs = await get('versions') || [], v = (vs[0]?.v || 0) + 1; await put('v' + v, content); await put('versions', [{ v, at: new Date().toISOString(), note }, ...vs]); return v; },
    version: v => get('v' + v),
    upload: async blob => { if (blob.size > 12e6) throw new Error('অনুশীলনে ফাইল 12 MB-এর মধ্যে হতে হবে'); return asData(blob); },
    reset: async () => { mem.clear(); await tx('readwrite', s => s.clear()); }
  };
}

export function liveStore() {
  const KEY = 'mazahar-admin-session'; let ses = null, rev = 0;
  try { ses = JSON.parse(localStorage.getItem(KEY)); } catch {}
  const keep = s => { ses = s && { access: s.access_token, refresh: s.refresh_token, until: Date.now() + (s.expires_in - 60) * 1000 }; try { ses ? localStorage.setItem(KEY, JSON.stringify(ses)) : localStorage.removeItem(KEY); } catch {} };
  const fail = async r => { let m = ''; try { const j = await r.json(); m = j.message || j.msg || j.error_description || j.error || ''; } catch {} const e = new Error(m || 'HTTP ' + r.status); e.status = r.status; return e; };
  const auth = async (grant, body) => { const r = await fetch(`${CONFIG.url}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: CONFIG.key, 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw await fail(r); keep(await r.json()); };
  let renewing = null;
  const token = async () => { if (!ses) { const e = new Error('signed out'); e.status = 401; throw e; } if (Date.now() > ses.until) { renewing ||= auth('refresh_token', { refresh_token: ses.refresh }).catch(e => { if (e.status) keep(null); throw e; }).finally(() => { renewing = null; }); await renewing; } return ses.access; };
  const call = async (path, o = {}) => { const r = await fetch(CONFIG.url + path, { ...o, headers: { apikey: CONFIG.key, authorization: 'Bearer ' + await token(), ...(o.body && !(o.body instanceof Blob) ? { 'content-type': 'application/json' } : {}), ...o.headers } }); if (!r.ok) throw await fail(r); const t = await r.text(); return t ? JSON.parse(t) : null; };
  return {
    practice: false, keeps: async () => true,
    signedIn: async () => { if (!ses) return false; try { return await call('/rest/v1/rpc/is_admin', { method: 'POST', body: '{}' }) === true; } catch (e) { if (e.status) return false; throw e; } },
    signIn: async (email, password) => { await auth('password', { email, password }); if (await call('/rest/v1/rpc/is_admin', { method: 'POST', body: '{}' }) !== true) { keep(null); const e = new Error('not admin'); e.notAdmin = true; throw e; } },
    signOut: async () => { try { await call('/auth/v1/logout', { method: 'POST' }); } catch {} keep(null); },
    load: async () => { const [d, versions] = await Promise.all([call('/rest/v1/site_draft?id=eq.1&select=content,rev'), call('/rest/v1/site_versions?select=v:id,at:created_at,note&order=id.desc&limit=50')]); rev = d[0]?.rev ?? 0; return { draft: d[0]?.content || null, versions }; },
    saveDraft: async content => { const rows = await call(`/rest/v1/site_draft?id=eq.1&rev=eq.${rev}&select=rev`, { method: 'PATCH', headers: { prefer: 'return=representation' }, body: JSON.stringify({ content, rev: rev + 1 }) }); if (!rows.length) { const e = new Error('changed elsewhere'); e.conflict = true; throw e; } rev = rows[0].rev; },
    publish: async (content, note) => {
      const rows = await call('/rest/v1/site_versions?select=v:id', { method: 'POST', headers: { prefer: 'return=representation' }, body: JSON.stringify({ content, note: note || null }) });
      try { const h = (await call('/rest/v1/site_private?id=eq.1&select=deploy_hook'))[0]?.deploy_hook; if (h) await fetch(h, { method: 'POST', mode: 'no-cors' }); } catch { /* visitors still get the new version from the database */ }
      return rows[0].v;
    },
    version: async v => (await call(`/rest/v1/site_versions?id=eq.${+v}&select=content`))[0]?.content,
    upload: async (blob, name) => { const ext = ({ 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'video/mp4': 'mp4', 'video/webm': 'webm', 'audio/mpeg': 'mp3', 'audio/wav': 'wav' })[blob.type]; if (!ext) throw new Error('এই ধরনের ফাইল নেওয়া যায় না'); const path = `${Date.now()}-${(name || 'file').toLowerCase().replace(/\.[^.]*$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'file'}.${ext}`; await call(`/storage/v1/object/${CONFIG.bucket}/${path}`, { method: 'POST', headers: { 'content-type': blob.type, 'cache-control': 'max-age=31536000' }, body: blob }); return `${CONFIG.url}/storage/v1/object/public/${CONFIG.bucket}/${path}`; },
    hook: async v => { if (v === undefined) return (await call('/rest/v1/site_private?id=eq.1&select=deploy_hook'))[0]?.deploy_hook || ''; await call('/rest/v1/site_private?id=eq.1', { method: 'PATCH', body: JSON.stringify({ deploy_hook: v || null }) }); }
  };
}
