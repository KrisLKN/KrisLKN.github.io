// « Toute l'histoire » : le texte long, les dates et les personnes citées. Une page = un petit fichier, lu quand on l'ouvre.
import { anglaisSi, el, L, lg, medaillon, personne, t } from './outils.js';
import { charger } from './pays.js';

export function enDetail(cle, c, titre) {
  const e = el('div', { class: 'detail' }); (async () => {
    const I = await charger('details.json').catch(() => null); if (!I?.[lg].includes(cle)) return; const D = await charger(`details/${cle}_${lg}.json`).catch(() => null); if (!D) return;
    for (const x of D.h) x[1] = x[1].filter((p) => !/^Cette page traite/.test(p)); const total = D.h.reduce((s, x) => s + x[1].length, 0), bloc = (H) => H.flatMap(([h, l]) => [h ? el('h4', {}, h) : null, el('ul', { class: 'histoire' }, l.map((p) => el('li', {}, p)))].filter(Boolean)); let n = 0; const debut = [], reste = []; for (const [h, l] of D.h) { const a = l.slice(0, Math.max(0, 5 - n)), b = l.slice(a.length); n += l.length; if (a.length) debut.push([h, a]); if (b.length) reste.push([a.length ? '' : h, b]); }
    const plus = reste.length ? el('button', { type: 'button', class: 'vide', onclick: () => plus.replaceWith(...bloc(reste)) }, t(`Lire toute l'histoire (${total} points)`, `Read the whole story (${total} points)`)) : '';
    e.append(el('h3', {}, titre || (/^Histoire |^History /.test(D.s) ? D.s : t("Toute l'histoire", 'The whole story'))), ...bloc(debut), plus);
    if (D.d.length > 1) e.append(el('h3', {}, t('Les dates', 'Key dates')), el('div', { class: 'datesD' }, D.d.map(([a, x]) => el('div', {}, el('b', {}, String(a)), el('p', {}, x)))));
    if (D.q.length) e.append(el('h3', {}, t('Les personnes citées', 'People mentioned')), el('div', { class: 'gensD' }, D.q.map(([q, x]) => personne(q, c, el('span', {}, el('b', {}, q), el('small', {}, x[0].toUpperCase() + x.slice(1))), 'qui', 50))));
    e.append(el('p', { class: 'signe' }, t('Texte de ', 'Text from '), el('a', { href: `https://${lg}.wikipedia.org/wiki/${encodeURIComponent(D.s.replace(/ /g, '_'))}`, target: '_blank', rel: 'noopener' }, `${t('Wikipédia', 'Wikipedia')}, « ${D.s} »`), t(', coupé en points, licence CC BY-SA 4.0.', ', split into points, CC BY-SA 4.0 licence.')));
  })(); return e;
}
