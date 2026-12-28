/* node build.mjs — writes index.html with the content inside it, so search engines and first paint need no database.
   It asks the database for the latest published content. If that fails it uses content/site.json, and never fails the build. */
import fs from 'node:fs';
import { renderBody, renderHead, complete } from './assets/render.js';
import { CONFIG } from './assets/config.js';
const at = f => new URL(f, import.meta.url), read = f => fs.readFileSync(at(f), 'utf8');
const base = JSON.parse(read('content/site.json'));
let content = base, v = 0, from = 'content/site.json';
if (CONFIG.url) try {
  const r = await fetch(CONFIG.url + '/rest/v1/rpc/get_site', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { apikey: CONFIG.key, 'content-type': 'application/json' }, body: '{"known":0}' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const row = await r.json(); if (row?.content) { content = complete(row.content, base); v = +row.v; from = 'published version ' + v; }
} catch (e) { console.warn('Database not used: ' + e.message); }
const page = c => read('template.html').replace('data-v="0"', () => `data-v="${v}"`).replace('<!--head-->', () => renderHead(c)).replace('<!--body-->', () => renderBody(c));
let html; try { html = page(content); } catch (e) { console.warn('Published content could not be drawn: ' + e.message); v = 0; from = 'content/site.json'; html = page(base); }
fs.writeFileSync(at('index.html'), html);
console.log('index.html written from ' + from);
