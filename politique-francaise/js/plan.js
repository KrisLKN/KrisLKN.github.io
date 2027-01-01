// Le plan en relief : douze grandes lignes, de 1901 (au fond) à 2027 (devant). Le fond du plan, c'est le passé.
import * as T from '../vendor/three.js';
// [ligne, voie, début sur le plan, fin sur le plan, raccords : [vient de, année]]
export const VOIES = [
  ['lo', 0, 1968, 2027], ['lcr', 1, 1969, 2009], ['npa', 1, 2009, 2027, ['lcr', 2009]],
  ['sfio', 5, 1905, 1969], ['pcf', 2, 1920, 2027, ['sfio', 1920]], ['psu', 3, 1960, 1989, ['sfio', 1960]],
  ['ps', 5, 1969, 2027, ['sfio', 1969]], ['pg', 3, 2009, 2016, ['ps', 2009]], ['lfi', 3, 2016, 2027, ['pg', 2016]],
  ['verts', 4, 1984, 2010], ['eelv', 4, 2010, 2027, ['verts', 2010]],
  ['radical', 6, 1901, 1978], ['renaissance', 6, 2016, 2027],
  ['mrp', 7, 1944, 1967], ['udf', 7, 1978, 2007, ['mrp', 1967], ['radical', 1978], ['ri', 1977]], ['modem', 7, 2007, 2027, ['udf', 2007]],
  ['ad', 8, 1901, 1949], ['cnip', 8, 1949, 1962], ['ri', 8, 1962, 1977, ['cnip', 1962]], ['horizons', 8, 2021, 2027],
  ['fr', 9, 1903, 1946], ['gaullistes', 9, 1947, 1976], ['rpr', 9, 1976, 2002, ['gaullistes', 1976]], ['ump', 9, 2002, 2015, ['rpr', 2002], ['udf', 2002]], ['lr', 9, 2015, 2027, ['ump', 2015]],
  ['cdf', 10, 1927, 1936], ['psf', 10, 1936, 1940, ['cdf', 1936]], ['rn', 10, 1972, 2027], ['reconquete', 11, 2021, 2027]];
export const TERMINUS = ['lo', 'npa', 'pcf', 'lfi', 'eelv', 'ps', 'renaissance', 'modem', 'horizons', 'lr', 'rn', 'reconquete'];
const A0 = 1901, A1 = 2027, VOIE = Object.fromEntries(VOIES.map((v) => [v[0], v])), X = (v) => v - 5.5, calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
let L = 15; const Z = (a) => -(A1 - a) / (A1 - A0) * L;

