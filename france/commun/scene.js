// La scène 3D partagée par les cinq projets : rendu, lumière, caméra, gestes, étiquettes et photo.
import * as T from './three.js';

export const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const borner = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mixer = (a, b, k) => a + (b - a) * k;
export const adoucir = (t) => t * t * (3 - 2 * t);
/** Rapproche une valeur de son but, au même rythme quelle que soit la vitesse d'affichage. */
export const glisser = (a, b, vitesse, dt) => (calme || Math.abs(b - a) < 1e-5 ? b : a + (b - a) * (1 - Math.exp(-vitesse * dt)));
/** Hasard reproductible : une forme est la même à chaque visite. */
export const graine = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/** Taille de l'écran, place prise par les textes et les boutons sur chaque bord, et finesse du dessin en 3D. */
export const ecran = { largeur: 1, hauteur: 1, haut: 0, bas: 0, gauche: 0, densite: 1, finesse: 1, menage: true };
const tailler = () => { rendu.setPixelRatio(ecran.densite * ecran.finesse); rendu.setSize(ecran.largeur, ecran.hauteur, false); };
export const scene = new T.Scene();
export const camera = new T.PerspectiveCamera(40, 1, 0.01, 60);

let rendu = null, toile = null, plume = null;
const theme = { encre: '#ffffff', halo: 'rgba(8, 7, 16, .86)', police: 'Geist, Inter, system-ui, sans-serif', fond: '#000000' };

/** Prépare le rendu. fond : couleur derrière la 3D (le CSS peut aussi s'en charger) ; ombres : de vraies ombres portées. */
export function ouvrir(vue, noms, { champ = 40, encre, halo, police, fond, ombres = false, teintes = 'neutre' } = {}) {
  Object.assign(theme, Object.fromEntries(Object.entries({ encre, halo, police, fond }).filter(([, v]) => v)));
  rendu = new T.WebGLRenderer({ canvas: vue, antialias: true, alpha: true, powerPreference: 'high-performance' });
  rendu.toneMapping = teintes === 'neutre' ? T.NeutralToneMapping : T.NoToneMapping; if (fond) rendu.setClearColor(new T.Color(fond), 1); else rendu.setClearColor(0x000000, 0);
  if (ombres) { rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFShadowMap; rendu.shadowMap.autoUpdate = false; }
  camera.fov = champ; toile = noms; plume = noms.getContext('2d');
}

/** La lumière d'un studio : un soleil qui porte des ombres, et un décor flou qui se reflète dans les objets brillants. */
export function eclairer({ soleil = [3, 5, 4], force = 2.4, ambiance = 0.6, couleur = 0xffffff, etendue = 1.6, flou = 5, taille = 2048, ombre = 1, rebond = 0, sous = 0xffffff } = {}) {
  const l = new T.DirectionalLight(couleur, force); l.position.set(...soleil); l.castShadow = true; l.shadow.mapSize.set(taille, taille); l.shadow.radius = flou; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.012; l.shadow.intensity = ombre; if (rebond) scene.add(new T.HemisphereLight(0xffffff, sous, rebond));
  Object.assign(l.shadow.camera, { left: -etendue, right: etendue, top: etendue, bottom: -etendue, near: 0.1, far: 20 }); scene.add(l, l.target);
  const p = new T.PMREMGenerator(rendu); scene.environment = p.fromScene(new T.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = ambiance; p.dispose(); return l;
}
/** Un sol invisible qui ne montre que les ombres. */
export function sol(y = 0, opacite = 0.22, couleur = 0x000000) { const m = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: opacite, color: couleur })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; return m; }

export function mesurer({ largeur, hauteur, haut, bas, gauche }) {
  Object.assign(ecran, { largeur, hauteur, haut, bas, gauche }); if (!rendu) return;
  const densite = Math.min(devicePixelRatio || 1, 2), l = Math.round(largeur * densite), h = Math.round(hauteur * densite);
  if (toile.width !== l || toile.height !== h) { ecran.densite = densite; tailler(); toile.width = l; toile.height = h; }
}

/* ---------- Caméra ----------
   Un cadre dit ce qu'il faut voir : un centre, une demi-largeur, une demi-hauteur et un angle.
   La caméra recule juste assez pour que ce cadre tienne entre les textes. */
