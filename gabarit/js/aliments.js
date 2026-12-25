// Calculs des repas, sans affichage : quantités, recherche, codes-barres, produits scannés.
export const facteur = (a, q) => (a.u === 'part' ? q : q / 100);
export function totaux(liste) { const t = { k: 0, p: 0, c: 0, l: 0 }; for (const r of liste) for (const x in t) t[x] += (r[x] || 0) * facteur(r, r.q); return t; }
export const simple = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
export function trouver(liste, texte) {
  const mots = simple(texte).split(' ').filter(Boolean);
  if (!mots.length) return liste;
  return liste.map((a) => { const n = simple(a.nom).split(' '); let s = 0; for (const m of mots) { const racine = m.length > 3 ? m.replace(/s$/, '') : m, i = n.findIndex((x) => x.startsWith(racine)); if (i < 0) return null; s += i; } return [s * 10 + n.length, a]; }).filter(Boolean).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
}
// Dernier chiffre des codes EAN et UPC : écarte les lectures et les saisies fausses.
export function codeValide(c) { if (!/^(\d{8}|\d{12,14})$/.test(c)) return false; const d = [...c].map(Number), cle = d.pop(); return (10 - (d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0) % 10)) % 10 === cle; }
// Lit la réponse d'Open Food Facts. Renvoie null si les calories manquent.
export function depuisOFF(code, p) {
  const n = p?.nutriments || {}, x = (k) => { const v = parseFloat(n[k]); return Number.isFinite(v) && v >= 0 ? v : null; }, borne = (c) => { const v = x(c); return v === null ? null : Math.min(100, v); };
  let k = x('energy-kcal_100g');
  if (k === null) { const j = x('energy-kj_100g') ?? x('energy_100g'); k = j === null ? null : j / 4.184; }
  const nom = (p?.product_name_fr || p?.product_name || p?.generic_name_fr || '').trim(), liquide = /\d\s*(ml|cl|dl|l)\b/i.test(p?.quantity || '') || p?.product_quantity_unit === 'ml', portion = parseFloat(p?.serving_quantity), tout = parseFloat(p?.product_quantity);
  const a = { code, nom: nom || `Produit ${code}`, marque: [p?.brands?.split(',')[0]?.trim(), p?.quantity].filter(Boolean).join(', '), k: k === null ? null : Math.round(k * 10) / 10, p: borne('proteins_100g'), c: borne('carbohydrates_100g'), l: borne('fat_100g'), u: liquide ? 'ml' : 'g', off: true };
  if (portion > 0 && portion < 2000) { a.ug = portion; a.ul = 'Portion'; }
  if (tout > 0) a.tout = tout;
  a.complet = a.k !== null && a.k <= 900;
  return a;
}
