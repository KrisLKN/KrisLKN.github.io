import * as C from '../js/calculs.js';
import { EXERCICES, PAR_ID } from '../js/exercices.js';
import { TOUS } from '../js/programmes.js';
export default function (test) {
  test('programmes : exercices connus', TOUS.every((s) => s.items.every((i) => PAR_ID[i.ex])), TOUS.flatMap((s) => s.items.filter((i) => !PAR_ID[i.ex]).map((i) => i.ex)).join());
  test('Epley', C.max1(100, 1) === 100 && Math.abs(C.max1(100, 10) - 133.33) < 0.01 && C.max1(0, 10) === 0);
  test('semaine : lundi', C.cleJour(C.debutSemaine(new Date(2026, 11, 27))) === '2026-12-21' && C.cleJour(C.debutSemaine(new Date(2026, 11, 21))) === '2026-12-21');
  const j = [{ d: 1, items: [{ ex: 'couche-barre', sets: [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }] }] }, { d: 2, items: [{ ex: 'couche-barre', sets: [{ kg: 70, reps: 5 }] }] }];
  const m = C.seriesParMuscle(j, PAR_ID, 0);
  test('séries par muscle', m.pectoraux === 3 && m.triceps === 1.5);
  test('record et dernière fois', C.record(j, 'couche-barre').kg === 70 && C.record(j, 'couche-barre', 2).kg === 60 && C.derniere(j, 'couche-barre').sets[0].kg === 70 && C.derniere(j, 'squat') === null);
  test('volume', C.volume(j[0].items) === 960);
  const ms = [{ d: '2026-01-01', poids: 70, bras: 32 }, { d: '2026-02-01', poids: 72 }];
  test('état à une date', C.etatA(ms, '2026-01-15').poids === 70 && C.etatA(ms, '2026-03-01').poids === 72 && C.etatA(ms, '2026-03-01').bras === 32);
  test('avancement', C.avancement(80, 75, 70) === 0.5 && C.avancement(32, 36, 40) === 0.5 && C.avancement(32, 30, 40) === 0);
  let pb = [];
  for (const type of ['circuit', 'series']) for (const niveau of [1, 2, 3]) for (const minutes of [10, 20, 45]) for (const zones of [['haut'], ['bas'], ['tronc'], ['haut', 'bas', 'tronc']]) for (const dispo of [[], ['halteres'], ['halteres', 'banc', 'barre', 'poulie', 'machine', 'traction']]) for (let k = 0; k < 5; k++) {
    const g = C.generer({ minutes, zones, dispo, niveau, type }, EXERCICES);
    if (!g) { pb.push(`rien ${type} ${zones} ${dispo}`); continue; }
    if (g.items.some((i) => PAR_ID[i.ex].niv > niveau || !C.faisable(PAR_ID[i.ex], dispo))) pb.push('non faisable');
    if (new Set(g.items.map((i) => i.ex)).size !== g.items.length) pb.push('doublon');
    const d = C.duree(g, PAR_ID) / 60;
    if (type === 'circuit' && g.items.length > 3 && Math.abs(d - minutes) > 4.5) pb.push(`${minutes} min → ${d.toFixed(1)}`);
  }
  test('générateur : faisable, sans doublon, durée proche', !pb.length, [...new Set(pb)].slice(0, 5).join(' | '));
  for (const s of TOUS) for (const g of ['chauffe', 'etire']) { const a = C.accompagner(s.items, g, EXERCICES, PAR_ID); if (a.length < 2) pb.push(s.nom); }
  test('échauffement et étirements pour chaque programme', !pb.length, pb.join());
  test('déséquilibre', C.desequilibre(12, 6) && !C.desequilibre(12, 9) && !C.desequilibre(2, 0));
  const J = [{ d: +new Date(2026, 10, 5), duree: 600, items: [{ ex: 'squat-barre', sets: [{ kg: 80, reps: 5 }] }] }, { d: +new Date(2026, 11, 5), duree: 1200, items: [{ ex: 'squat-barre', sets: [{ kg: 90, reps: 5 }] }] }];
  const B = C.bilanMois(J, [{ d: '2026-11-20', bras: 34 }, { d: '2026-12-20', bras: 35 }], 2026, 11, PAR_ID);
  test('bilan du mois', B.seances === 1 && B.volume === 450 && B.records.length === 1 && B.ecarts.bras === 1 && B.jours[0] === 5);
}
