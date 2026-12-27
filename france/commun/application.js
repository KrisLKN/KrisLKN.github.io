// Le chef d'orchestre commun : ce qu'on regarde, où et quand. Il relie la 3D, les textes, la frise, la recherche et l'adresse.
import * as S from './scene.js';
import { t, ajouterTextes, choisirLangue, langueDuTelephone, enFrancais, insecable } from './outils.js';
import { chargerTerritoires, chercher, departement } from './territoires.js';

const $ = (id) => document.getElementById(id);
const creer = (balise, props = {}, ...enfants) => { const e = Object.assign(document.createElement(balise), props); e.append(...enfants); return e; };
const trait = (d) => `<svg class="trait" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONES = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', partager: '<path d="M12 15V4M8 7.500L12 3.500l4 4M5 12v7h14v-7"/>', methode: '<path d="M4 6l4-2 4 2 4-2 4 2v14l-4-2-4 2-4-2-4 2z"/><path d="M8 4v14M16 4v14M12 6v14"/>',
  langue: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', tous: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', effacer: '<path d="M6 6l12 12M18 6L6 18"/>',
};

/**
 * Lance un projet. Il décrit :
 *   textes {fr, en}, rendu (options de la scène), vues {nom: vue}, charger(), temps {debut, fin, pas, vitesse, lire},
 *   paroles(etat) -> {titre, phrase, reperes}, rail(plume, largeur, hauteur, etat), options(etat), garder(departement), methode().
 * Une vue décrit : groupe, creer(), cadre(etat), regler(etat), presence(p), image(dt, etat), etiquettes(etat), toucher(x, y, etat).
 */
export async function lancer(projet) {
  const { vues } = projet, noms = Object.keys(vues), etat = { vue: noms[0], lieu: null, temps: 0, ...projet.depart };
  let prete = false, lecture = false, ancienne = null, passage = 1, naissance = 0;
  const vue = () => vues[etat.vue], large = () => innerWidth >= 900, bornes = () => (typeof projet.temps === 'function' ? projet.temps(etat) : projet.temps);
  ajouterTextes(projet.textes); choisirLangue(langueDuTelephone() === 'fr' ? 'fr' : 'en');

  /** Ce que les projets peuvent demander à l'application. */
  const crochets = { etat, actualiser: (o) => actualiser(o), montrer: (id) => montrer(id), choisirLieu: (l) => choisirLieu(l), jouerDepuis: (x) => jouerDepuis(x), arreter: () => arreter(), finirIntro: () => finirIntro() };

  /* ---------- La page ---------- */
  $('panneau').append(
    creer('dl', { id: 'reperes' }),
    creer('form', { id: 'recherche', autocomplete: 'off' }, creer('div', { id: 'liste', hidden: true }), creer('input', { id: 'champ', type: 'search', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' }), creer('button', { type: 'button', id: 'effacer', className: 'rond', hidden: true, innerHTML: trait(ICONES.effacer) })),
    creer('div', { id: 'temps' }, creer('button', { type: 'button', id: 'jouer', className: 'rond fort', innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>' }), creer('output', { id: 'date' }), creer('div', { id: 'ligne' }, creer('canvas', { id: 'rail' }), creer('input', { id: 'frise', type: 'range', step: 'any' }))),
    creer('div', { id: 'bas' }),
  );
  $('recherche').setAttribute('role', 'search');
  $('menu').append(creer('button', { type: 'button', id: 'ouvrir-menu', className: 'rond', innerHTML: trait(ICONES.menu) }), creer('div', { id: 'choses', hidden: true }));

  function mesurer() {
    const b = $('app').getBoundingClientRect(); if (!b.width) return; const L = large();
    S.mesurer({ largeur: b.width, hauteur: b.height, haut: L ? 74 : $('tete').getBoundingClientRect().bottom - b.top + 4, bas: L ? 20 : b.bottom - $('panneau').getBoundingClientRect().top, gauche: L ? 450 : 0 });
  }
  const recadrer = (direct, garder) => { mesurer(); const c = vue().cadre(etat); S.cadrer(garder ? { ...c, az: undefined, el: undefined, zoom: null } : c, direct); };

  /* ---------- Les textes ---------- */
  function ecrireParoles() {
    const p = projet.paroles(etat, crochets); $('titre').textContent = insecable(p.titre); $('titre').classList.toggle('constat', !!p.constat); $('surtitre').textContent = t('titre'); $('surtitre').hidden = !p.constat;
    $('phrase').textContent = insecable(p.phrase || ''); $('phrase').hidden = !p.phrase; $('reperes').hidden = !p.reperes?.length; $('reperes').classList.toggle('legende', !!p.reperes?.[0]?.c);
    $('reperes').replaceChildren(...(p.reperes || []).map((r) => { const d = creer('div', {}, creer('dd', { textContent: insecable(r.v) }), creer('dt', { textContent: insecable(r.l) })); if (r.c) { const b = creer('button', { type: 'button', onclick: r.action }, creer('i'), ...d.childNodes); b.firstChild.style.background = r.c; b.setAttribute('aria-pressed', String(!!r.actif)); d.append(b); } return d; }));
  }
  function ecrireDate() { const b = bornes(); $('date').textContent = b.lire(etat.temps); $('frise').setAttribute('aria-valuetext', b.lire(etat.temps)); if (document.activeElement !== $('frise') || lecture) $('frise').value = etat.temps; }
  function ecrireBoutons() {
    const o = [...(projet.options?.(etat, crochets) || [])], groupes = noms.length > 1 ? [noms.map((n) => ({ texte: t(n), actif: n === etat.vue, action: () => montrer(n) })), ...o] : o;
    $('bas').replaceChildren(...groupes.map((g) => creer('div', { className: 'groupe' }, ...g.map((q) => { const b = creer('button', { type: 'button', textContent: q.texte, onclick: q.action }); b.setAttribute('aria-pressed', String(q.actif)); return b; })))); $('bas').hidden = !groupes.length;
    $('jouer').setAttribute('aria-label', t(lecture ? 'pause' : 'lire')); $('jouer').querySelector('path').setAttribute('d', lecture ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5l11 7-11 7z');
    if (document.activeElement !== $('champ')) $('champ').value = etat.lieu ? etat.lieu.nom : ''; const invite = projet.invite?.(etat) || t('chercher'); $('champ').placeholder = invite; $('champ').setAttribute('aria-label', invite); $('effacer').hidden = !etat.lieu && !projet.effacable?.(etat); $('effacer').setAttribute('aria-label', t('effacer')); $('recherche').setAttribute('aria-label', t('recherche'));
    $('zone').setAttribute('aria-label', t('scene')); $('frise').setAttribute('aria-label', t('date')); $('ouvrir-menu').setAttribute('aria-label', 'Menu');
    $('choses').replaceChildren(
      creer('button', { type: 'button', innerHTML: trait(ICONES.partager), onclick: partager }, t('partager')), creer('button', { type: 'button', innerHTML: trait(ICONES.methode), onclick: ouvrirMethode }, t('methode')),
      creer('button', { type: 'button', innerHTML: trait(ICONES.langue), ariaLabel: t('langueAria'), onclick: () => { choisirLangue(enFrancais() ? 'en' : 'fr'); document.title = t('titre'); actualiser(); } }, enFrancais() ? 'English' : 'Français'), creer('a', { className: 'bouton', href: '../', innerHTML: trait(ICONES.tous) }, t('tous')),
    );
  }
  function dessinerRail() { const c = $('rail'), l = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!l) return; c.width = l * d; c.height = h * d; const p = c.getContext('2d'); p.scale(d, d); p.beginPath(); p.roundRect(0, 0, l, h, 9); p.clip(); projet.rail?.(p, l, h, etat); }

  /** Règle la vue. Si elle va chercher des données, les textes sont réécrits à leur arrivée. */
  function regler() { const v = vue(), r = v.regler(etat); if (r?.then) r.then(() => { if (v === vue()) ecrireParoles(); }); }
  /** Met la vue, les textes et l'adresse d'accord avec l'état. */
  function actualiser({ cadre = false, rail = true } = {}) {
    if (!prete) return; const b = bornes(); etat.temps = S.borner(etat.temps, b.debut, b.fin); Object.assign($('frise'), { min: b.debut, max: b.fin }); regler(); const avant = $('panneau').offsetHeight + $('tete').offsetHeight;
    ecrireBoutons(); ecrireParoles(); ecrireDate(); if (rail) dessinerRail(); if (cadre) recadrer(); else if ($('panneau').offsetHeight + $('tete').offsetHeight !== avant) recadrer(false, true); S.remuer();
    const code = projet.adresse ? projet.adresse(etat) : etat.lieu?.code; history.replaceState(null, '', etat.vue === noms[0] && !code ? location.pathname + location.search : `#/${etat.vue}${code ? `/${code}` : ''}`);
  }

  /* ---------- Changer de vue, de lieu, de date ---------- */
  function preparer(id) { const v = vues[id]; if (!v.pret) { v.creer(etat); v.pret = true; v.presence(0); S.scene.add(v.groupe); } return v; }
  async function montrer(id, direct = false) {
    if (id === etat.vue && prete) return; finirIntro(); const v = preparer(id); if (v.charger && !v.charge) { await v.charger(); v.charge = true; } const a = prete ? vue() : null; if (a === v) return; arreter(); etat.vue = id; projet.enChangeant?.(etat, crochets);  vue().regler(etat); if (a && !direct) { ancienne = a; passage = 0; projet.passage?.envoler(a, v); } else { passage = 1; if (a) a.groupe.visible = false; } actualiser({ cadre: true }); if (direct) recadrer(true);
  }
  async function choisirLieu(l, { garder = false } = {}) { finirIntro(); if (projet.avantLieu) { await projet.avantLieu(l, etat); } etat.lieu = projet.choisir ? projet.choisir(l, etat) : l; if (!garder) arreter(); actualiser({ cadre: true }); projet.enChoisissant?.(etat, crochets); }
  function choisirTemps(x) { arreter(); etat.temps = x; actualiser({ rail: false }); }
  function jouer() { const b = bornes(); lecture = etat.lecture = true; if (etat.temps >= b.fin - 1e-3) etat.temps = b.debut; actualiser({ rail: false }); }
  /** À l'ouverture, le graphe se construit tout seul, une seule fois. Le premier geste l'arrête. */
  function commencerIntro() { etat.intro = true; etat.temps = bornes().debut; jouer(); }
  function finirIntro() { if (!etat.intro) return; etat.intro = false; lecture = etat.lecture = false; etat.temps = bornes().fin; actualiser({ cadre: true }); }
  function arreter() { if (!lecture) return; lecture = etat.lecture = false; const p = bornes().pas || 1, d = bornes().debut; etat.temps = d + Math.round((etat.temps - d) / p) * p; ecrireBoutons(); }
  /** Lance la lecture à partir d'une date donnée. */
  function jouerDepuis(x) { finirIntro(); arreter(); etat.temps = S.borner(x, bornes().debut, bornes().fin); if (etat.temps < bornes().fin && !S.calme) jouer(); else { etat.temps = bornes().fin; actualiser(); } }
  let dernier = null; function defiler(dt) {
    if (!lecture) return; const b = bornes(), v = typeof b.vitesse === 'object' ? b.vitesse[etat.vue] : b.vitesse; etat.temps = Math.min(b.fin, etat.temps + dt * v); regler(); $('frise').value = etat.temps; S.remuer();
    const x = b.lire(etat.temps); if (x !== dernier) { dernier = x; ecrireParoles(); ecrireDate(); } if (etat.temps >= b.fin) { if (etat.intro) finirIntro(); else { arreter(); actualiser({ rail: false, cadre: projet.recadrerALaFin }); } }
  }

  /* ---------- Recherche ---------- */
  const trouver = (texte) => (projet.chercher ? projet.chercher(texte) : chercher(texte, projet.garder));
  function proposer() {
    const l = $('liste'), texte = $('champ').value; if (!texte.trim() || (etat.lieu && texte === etat.lieu.nom)) { l.hidden = true; return []; } const r = trouver(texte);
    l.replaceChildren(...(r.length ? r.map((q) => creer('button', { type: 'button', onclick: () => retenir(q) }, q.nom, creer('span', { textContent: q.detail || '' }))) : [creer('p', { textContent: t('inconnu') })])); l.hidden = false; return r;
  }
  function retenir(q) { $('liste').hidden = true; $('champ').blur(); choisirLieu(q.lieu); }

  /* ---------- Méthode et partage ---------- */
  function ouvrirMethode() { $('choses').hidden = true; const m = $('methode'); m.setAttribute('aria-label', t('methode')); m.innerHTML = `<article><header><h2>${t('methode')}</h2><button type="button" id="m-fermer">${t('fermer')}</button></header>${projet.methode(enFrancais())}</article>`; $('m-fermer').onclick = () => m.close(); m.showModal(); m.scrollTop = 0; }
  async function partager() {
    $('choses').hidden = true; await document.fonts?.ready; const style = getComputedStyle(document.body), v = (x) => style.getPropertyValue(x).trim(), p = projet.paroles(etat, crochets), L = 1080, H = 1350, toile = creer('canvas', { width: L, height: H }), c = toile.getContext('2d');
    const titre = `${v('--titre')}, Geist, sans-serif`, lignes = (texte, police, largeur) => { c.font = police; const l = ['']; for (const m of texte.split(' ')) { const e = l.at(-1) ? `${l.at(-1)} ${m}` : m; if (c.measureText(e).width > largeur && l.at(-1)) l.push(m); else l[l.length - 1] = e; } return l; };
    c.fillStyle = getComputedStyle($('app')).backgroundColor === 'rgba(0, 0, 0, 0)' ? v('--fond') : getComputedStyle($('app')).backgroundColor; c.fillRect(0, 0, L, H); projet.fondPhoto?.(c, L, H, etat);
    let y = 118; c.fillStyle = v('--doux'); c.font = '600 32px Geist, sans-serif'; if (p.constat) { c.fillText(t('titre'), 64, 84); y = 150; } c.fillStyle = v('--encre'); for (const l of lignes(p.titre, `${v('--titre-gras')} 58px ${titre}`, L - 128).slice(0, 4)) { c.fillText(l, 64, y); y += 68; }
    const haut = y - 30, bas = 1130; const avant = S.regard(), q = vue().cadre(etat, L / (bas - haut)); S.cadrer({ ...q, az: undefined, el: q.oeil ? q.el : undefined }, true); const photo = S.photographier(L, bas - haut, () => vue().etiquettes(etat)); c.drawImage(photo, 0, haut); S.cadrer({ ...avant, az: undefined }, true);
    (p.reperes?.[0]?.c ? [0, 3, 4].map((i) => p.reperes[i]) : (p.reperes || []).slice(0, 3)).forEach((r, i) => { const x = 64 + i * 326; c.fillStyle = v('--encre'); c.font = '700 54px Geist, sans-serif'; c.fillText(r.v, x, 1200, 300); c.fillStyle = v('--doux'); lignes(r.l, '500 26px Geist, sans-serif', 296).slice(0, 2).forEach((l, k) => c.fillText(l, x, 1238 + k * 32, 300)); });
    c.fillStyle = v('--doux'); c.font = '500 26px Geist, sans-serif'; c.fillText(`${location.host}${location.pathname}`.replace(/index\.html$/, '').replace(/\/$/, ''), 64, 1322);
    const image = await new Promise((ok) => toile.toBlob(ok, 'image/png')), fichier = new File([image], `${projet.nom}${etat.lieu ? `-${etat.lieu.code}` : ''}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [fichier] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [fichier], title: t('titre') }); } catch { /* partage annulé */ } return image; }
    const a = creer('a', { href: URL.createObjectURL(image), download: fichier.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return image;
  }

  /* ---------- Brancher ---------- */
  $('champ').oninput = proposer; $('champ').onfocus = () => { finirIntro(); $('champ').select(); projet.preparerRecherche?.().then(() => { if (document.activeElement === $('champ')) proposer(); }); }; $('champ').onblur = () => setTimeout(() => { if (!$('recherche').contains(document.activeElement)) { $('liste').hidden = true; ecrireBoutons(); } }, 180);
  $('recherche').onsubmit = (e) => e.preventDefault(); $('champ').onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const r = trouver($('champ').value); if (r[0]) retenir(r[0]); else proposer(); }; $('effacer').onclick = () => choisirLieu(null);
  $('jouer').onclick = () => { if (etat.intro) { finirIntro(); return; } if (lecture) { arreter(); actualiser({ rail: false }); } else jouer(); }; $('frise').oninput = () => { lecture = etat.lecture = etat.intro = false; const p = bornes().pas || 1, d = bornes().debut; etat.temps = d + Math.round((+$('frise').value - d) / p) * p; actualiser({ rail: false }); };
  $('ouvrir-menu').onclick = () => { $('choses').hidden = !$('choses').hidden; }; addEventListener('pointerdown', (e) => { if (!$('menu').contains(e.target)) $('choses').hidden = true; }); addEventListener('keydown', (e) => { if (e.key === 'Escape') $('choses').hidden = true; });
  $('methode').addEventListener('click', (e) => { if (e.target === $('methode')) $('methode').close(); });
  S.gestes($('zone'), { toucher: (x, y) => { const r = vue().toucher?.(x, y, etat); if (!r || projet.touche?.(r, etat, crochets)) return; if (r.lieu === undefined) choisirTemps(r.temps); else { if (r.temps !== undefined) etat.temps = r.temps; choisirLieu(r.lieu); } }, bouger: () => { finirIntro(); $('champ').blur(); $('liste').hidden = true; document.body.classList.add('touche'); } });
  let geste = 0; new ResizeObserver(() => { cancelAnimationFrame(geste); geste = requestAnimationFrame(() => { if (prete) { recadrer(false, true); dessinerRail(); S.reveiller(); } }); }).observe($('app')); new ResizeObserver(() => { if (prete) recadrer(false, true); }).observe($('tete'));

  /** Une adresse comme #/carte/59 ouvre directement cette vue et ce lieu. */
  async function lireAdresse(ancre) { const [, id, code] = ancre.split('/'); if (!vues[id]) return false; const l = code ? await (projet.parCode ? projet.parCode(decodeURIComponent(code), etat) : departement(decodeURIComponent(code))) : null; if (l) { await projet.avantLieu?.(l, etat); etat.lieu = projet.choisir ? projet.choisir(l, etat) : l; } if (id !== etat.vue) await montrer(id, true); else actualiser({ cadre: true }); return true; }

  let avant = 0; function boucle(m) {
    requestAnimationFrame(boucle); if (document.hidden) { avant = m; return; } const dt = Math.min(0.05, (m - avant) / 1000); avant = m; if (!prete) return;
    defiler(dt); naissance = Math.min(1, naissance + dt * 1.3); if (passage < 1 || naissance < 1) S.remuer(); passage = S.calme ? 1 : Math.min(1, passage + dt * 1.7); const v = vue();
    const vol = projet.passage?.avancer(dt); if (ancienne) { const p = vol ? vol.ancien : 1 - Math.min(1, passage * 2.2); ancienne.groupe.visible = p > 0; ancienne.presence(p); ancienne.image(dt, etat); if (p <= 0) ancienne = null; }
    v.groupe.visible = true; v.presence(S.adoucir(Math.min(vol ? vol.nouveau : S.borner(ancienne || passage < 1 ? passage * 1.8 - 0.8 : 1), naissance))); S.image(dt, () => v.image(dt, etat), () => { if (vol ? vol.nouveau > 0.5 : passage > 0.6) v.etiquettes(etat); });
  }

  projet.prolonger?.(crochets);
  const ancre = location.hash; document.title = t('titre'); $('titre').textContent = t('titre'); $('attente').textContent = t('charge'); ecrireBoutons();
  try { S.ouvrir($('vue'), $('noms'), projet.rendu); } catch { $('attente').textContent = t('sans3d'); return null; }
  try { await chargerTerritoires(); await projet.charger(); } catch (e) { console.error(e); $('attente').textContent = t('panne'); return null; }
  projet.eclairer?.(); etat.temps = bornes().fin; $('attente').hidden = true; preparer(etat.vue); prete = true; mesurer(); actualiser({ cadre: true }); recadrer(true); addEventListener('hashchange', () => lireAdresse(location.hash));
  const directe = await lireAdresse(ancre); recadrer(true); if (!directe && !S.calme && projet.intro) commencerIntro(); requestAnimationFrame((m) => { avant = m; boucle(m); });
  const app = { etat, montrer, choisirLieu, choisirTemps, jouer, jouerDepuis, arreter, actualiser, partager, ouvrirMethode, S, get lecture() { return lecture; } }; if (location.hostname === 'localhost') window.dbg = app; return app;
}
