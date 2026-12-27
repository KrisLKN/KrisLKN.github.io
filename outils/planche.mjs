// Planche contact du film : une image par instant, et des contrôles sur chacune.
// node outils/planche.mjs [--plans 01-1,03-7] [--instants .3,.6,.95] [--taille 390x844] [--sortie planche]
// Sort en erreur (code 1) si un contrôle échoue. Demande playwright et un navigateur Chromium.
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url)), racine = process.env.APERCU || path.join(ici, '..', 'site');
const lire = (nom, defaut) => { const i = process.argv.indexOf('--' + nom); return i > 0 ? process.argv[i + 1] : defaut; };
const [L, H] = lire('taille', '390x844').split('x').map(Number), instants = lire('instants', '.35,.6,.95').split(',').map(Number), sortie = lire('sortie', 'planche'), choix = lire('plans', '');
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' };
const serveur = http.createServer((q, r) => { let p = path.join(racine, decodeURI(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise((ok) => serveur.listen(0, ok)); const port = serveur.address().port;
const nav = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await nav.newContext({ viewport: { width: L, height: H }, locale: 'fr-FR' })).newPage(), soucis = [];
page.on('pageerror', (e) => soucis.push('erreur : ' + e.message)); page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) soucis.push('fichier absent : ' + r.url()); });
await page.goto(`http://localhost:${port}/`); await page.waitForFunction(() => globalThis.film && document.body.classList.contains('pret'), null, { timeout: 120000 });
await page.evaluate(async () => { await film.aller('film'); film.etat.fige = true; film.lire(false); for (let i = 0; i < 80; i++) film.Explorer.viseCadre(film.M.W > 900 ? .16 : 0, 0, .1); });
const plans = await page.evaluate(() => film.plans.map((p) => p.id)), voulus = choix ? choix.split(',') : plans; fs.mkdirSync(sortie, { recursive: true });
const vus = [];
for (const id of voulus) {
  const noms = new Set(); let attendus = 0;
  for (const part of instants) for (const langue of part === instants[1] ? ['fr', 'en'] : ['fr']) {
    const m = await page.evaluate(async ([id, part, langue]) => {
      const p = film.plans.find((x) => x.id === id), i = film.plans.indexOf(p); if (film.etat.langue !== langue) document.querySelector('#langue').click(); film.etat.t = p.debut + p.duree * part; await film.precharger(i); film.M.U.uT.value = film.etat.t; film.dessiner(); await document.fonts.ready; film.dessiner();
      const boite = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
      const lieux = [...document.querySelectorAll('.lieu')].filter((x) => !x.hidden && +x.style.opacity > .85).map((x) => { const r = x.lastChild.getBoundingClientRect(); return { nom: x.lastChild.textContent, r: [r.left, r.top, r.right, r.bottom].map(Math.round) }; });
      return { rates: [...film.M.cache].filter(([, e]) => e.rate).map(([n]) => n), phrase: boite('#phrase'), date: boite('#date'), barre: boite('#barre'), large: document.querySelector('#phrase').scrollWidth > document.querySelector('#phrase').clientWidth + 1, lieux, attendus: p.lieux?.length || 0, encre: getComputedStyle(document.body).color };
    }, [id, part, langue]);
    attendus = m.attendus; const ou = `${id} à ${part} (${langue})`; m.rates.forEach((n) => soucis.push(`${ou} : image illisible, ${n}`));
    if (m.phrase[2] > L || m.phrase[0] < 0 || m.large) soucis.push(`${ou} : la phrase sort de l'écran`); if (m.phrase[3] > m.barre[1] + 1) soucis.push(`${ou} : la phrase touche la frise`); if (m.date[2] > L) soucis.push(`${ou} : la date sort de l'écran`);
    m.lieux.forEach((a, i) => { noms.add(a.nom); if (a.r[0] < 0 || a.r[2] > L) soucis.push(`${ou} : « ${a.nom} » sort de l'écran`); m.lieux.slice(i + 1).forEach((b) => { if (a.r[0] < b.r[2] && b.r[0] < a.r[2] && a.r[1] < b.r[3] && b.r[1] < a.r[3]) soucis.push(`${ou} : « ${a.nom} » et « ${b.nom} » se chevauchent`); }); });
    // Contraste : on photographie sans le texte, puis on compare l'encre au fond, au pire endroit
    await page.addStyleTag({ content: '.sans-texte #legende, .sans-texte .lieu { visibility: hidden }' }).catch(() => {}); await page.evaluate(() => document.body.classList.add('sans-texte')); const nu = (await page.screenshot({ type: 'png' })).toString('base64'); await page.evaluate(() => document.body.classList.remove('sans-texte'));
    const c = await page.evaluate(async ([nu, zones, encre]) => { const im = new Image(); im.src = 'data:image/png;base64,' + nu; await im.decode(); const k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const x = k.getContext('2d'); x.drawImage(im, 0, 0); const lum = (r, g, b) => { const f = (v) => ((v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); }; const e = lum(...encre.match(/[\d.]+/g).map(Number)); return zones.map(([a, b, c, d]) => { const w = Math.max(1, Math.min(im.width, c) - Math.max(0, a)), h = Math.max(1, d - b), q = x.getImageData(Math.max(0, a), b, w, h).data, l = []; for (let i = 0; i < q.length; i += 28) l.push(lum(q[i], q[i + 1], q[i + 2])); l.sort((u, v) => u - v); const pire = e > .4 ? l[Math.floor(l.length * .97)] : l[Math.floor(l.length * .03)]; return +((Math.max(e, pire) + .05) / (Math.min(e, pire) + .05)).toFixed(2); }); }, [nu, [m.phrase, m.date], m.encre]);
    if (c[0] < 4.5) soucis.push(`${ou} : contraste de la phrase ${c[0]}, il faut 4,5`); if (c[1] < 3) soucis.push(`${ou} : contraste de la date ${c[1]}, il faut 3`);
    if (langue === 'fr') { const f = `${id}_${part}.jpg`; await page.screenshot({ path: path.join(sortie, f), type: 'jpeg', quality: 78 }); vus.push([id, part, f, c[0]]); }
  }
  if (attendus && !noms.size) soucis.push(`${id} : aucun de ses lieux n'est montré`);
}
const col = instants.length * 4, page2 = await (await nav.newContext({ viewport: { width: 1800, height: 900 } })).newPage(), img = (f) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(sortie, f)).toString('base64');
await page2.setContent(`<style>body{margin:0;background:#222;color:#fff;font:12px sans-serif;display:grid;grid-template-columns:repeat(${col},1fr);gap:4px;padding:4px}img{width:100%;display:block}</style>` + vus.map(([id, p, f, c]) => `<div><img src="${img(f)}">${id} · ${p} · ${c}</div>`).join('')); await page2.screenshot({ path: path.join(sortie, 'planche.jpg'), type: 'jpeg', quality: 82, fullPage: true });
await nav.close(); serveur.close(); fs.writeFileSync(path.join(sortie, 'soucis.txt'), soucis.join('\n'));
console.log(`${voulus.length} plans, ${vus.length} images, ${soucis.length} souci(s)`); soucis.forEach((s) => console.log(' -', s)); process.exit(soucis.length ? 1 : 0);