const cadre = () => ({ x: 0, y: 0, z: 0, largeur: 1.3, hauteur: 1, az: 0, el: 0.6, zoom: 1 });
const actuel = cadre(), but = cadre();
export const limites = { elMin: -0.3, elMax: 1.5, azMin: -Infinity, azMax: Infinity, zoomMin: 0.25, zoomMax: 2.2 };
/** tourne : tour lent et continu ; balance : léger va-et-vient, jusqu'au premier geste. */
export const mouvement = { tourne: 0, balance: 0, repos: 0, doigts: 0, pris: false };
let phase = 0, ecartBalance = 0;

export function cadrer(c, tout_de_suite = false) {
  if (c.az !== undefined) { const tour = 2 * Math.PI; but.az = c.az + tour * Math.round((actuel.az - c.az) / tour); }
  for (const k of ['x', 'y', 'z', 'largeur', 'hauteur', 'el']) if (c[k] !== undefined) but[k] = c[k];
  if (c.zoom !== null) but.zoom = c.zoom ?? 1;
  if (c.az !== undefined) { mouvement.pris = false; phase = 0; }
  if (tout_de_suite) Object.assign(actuel, but);
}
/** Déplace le centre du regard sans toucher à l'angle ni au zoom choisis au doigt. */
export const suivre = (c) => { for (const k in c) but[k] = c[k]; };
export const regard = () => ({ ...actuel });
export const tourner_vers = (az) => { const tour = 2 * Math.PI; but.az = az + tour * Math.round((but.az - az) / tour); };

function placer(dt) {
  if (!mouvement.doigts) { mouvement.repos += dt; if (mouvement.tourne && mouvement.repos > 1.5 && !calme) but.az += mouvement.tourne * dt; }
  if (!mouvement.pris) phase += dt; ecartBalance = glisser(ecartBalance, mouvement.pris || calme ? 0 : mouvement.balance * Math.sin(phase * 0.42), 3, dt);
  for (const k in but) actuel[k] = glisser(actuel[k], but[k], k === 'az' || k === 'el' ? 6 : 3.4, dt);
  const t = Math.tan((camera.fov * Math.PI) / 360), H = ecran.hauteur;
  const libreL = Math.max(0.2, (ecran.largeur - ecran.gauche) / H), libreH = Math.max(0.2, (H - ecran.haut - ecran.bas) / H);
  const d = Math.max(actuel.largeur / (t * libreL), actuel.hauteur / (t * libreH)) * actuel.zoom, c = Math.cos(actuel.el), az = actuel.az + ecartBalance;
  camera.position.set(actuel.x + Math.sin(az) * c * d, actuel.y + Math.sin(actuel.el) * d, actuel.z + Math.cos(az) * c * d);
  camera.aspect = ecran.largeur / H; camera.near = Math.max(0.01, d * 0.02); camera.far = d + 14;
  camera.lookAt(actuel.x, actuel.y, actuel.z);
  camera.setViewOffset(ecran.largeur, H, -ecran.gauche / 2, (ecran.bas - ecran.haut) / 2, ecran.largeur, H);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

/* ---------- Gestes : tourner, zoomer, toucher ---------- */
export function gestes(zone, { toucher, bouger }) {
  const doigts = new Map(); let ecart = 0, chemin = 0;
  const tourner = (dx, dy) => { if (!mouvement.pris) { but.az += ecartBalance; actuel.az += ecartBalance; ecartBalance = 0; mouvement.pris = true; } but.az = borner(but.az - (dx / Math.min(ecran.largeur, 700)) * 3.2, limites.azMin, limites.azMax); but.el = borner(but.el + (dy / 420) * 1.4, limites.elMin, limites.elMax); mouvement.repos = 0; reveiller(); };
  const zoomer = (k) => { but.zoom = borner(but.zoom * k, limites.zoomMin, limites.zoomMax); mouvement.repos = 0; reveiller(); };
  zone.addEventListener('pointerdown', (e) => { zone.setPointerCapture(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]); mouvement.doigts = doigts.size; ecart = 0; if (doigts.size === 1) chemin = 0; bouger?.(); reveiller(); });
  zone.addEventListener('pointermove', (e) => {
    const d = doigts.get(e.pointerId); if (!d) return;
    const dx = e.clientX - d[0], dy = e.clientY - d[1]; doigts.set(e.pointerId, [e.clientX, e.clientY]);
    if (doigts.size === 2) { const [a, b] = [...doigts.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) zoomer(ecart / l); ecart = l; chemin = 99; return; }
    chemin += Math.abs(dx) + Math.abs(dy); tourner(dx, dy);
  });
  const fin = (e) => { const d = doigts.get(e.pointerId); doigts.delete(e.pointerId); mouvement.doigts = doigts.size; ecart = 0; if (d && e.type === 'pointerup' && chemin < 9) { const b = zone.getBoundingClientRect(); toucher(e.clientX - b.left, e.clientY - b.top); } };
  zone.addEventListener('pointerup', fin); zone.addEventListener('pointercancel', fin);
  zone.addEventListener('wheel', (e) => { e.preventDefault(); zoomer(Math.exp(e.deltaY * 0.0011)); }, { passive: false });
  zone.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (k) { e.preventDefault(); tourner(...k); } else if (e.key === '+' || e.key === '-') zoomer(e.key === '+' ? 0.85 : 1.18); });
}

