// Fabrique les images de l'écran « Espace » à partir des vraies scènes. Usage : node outils/vues.mjs <adresse du site en local> <dossier de sortie>
import { chromium } from 'playwright';
const [, , url, sortie] = process.argv, b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: 720, height: 380 }, deviceScaleFactor: 1, locale: 'fr-FR', timezoneId: 'Europe/Paris' }), p = await c.newPage();
await p.addInitScript(() => { localStorage.setItem('ciel:reglages', JSON.stringify({ entree: 1, enLigne: 0 })); }); await p.goto(url); await p.waitForFunction(() => window.V?.disques); await p.addStyleTag({ content: '.sceneHaut,.sceneBas,.noms{display:none!important}' }); await p.waitForTimeout(1500);
const vue = async (nom, f, t = 3500) => { await p.evaluate(f); await p.waitForTimeout(t); await p.screenshot({ path: `${sortie}/${nom}.png` }); };
await vue('e0', async () => { const m = await import('/js/espace.js'), s = m.systeme(); s.v.dist = 8.2; s.v.lat = 27; s.vise = 0; });
await vue('e1', async () => { const m = await import('/js/espace.js'), s = m.planete('Moon'); setTimeout(() => { s.v.dist = 2.5; s.v.cible = [0, 0, 0]; }, 1700); });
await vue('e2', async () => { const m = await import('/js/espace.js'); window.s = m.tailles(8.4); });
await vue('e3', async () => { const m = await import('/js/espace.js'), t = m.planete('Earth'); t.nommer('Terre'); setTimeout(() => { t.v.dist = 3.05; }, 1700); });
await b.close();
