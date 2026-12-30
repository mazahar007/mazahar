/* node build.mjs — makes dist/, the only folder that goes online.
   index.html is written with the content inside it, so search engines and first paint need no database.
   It asks the database for the latest published content. If that fails it uses content/site.json, and never fails the build. */
import fs from 'node:fs';
import { renderBody, renderHead, complete } from './assets/render.js';
import { CONFIG } from './assets/config.js';
const LIVE_BRANCH = 'main'; // other branches are test copies and stay out of Google
const PUBLIC = ['assets', 'admin', 'content', 'admin.html', '404.html', 'og-image.jpg', '_headers'];
const at = f => new URL(f, import.meta.url), read = f => fs.readFileSync(at(f), 'utf8');
const base = JSON.parse(read('content/site.json')), env = process.env;
const site = String(env.SITE_URL || CONFIG.site || '').trim().replace(/\/*$/, '');
let content = base, v = 0, from = 'content/site.json';
if (CONFIG.url) try {
  const r = await fetch(CONFIG.url + '/rest/v1/rpc/get_site', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { apikey: CONFIG.key, 'content-type': 'application/json' }, body: '{"known":0}' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const row = await r.json(); if (row?.content) { content = complete(row.content, base); v = +row.v; from = 'published version ' + v; }
} catch (e) { console.warn('Database not used: ' + e.message); }
const page = c => { const d = { ...c, seo: { ...c.seo, url: /^https:\/\/[^/]+$/.test(site) ? site + '/' : '' } }; return read('template.html').replace('data-v="0"', () => `data-v="${v}"`).replace('<!--head-->', () => renderHead(d)).replace('<!--body-->', () => renderBody(d)); };
let html; try { html = page(content); } catch (e) { console.warn('Published content could not be drawn: ' + e.message); v = 0; from = 'content/site.json'; html = page(base); }
for (const f of PUBLIC) fs.cpSync(at(f), at('dist/' + f), { recursive: true, force: true });
const branch = env.WORKERS_CI_BRANCH || env.VERCEL_GIT_COMMIT_REF || LIVE_BRANCH;
if (branch !== LIVE_BRANCH) fs.appendFileSync(at('dist/_headers'), '\n# test copy\n/*\n  X-Robots-Tag: noindex\n');
fs.writeFileSync(at('dist/index.html'), html);
fs.writeFileSync(at('index.html'), html); // the same page, for opening this folder without a build
console.log(`dist/ written from ${from}, address ${site || 'not set'}, branch ${branch}`);