/* ---------- Étiquettes : du texte net, jamais l'un sur l'autre ---------- */
const v = new T.Vector3();
/** Position à l'écran d'un point de la scène, ou null s'il est derrière la caméra. */
export function projeter(p) { v.copy(p).project(camera); return v.z > 1 || v.z < -1 ? null : { x: ((v.x + 1) * ecran.largeur) / 2, y: ((1 - v.y) * ecran.hauteur) / 2, z: v.z }; }
/** Ce que le doigt désigne dans la scène. */
export function rayon(x, y) { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2((x / ecran.largeur) * 2 - 1, 1 - (y / ecran.hauteur) * 2), camera); return r; }

let pris = [];
function debuter() {
  const { largeur: L, hauteur: H, haut, bas, gauche, densite } = ecran;
  plume.setTransform(densite, 0, 0, densite, 0, 0); plume.clearRect(0, 0, L, H); plume.textBaseline = 'middle'; plume.lineJoin = 'round';
  pris = gauche ? [[0, 0, gauche, H], [0, 0, L, haut]] : [[0, 0, L, haut], [0, H - bas, L, H]];
}
/**
 * Écrit un texte s'il y a la place. Renvoie vrai s'il est écrit.
 * ancre : 'milieu', 'gauche' ou 'droite' ; force : écrit même s'il touche un autre texte ; serre : largeur maximale.
 */
export function ecrire(texte, x, y, { taille = 14, gras = 600, couleur = theme.encre, ancre = 'milieu', force = false, contour = theme.halo, epais = 3.4, serre = 0, opacite = 1, marge = 3 } = {}) {
  plume.font = `${gras} ${taille}px ${theme.police}`;
  const l = plume.measureText(texte).width; if (serre && l > serre) return false;
  const g = ancre === 'milieu' ? x - l / 2 : ancre === 'gauche' ? x : x - l, boite = [g - marge, y - taille * 0.62, g + l + marge, y + taille * 0.62];
  if (boite[0] < 3 || boite[2] > ecran.largeur - 3 || boite[1] < 3 || boite[3] > ecran.hauteur - 3) return false;
  const touche = (b) => boite[2] > b[0] && boite[0] < b[2] && boite[3] > b[1] && boite[1] < b[3];
  if (force ? pris.slice(0, 2).some(touche) : pris.some(touche)) return false;
  pris.push(boite); plume.globalAlpha = opacite; plume.textAlign = 'left';
  if (contour) { plume.lineWidth = epais; plume.strokeStyle = contour; plume.strokeText(texte, g, y); }
  plume.fillStyle = couleur; plume.fillText(texte, g, y); plume.globalAlpha = 1; return true;
}
/** Largeur d'un texte, pour choisir où l'écrire. */
export function largeurDe(texte, taille = 14, gras = 600) { plume.font = `${gras} ${taille}px ${theme.police}`; return plume.measureText(texte).width; }
/** Une étiquette de deux lignes accrochée à un point : sur le côté s'il y a la place, sinon au-dessus. */
export function accrocher(p, haut, bas, { taille = 18, couleur, point = true, cote = null, contour } = {}) {
  if (point) { plume.beginPath(); plume.arc(p.x, p.y, 5, 0, 7); plume.fillStyle = theme.encre; plume.fill(); }
  const l = Math.max(largeurDe(haut, taille + 1, 700), largeurDe(bas, taille, 700)) + 18, milieu = (ecran.largeur + ecran.gauche) / 2, gauche = cote ? cote === 'gauche' : p.x < milieu, o = { gras: 700, force: true, ...(contour && { contour }) };
  if (gauche ? p.x - l > ecran.gauche + 6 : p.x + l < ecran.largeur - 6) { const x = p.x + (gauche ? -14 : 14), ancre = gauche ? 'droite' : 'gauche'; ecrire(haut, x, p.y - 11, { taille: taille + 1, ancre, ...o }); ecrire(bas, x, p.y + 11, { taille, ancre, ...(couleur && { couleur }), ...o }); }
  else { const x = borner(p.x, ecran.gauche + l / 2, ecran.largeur - l / 2); ecrire(haut, x, p.y - 42, { taille: taille + 1, ...o }); ecrire(bas, x, p.y - 20, { taille, ...(couleur && { couleur }), ...o }); }
}
/** Rend la dernière place prise : le texte suivant pourra passer dessus. */
export const liberer = () => pris.pop();
/** Réserve une place, pour qu'aucun texte ne vienne dessus. */
export const reserver = (x0, y0, x1, y1) => pris.push([x0, y0, x1, y1]);
export const dessiner = (f) => f(plume);

