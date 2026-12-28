/* Before the page starts: is there newer published content than the HTML holds?
   The database gets a short time to answer. If it is slow, paused or gone, the page stays as shipped. */
import { CONFIG } from './config.js';
import { renderBody, complete } from './render.js';

const root = document.documentElement, KEY = 'mazahar-live', baked = +(root.dataset.v || 0), WAIT = 1500;
const claude = /(^|\.)(claude\.ai|claudeusercontent\.com|anthropic\.com)$/.test(location.hostname);
/* this host blocks players from other sites, so videos open on YouTube there */
export const canEmbed = /^https?:$/.test(location.protocol) && !claude && location.origin !== 'null';

const shipped = () => fetch(new URL('../content/site.json', import.meta.url)).then(r => r.json()).catch(() => null);
const show = (content, base) => {
  const c = complete(content, base), html = renderBody(c); // if this throws, nothing on the page has changed yet
  document.getElementById('app').innerHTML = html;
  if (c.seo?.title) document.title = c.seo.title;
  const d = document.querySelector('meta[name=description]'); if (d && c.seo?.description) d.content = c.seo.description;
};
const saved = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v > baked && s.content ? s : null; } catch { return null; } };

/* the admin's own preview frame: content comes from the admin page around it, never from another site */
const preview = () => new Promise(done => {
  const stop = setTimeout(done, 6000);
  addEventListener('message', async function got(e) {
    if (e.source !== parent || e.origin !== location.origin || e.data?.type !== 'mazahar-content') return;
    removeEventListener('message', got); clearTimeout(stop);
    try { show(e.data.content, await shipped()); } catch (err) { console.warn('Preview content could not be shown', err); }
    done();
    const at = e.data.at; if (at) requestAnimationFrame(() => document.getElementById(at)?.scrollIntoView({ behavior: 'instant' }));
  });
  parent.postMessage({ type: 'mazahar-ready' }, location.origin === 'null' ? '*' : location.origin);
});

const live = async () => {
  let next = saved();
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), WAIT);
  try {
    const r = await fetch(CONFIG.url + '/rest/v1/rpc/get_site', { method: 'POST', signal: stop.signal, headers: { apikey: CONFIG.key, 'content-type': 'application/json' }, body: JSON.stringify({ known: next?.v || baked }) });
    if (r.ok) { const row = await r.json(); if (row?.content && row.v !== baked) { next = row; try { localStorage.setItem(KEY, JSON.stringify({ v: row.v, content: row.content })); } catch {} } }
  } catch { /* unreachable or slow: go on with what we have */ }
  clearTimeout(timer);
  if (next) try { show(next.content, await shipped()); } catch (err) { console.warn('Newer content could not be shown', err); }
};

export const ready = window.name === 'mazahar-preview' && parent !== window ? preview() : CONFIG.url ? live() : Promise.resolve();