export function creerPlan(boite, noms, partis, quand) {
  const toile = boite.querySelector('canvas'); let rendu; try { rendu = new T.WebGLRenderer({ canvas: toile, antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { boite.classList.add('sans3d'); return null; }
  rendu.setPixelRatio(Math.min(2, devicePixelRatio || 1)); rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFSoftShadowMap; rendu.shadowMap.autoUpdate = false; rendu.toneMapping = T.NoToneMapping;
  const scene = new T.Scene(), oeil = new T.PerspectiveCamera(30, 1, .1, 120); scene.add(new T.HemisphereLight('#ffffff', '#c9d4cf', 2.1)); const soleil = new T.DirectionalLight('#ffffff', 2.2); scene.add(soleil, soleil.target); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.radius = 5; soleil.shadow.bias = -.0006; soleil.shadow.normalBias = .02;
  // le sol carrelé
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#cdd6d0'; g.fillRect(0, 0, 512, 256);
  const carreau = (x, y, w, h) => { const t = 238 + Math.random() * 7; g.fillStyle = `rgb(${t - 3},${t + 2},${t - 2})`; g.fillRect(x + 3, y + 3, w - 6, h - 6); g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(x + 3, y + 3, w - 6, 6); g.fillRect(x + 3, y + 3, 6, h - 6); g.fillStyle = 'rgba(120,140,130,.22)'; g.fillRect(x + 3, y + h - 9, w - 6, 6); g.fillRect(x + w - 9, y + 3, 6, h - 6); };
  for (let i = 0; i < 2; i++) { carreau(i * 256, 0, 256, 128); carreau(i * 256 - 128, 128, 256, 128); } carreau(384, 128, 256, 128);
  const tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; const sol = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshLambertMaterial({ map: tex })); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; scene.add(sol);
  const reseau = new T.Group(); scene.add(reseau); let tubes = new Map(), rames = [], W = 1, H = 1, choisi = '', voyage = null, t = 0, allume = false, vues = [];
  const V = (x, a, y = .2) => new T.Vector3(x, y, Z(a)), coul = (p) => partis.get(p)?.c || '#888';
  // un virage de métro : droit, un angle rond, puis droit
  function raccord(x0, x1, a) { const s = Math.sign(x1 - x0), r = .42, z = Z(a), y = .46, K = new T.CurvePath(), p = (x, zz, yy = y) => new T.Vector3(x, yy, zz); K.add(new T.QuadraticBezierCurve3(p(x0, z - r, .2), p(x0, z, .3), p(x0 + s * r, z))); K.add(new T.LineCurve3(p(x0 + s * r, z), p(x1 - s * r, z))); K.add(new T.QuadraticBezierCurve3(p(x1 - s * r, z), p(x1, z, .3), p(x1, z + r, .2))); return K; }
  function bati() {
    reseau.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); reseau.clear(); tubes = new Map(); rames = [];
    const R = .17; for (const [id, v, a, b, ...de] of VOIES) { const m = new T.MeshStandardMaterial({ color: coul(id), roughness: .32, metalness: .02 }), gr = new T.Group(); gr.userData = { id, m, c: new T.Color(coul(id)) }; const tube = (K, n, r = R) => { const o = new T.Mesh(new T.TubeGeometry(K, n, r, 12), m); o.castShadow = true; o.userData.id = id; gr.add(o); };
      tube(new T.LineCurve3(V(X(v), a), V(X(v), b + (b === A1 ? 3 : 0))), 1); for (const [p, an] of de) { const x0 = X(VOIE[p][1]); if (x0 !== X(v)) tube(raccord(x0, X(v), an), 40, R * .8); else if (an < a) tube(new T.LineCurve3(V(x0, an), V(X(v), a)), 1, R * .45); }
      const d = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .4 }), n = new T.MeshStandardMaterial({ color: '#14171c', roughness: .6 }); gr.userData.d = d; let vu = -99; for (const an of [...new Set([a, ...(partis.get(id)?.gares || [])])].sort((x, y) => x - y)) if (an >= a && an <= b - 2 && (an - vu > 6 || an === a)) { vu = an; const grand = an === a, s = new T.Mesh(new T.CylinderGeometry(grand ? .2 : .1, grand ? .2 : .1, .1, 28), d), o = new T.Mesh(new T.CylinderGeometry(grand ? .27 : .145, grand ? .27 : .145, .08, 28), n); s.position.copy(V(X(v), an, .36)); o.position.copy(V(X(v), an, .34)); o.castShadow = true; s.userData.id = o.userData.id = id; gr.add(o, s); }
      const coque = new T.Mesh(new T.BoxGeometry(.9, .5, Math.max(.3, Z(b) - Z(a))), new T.MeshBasicMaterial({ visible: false })); coque.position.set(X(v), .25, (Z(a) + Z(b)) / 2); coque.userData.id = id; gr.add(coque); reseau.add(gr); tubes.set(id, gr); }
    // les rames : une par ligne encore ouverte
    const corps = new T.CapsuleGeometry(.2, .75, 6, 16); corps.rotateX(Math.PI / 2); TERMINUS.forEach((id, i) => { const v = VOIE[id]; let a = v[2], x = X(v[1]), o = v; for (let k = 0; k < 6; k++) { const q = o[4]; if (!q || VOIE[q[0]][1] !== v[1]) break; o = VOIE[q[0]]; a = o[2]; } const r = new T.Group(), k0 = new T.Mesh(corps, new T.MeshStandardMaterial({ color: '#14171c', roughness: .35 })), k1 = new T.Mesh(new T.SphereGeometry(.13, 14, 10), new T.MeshBasicMaterial({ color: '#ffb81c' })); k1.position.set(0, .03, .5); r.add(k0, k1);  r.userData = { x, a, u: (i * .37) % 1, d: (A1 - a) / 126 * 15 + 3 }; rames.push(r); reseau.add(r); });
  }
  const _v = new T.Vector3(), proj = (x, y, z) => { _v.set(x, y, z).project(oeil); return [(_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H, _v.z]; };
  const pos = new T.Vector3(), cib = new T.Vector3(), bp = new T.Vector3(), bc = new T.Vector3();
  const voir = () => { oeil.position.copy(pos); oeil.lookAt(cib); oeil.updateMatrixWorld(); }, pied = (v) => { let q; for (let z = -3; z < 9; z += .08) { q = proj(X(v), .2, z); if (q[1] >= H) break; } return q; };
  function caler() { const r = boite.getBoundingClientRect(); if (r.width < 20 || r.height < 20) return; W = r.width; H = r.height; rendu.setSize(W, H, false); oeil.aspect = W / H; oeil.fov = 30; oeil.updateProjectionMatrix();
    // on cherche la distance et la longueur pour que les douze lignes tiennent en largeur, et 1901 à 2027 en hauteur
    const pente = W / H > 1.25 ? .62 : .86, th = Math.tan(15 * Math.PI / 180), y = Math.sin(pente), z = Math.cos(pente), bord = W < 620 ? 25 : 58; let large = 15;
    for (let j = 0; j < 7; j++) { const D = large / 2 / (th * oeil.aspect); for (let i = 0; i < 40; i++) { pos.set(0, y * D, z * D); cib.set(0, 0, 0); voir(); const decal = (H * .9 - proj(0, 0, 0)[1]) / H * 2 * th * D / y; pos.z -= decal; cib.z -= decal; voir(); const h = proj(0, 0, Z(A0 - 3))[1] - H * .07; if (Math.abs(h) < 2) break; L = Math.max(3, Math.min(70, L * (h > 0 ? 1 + Math.min(.2, h / H) : 1 + Math.max(-.2, h / H)))); } const g = pied(0)[0], dispo = W / 2 - bord, pris = W / 2 - g; if (Math.abs(pris - dispo) < 2) break; large *= pris / dispo; }
    bp.copy(pos); bc.copy(cib); sol.scale.set(90, 130, 1); sol.position.z = -40; tex.repeat.set(90 / 1.5, 130 / .75 / 2 ); soleil.position.set(-7, 15, -L / 2 + 5); soleil.target.position.set(0, 0, -L / 2); const o = soleil.shadow.camera; o.left = -12; o.right = 12; o.top = L / 2 + 5; o.bottom = -L / 2 - 5; o.near = 1; o.far = 50; o.updateProjectionMatrix(); bati(); teindre(1); rendu.shadowMap.needsUpdate = true; placer(); if (!allume) image(0); }
  const fond = new T.Color('#dfe6e1'), tmp = new T.Color(); function teindre(k) { for (const [id, gr] of tubes) { const vif = !choisi || choisi.has(id); tmp.copy(gr.userData.c); if (!vif) tmp.lerp(fond, .86); gr.userData.m.color.lerp(tmp, k); gr.userData.vif = vif; gr.children.forEach((o) => { if (o.material === gr.userData.d) return; }); } }
  const famille = (id) => { const s = new Set([id]); let plus = true; while (plus) { plus = false; for (const [q, , , , ...de] of VOIES) if (s.has(q)) for (const [p] of de) if (!s.has(p)) { s.add(p); plus = true; } } return s; };
  function choisir(id) { choisi = id ? famille(id) : ''; if (calme) teindre(1); placer(); }
  // les noms posés sur le plan
  function placer() { const pris = []; oeil.updateMatrixWorld(); vues = []; noms.replaceChildren(); const mettre = (txt, cl, x, y, clic, c) => { const e = document.createElement(clic ? 'button' : 'span'); e.textContent = txt; e.className = cl; if (c) e.style.setProperty('--c', c); if (clic) { e.type = 'button'; e.onclick = clic; e.tabIndex = -1; } noms.append(e); const w = e.offsetWidth, h = e.offsetHeight, a = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; if (a[0] < 2) { a[2] += 2 - a[0]; a[0] = 2; } if (a[2] > W - 2) { a[0] -= a[2] - W + 2; a[2] = W - 2; } if (a[1] < 0 || a[3] > H || pris.some((b) => a[0] < b[2] + 2 && a[2] > b[0] - 2 && a[1] < b[3] + 2 && a[3] > b[1] - 2)) { e.remove(); return false; } pris.push(a); e.style.transform = `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px)`; return e; };
    for (const id of TERMINUS) { const q = pied(VOIE[id][1]); vues.push([id, q[0], q[1]]); }
    for (const an of W < 620 ? [1905, 1920, 1936, 1958, 1981, 2002, 2017] : [1905, 1920, 1936, 1947, 1958, 1969, 1981, 1995, 2002, 2012, 2017]) { const p = proj(-6.05, 0, Z(an)); mettre(String(an), 'an', Math.max(20, p[0] - (W < 620 ? 0 : 26)), p[1]); }
    for (const id of ['sfio', 'rpr', 'ump', 'udf', 'radical', 'gaullistes', 'mrp', 'psu', 'ad', 'fr', 'lcr', 'verts', 'cnip', 'ri', 'psf', 'cdf', 'pg']) { if (choisi && !choisi.has(id)) continue; const v = VOIE[id], m = (v[2] + v[3]) / 2, [x, y] = proj(X(v[1]), .4, Z(m)); mettre(id === 'gaullistes' ? 'De Gaulle' : partis.get(id).sigle, 'ancien', x, y, () => quand('touche', id), partis.get(id).c); }
    quand('place', vues); }
  // un trajet : la caméra descend la ligne jusqu'à aujourd'hui
  function partir(id, fin) { const v = VOIE[id]; if (!v || calme || !allume) return fin(); choisir(id); let a = v[2], x = X(v[1]); voyage = { t: 0, x, z0: Z(a), fin, d: 1.15 }; noms.replaceChildren(); }
  function image(dt) { t += dt; teindre(1 - Math.exp(-dt * 9)); for (const r of rames) { r.userData.u += dt / r.userData.d; const k = calme ? .97 : r.userData.u % 1.12; r.visible = k <= 1 && (!choisi || [...choisi].some((i) => X(VOIE[i][1]) === r.userData.x)); r.position.set(r.userData.x, .24, Z(r.userData.a + (A1 + 2 - r.userData.a) * Math.min(1, k))); }
    if (voyage) { const q = voyage; q.t += dt; const k = Math.min(1, q.t / q.d), e1 = Math.min(1, k / .38), m = e1 * e1 * (3 - 2 * e1), e2 = Math.max(0, (k - .22) / .78), n = e2 * e2 * (3 - 2 * e2), z = q.z0 + (0 - q.z0) * n; pos.set(bp.x + (q.x - bp.x) * m, bp.y + (1.5 - bp.y) * m, bp.z + (z + 3.4 - bp.z) * m); cib.set(q.x * m, .2 * m, bc.z + (z - 3.2 - bc.z) * m); if (k >= 1) { voyage = null; q.fin(); } } else { pos.copy(bp); cib.copy(bc); if (!calme) pos.x += Math.sin(t * .25) * .28; }
    oeil.position.copy(pos); oeil.lookAt(cib); rendu.render(scene, oeil); }
  const rayon = new T.Raycaster(), pt = new T.Vector2(); toile.addEventListener('click', (e) => { const r = toile.getBoundingClientRect(); pt.set((e.clientX - r.left) / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2); rayon.setFromCamera(pt, oeil); const o = rayon.intersectObjects(reseau.children, true).find((i) => i.object.userData.id); quand('touche', o ? o.object.userData.id : ''); });
  new ResizeObserver(caler).observe(boite); let avant = 0; function boucle(x) { if (!allume) return; const dt = Math.min(.05, (x - avant) / 1000 || .016); avant = x; if (!document.hidden) image(dt); requestAnimationFrame(boucle); }
  return { choisir, partir, caler, image, allumer(o) { const b = allume; allume = o; if (o && !b) { voyage = null; caler(); requestAnimationFrame(boucle); } } };
}