/* ---------- Une image ---------- */
let veille = 0, remous = 4;
const PATIENCE = 45; // choix : sans geste pendant 45 secondes, la 3D s'arrête et ménage la batterie
export const reveiller = () => { veille = 0; };
/** À appeler quand une forme va changer : les ombres sont alors recalculées pendant quelques secondes. */
export const remuer = () => { veille = 0; remous = 4; };
/** Recalcule les ombres une seule fois, sans retarder la mise en veille. */
export const ombrer = () => { remous = Math.max(remous, 0.05); };

/* Si l'appareil peine, la 3D perd un peu de finesse plutôt que de saccader. Les textes, eux, restent nets. */
const LENTE = 38, SERIE = 45, DUREE = 3000; // choix : on juge sur 45 images ou 3 secondes, une image est lente au-delà de 38 ms
let derniere = 0, vues = 0, lentes = 0, depuis = 0, prete = false;
function menager() {
  const m = performance.now(), d = m - derniere, plancher = 0.85 / ecran.densite; derniere = m; if (!ecran.menage || ecran.finesse <= plancher) return;
  if (d > 2000) { vues = lentes = depuis = 0; return; } // la page dormait
  vues += 1; depuis += d; if (d > LENTE) lentes += 1; if (vues < SERIE && depuis < DUREE) return;
  if (prete && lentes > vues * 0.6) { ecran.finesse = Math.max(plancher, ecran.finesse * 0.75); tailler(); }
  prete = true; vues = lentes = depuis = 0; // la première série ne compte pas : la page se prépare encore
}
export function image(dt, avant, textes) {
  if (ecran.photo) return; veille += dt; if (veille > PATIENCE) return;
  menager(); placer(dt); avant(); remous -= dt; if (remous > 0) rendu.shadowMap.needsUpdate = true; rendu.render(scene, camera); debuter(); textes();
}
/** Une photo de la scène à la taille voulue, étiquettes comprises, pour l'image à partager. */
export function photographier(largeur, hauteur, textes, { echelle = 2 } = {}) {
  const garde = { ...ecran }, tailles = [toile.width, toile.height], L = largeur / echelle, H = hauteur / echelle; ecran.photo = true;
  Object.assign(ecran, { largeur: L, hauteur: H, haut: 0, bas: 0, gauche: 0, densite: echelle, finesse: 1 }); tailler(); toile.width = largeur; toile.height = hauteur;
  placer(0); rendu.render(scene, camera); debuter(); textes();
  const c = Object.assign(document.createElement('canvas'), { width: largeur, height: hauteur }), p = c.getContext('2d'); p.drawImage(rendu.domElement, 0, 0, largeur, hauteur); p.drawImage(toile, 0, 0);
  Object.assign(ecran, garde, { photo: false }); tailler(); [toile.width, toile.height] = tailles; reveiller(); return c;
}
