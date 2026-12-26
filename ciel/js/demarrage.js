// Lance l'application, ou dit clairement pourquoi elle ne peut pas démarrer.
const c = document.getElementById('charge');
const rate = (t) => { c.replaceChildren(t); };
const gl = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (!gl) rate('Ce navigateur ne sait pas afficher la 3D. Mets-le à jour, ou essaie avec un autre.');
else import('./app.js').then((m) => m.demarrer()).catch((e) => { console.error(e); rate(navigator.onLine ? 'Le ciel n’a pas pu se charger. Recharge la page.' : 'Pas de connexion. La première ouverture en demande une ; ensuite, tout marche sans réseau.'); });
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
