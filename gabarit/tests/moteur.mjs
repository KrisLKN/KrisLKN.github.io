import * as M from '../js/moteur.js';
import { cleJour, duree, JOUR } from '../js/calculs.js';
import { EXERCICES, PAR_ID } from '../js/exercices.js';
import { MUSCLES } from '../js/muscles.js';
export default function (test) {
  const now = +new Date(2026, 11, 28, 12), J = (j, ex, sets, plus = {}) => ({ d: now - j * JOUR, items: [{ ex, sets: sets.map(([kg, reps]) => (kg ? { kg, reps } : { reps })), ...plus }] }), c = { series: 3, min: 8, max: 12 }, S = (ex, j, o) => M.conseiller(PAR_ID[ex], c, j, { now, ...o });
  test('charge : tout en haut de la fourchette, +2,5 kg', S('couche-barre', [J(3, 'couche-barre', [[60, 12], [60, 12], [60, 12]])]).kg === 62.5);
  test('charge : jambes, +5 kg', S('squat-barre', [J(3, 'squat-barre', [[80, 12], [80, 12], [80, 13]])]).kg === 85);
  const h = S('couche-barre', [J(3, 'couche-barre', [[60, 10], [60, 9], [60, 9]])]);
  test('charge : au milieu, même charge et une répétition de plus', h.kg === 60 && h.reps === 10);
  test('charge : trop lourd, baisse', S('couche-barre', [J(3, 'couche-barre', [[60, 6], [60, 5], [60, 5]])]).kg === 57.5);
  test('charge : jugée facile, monte', S('couche-barre', [J(3, 'couche-barre', [[60, 10], [60, 10]], { effort: 'facile' })]).kg === 62.5);
  test('charge : réussie mais très dure, ne monte pas', S('couche-barre', [J(3, 'couche-barre', [[60, 12], [60, 12]], { effort: 'dur' })]).kg === 60);
  test('charge : freinée par la fatigue', S('couche-barre', [J(3, 'couche-barre', [[60, 12], [60, 12]])], { freiner: 'x' }).kg === 60);
  test('charge : longue pause', S('couche-barre', [J(30, 'couche-barre', [[60, 12], [60, 12]])]).kg === 55);
  test('charge : semaine allégée', S('couche-barre', [J(3, 'couche-barre', [[60, 12], [60, 12]])], { allege: true }).kg === 55);
  test('charge : nouvelle fourchette', (() => { const r = M.conseiller(PAR_ID['couche-barre'], { series: 3, min: 3, max: 5 }, [J(3, 'couche-barre', [[60, 10], [60, 10]], { cible: [8, 12] })], { now }); return r.kg === 67.5; })());
  test('charge : poids du corps', S('pompes', [J(3, 'pompes', [[0, 10], [0, 9]])]).reps === 10);
  test('charge : jamais négative ni bloquée', EXERCICES.every((e) => [1, 2.5, 4].every((kg) => { const r = M.conseiller(e, c, [J(3, e.id, [[kg, 3], [kg, 2]])], { now }); return r.temps || (r.kg > 0 && r.kg <= kg); })));
  const f = M.fatigue([J(0, 'couche-barre', Array(8).fill([60, 8])), J(1, 'squat-barre', Array(4).fill([80, 8]))], [{ d: now, type: 'course', temps: 1800 }], PAR_ID, now);
  test('fatigue : moitié toutes les 24 h', f.pectoraux === 8 && f.triceps === 4 && Math.abs(f.quadriceps - 5) < 1e-9 && M.etatMuscle(f.pectoraux) === 'fatigue' && M.etatMuscle(f.biceps) === 'pret');
  test('disques', M.disques(100).cote.join() === '25,15' && M.disques(62.5).cote.join() === '20,1.25' && M.disques(61).reste === 1 && M.disques(20).cote.length === 0 && M.disques(15).reste === -5 && M.disques(60, 20, [10, 5]).cote.join() === '10,10');
  const tout = ['halteres', 'banc', 'barre', 'poulie', 'machine', 'traction', 'kettlebell', 'paralleles', 'marche'];
  test('remplacer : même muscle, faisable', EXERCICES.filter((e) => !e.genre).every((e) => M.remplacants(e, EXERCICES, { dispo: tout }).every((x) => x.p.some((m) => e.p.includes(m)) && x.id !== e.id)) && M.remplacants(PAR_ID['couche-barre'], EXERCICES, { dispo: ['halteres', 'banc'] })[0].id === 'couche-halteres', M.remplacants(PAR_ID['couche-barre'], EXERCICES, { dispo: tout }).map((x) => x.nom).join(', '));
  const pb = [];
  for (const but of ['muscle', 'force', 'forme']) for (const n of [2, 3, 4, 5, 6]) for (const niveau of [1, 2, 3]) for (const dispo of [[], ['halteres'], tout]) {
    const p = M.construire({ but, jours: M.JOURS_DEFAUT[n], niveau, dispo }, PAR_ID, new Date(now));
    if (p.seances.length !== n) pb.push('nombre');
    p.seances.forEach((s, k) => { if (s.ex.length < 3) pb.push(`${n}j ${niveau} [${dispo[0] || 'rien'}] ${s.nom} : ${s.ex.length}`); if (new Set(s.ex).size !== s.ex.length) pb.push('double'); for (let w = 1; w <= 8; w++) { const q = M.seancePrevue(p, w, k, PAR_ID); if (q.items.some((i) => i.series < 2 || i.min >= i.max)) pb.push('séries'); const m = duree({ type: 'series', items: q.items.map((i) => ({ ...i, reps: i.max })) }, PAR_ID) / 60; if (m > 100) pb.push(`${but} ${n}j n${niveau} ${s.nom} s${w} ${Math.round(m)} min`); } });
  }
  test('programmes : tous complets et tenables', !pb.length, [...new Set(pb)].slice(0, 6).join(' | '));
  const prog = M.construire({ but: 'muscle', jours: [0, 1, 2, 3, 4], niveau: 2, dispo: tout, objectifs: { bras: { v: 40, depart: 35 }, 'ex:souleve': { v: 140 } }, etat: { bras: 35 } }, PAR_ID, new Date(now));
  test('programme : suit les objectifs', prog.vises.includes('biceps') && prog.seances.some((s) => s.ex.includes('souleve')));
  const cal = M.calendrier(prog, [], new Date(now));
  test('calendrier : 40 séances, premier jour aujourd’hui, jours choisis', cal.length === 40 && cal[0].d === '2026-12-28' && cal[5].d === '2027-01-04' && cal.every((x) => { const g = new Date(`${x.d}T12:00`).getDay(); return g > 0 && g < 6; }));
  const suite = M.calendrier(prog, [{ d: now, prog: [prog.id, 1, 0], items: [] }], new Date(now + 3 * JOUR));
  test('calendrier : une séance manquée est décalée', suite[0].d === '2026-12-31' && suite[0].k === 1 && suite.length === 39);
  const j0 = [J(0, 'couche-barre', Array(10).fill([60, 8]))], fat = M.fatigue(j0, [], PAR_ID, now), ec = M.echange(prog, [], fat, PAR_ID);
  test('échange : évite les muscles fatigués', ec && !prog.seances[ec[1]].ex.slice(0, 3).some((id) => PAR_ID[id].p.includes('pectoraux')));
  const s1 = M.seancePrevue(prog, 1, 0, PAR_ID), a = M.adapter(s1, { journal: [], forme: { sommeil: 5, energie: 4 }, fat: {}, now }, PAR_ID, MUSCLES), b = M.adapter(s1, { journal: [], minutes: 30, now }, PAR_ID, MUSCLES);
  test('adaptation : nuit courte', a.items[0].series === s1.items[0].series - 1 && a.messages[0].startsWith('Nuit de 5 h'));
  test('adaptation : 30 minutes', duree({ type: 'series', items: b.items.map((i) => ({ ...i, reps: i.max })) }, PAR_ID) / 60 <= 30 && b.items[0].ex === s1.items[0].ex, `${b.items.length} exercices`);
  const ics = M.agenda(prog, cal.slice(0, 3), '18:30', PAR_ID);
  test('agenda : valide', ics.split('BEGIN:VEVENT').length === 4 && ics.includes('DTSTART:20261228T183000') && ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75));
  test('allure', M.allure('course', 10, 3000) === '5:00 /km' && M.allure('velo', 30, 3600) === '30 km/h');
  const jr = Array.from({ length: 12 }, (_, i) => ({ d: now - (12 - i) * 2 * JOUR, items: [{ ex: 'squat-barre', sets: [{ kg: i % 2 ? 100 : 90, reps: 5 }] }] })), fo = Object.fromEntries(jr.map((x, i) => [cleJour(new Date(x.d)), { sommeil: i % 2 ? 8 : 6, energie: 3 }])), cf = M.comparerForme(jr, fo);
  test('sommeil et performance', cf.sommeil.haut > cf.sommeil.bas && cf.sommeil.nb + cf.sommeil.nh === 11);
}
