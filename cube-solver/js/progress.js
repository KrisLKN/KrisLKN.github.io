// Suivi des formules. Règles choisies : apprise après 3 bonnes réponses de suite ;
// une erreur revient 3 questions plus tard, une bonne réponse 8 puis 15 questions plus tard.
export const LEARNED = 3;
const DELAY = [3, 8, 15];

export function createProgress(store) {
  let data = store.get('progres');
  if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
  const due = new Map();
  let count = 0, last = null;
  const status = (k) => (!data[k] ? 'new' : data[k].ok >= LEARNED ? 'learned' : 'review');
  return {
    status,
    summary(keys) {
      const out = { new: 0, review: 0, learned: 0 };
      keys.forEach((k) => out[status(k)]++);
      return out;
    },
    answer(k, right) {
      count++;
      const ok = right ? (data[k]?.ok || 0) + 1 : 0;
      data[k] = { ok };
      due.set(k, count + (DELAY[ok] ?? 30));
      store.set('progres', data);
    },
    mark(k, learned) { data[k] = { ok: learned ? LEARNED : 0 }; store.set('progres', data); },
    reset(keys) { keys.forEach((k) => { delete data[k]; due.delete(k); }); store.set('progres', data); },
    // D'abord ce qui est à revoir et arrivé à échéance, puis du nouveau, puis le reste.
    next(keys, random = Math.random) {
      const others = keys.length > 1 ? keys.filter((k) => k !== last) : keys, any = (l) => l[Math.floor(random() * l.length)];
      const review = others.filter((k) => status(k) === 'review');
      const ready = review.filter((k) => (due.get(k) ?? 0) <= count).sort((a, b) => data[a].ok - data[b].ok || (due.get(a) ?? 0) - (due.get(b) ?? 0));
      const fresh = others.filter((k) => status(k) === 'new');
      last = ready[0] ?? (fresh.length ? any(fresh) : review.length ? any(review) : any(others));
      return last;
    },
  };
}
