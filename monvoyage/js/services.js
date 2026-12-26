// Services en ligne, appelés seulement quand un écran en a besoin. Chaque réponse est gardée pour être relue hors connexion.
import { lireCache, ecrireCache } from './coffre.js';
import { sansAccent } from './dom.js';
import { distance, borne } from './geo.js';

const H = 36e5, J = 24 * H;
export const etat = { actif: true, usage: new Set() }; // actif : réglage « Services en ligne »
export class HorsLigne extends Error {}
const enCours = new Map();
// Donne la copie gardée si elle est assez récente, sinon demande au réseau, sinon l'ancienne copie.
export async function garder(k, duree, f, { forcer = false } = {}) {
  const c = await lireCache(k); if (c && !forcer && Date.now() - c.t < duree) return { ...c, frais: true };
  if (!etat.actif) { if (c) return { ...c, frais: false }; throw new HorsLigne('coupe'); }
  if (!enCours.has(k)) enCours.set(k, f().then((v) => { ecrireCache(k, v); return { v, t: Date.now(), frais: true }; }).finally(() => enCours.delete(k)));
  try { return await enCours.get(k); } catch (e) { if (c) return { ...c, frais: false }; throw e; }
}
export async function json(url, { ms = 15000, ...o } = {}) {
  if (!etat.actif) throw new HorsLigne('coupe'); const a = new AbortController(), t = setTimeout(() => a.abort(), ms);
  try { const r = await fetch(url, { ...o, signal: a.signal }); if (!r.ok) throw new Error(`réponse ${r.status}`); return await r.json(); } catch (e) { if (e.name === 'AbortError' || e instanceof TypeError) throw new HorsLigne(e.name === 'AbortError' ? 'lent' : 'reseau'); throw e; } finally { clearTimeout(t); }
}
export const direErreur = (e) => (e instanceof HorsLigne ? (e.message === 'coupe' ? 'Les services en ligne sont coupés dans tes réglages.' : e.message === 'lent' ? 'Le service met trop de temps à répondre. Réessaie dans un moment.' : 'Pas de connexion pour l’instant.') : 'Le service ne répond pas pour l’instant. Réessaie plus tard.');
const arr = (x, n = 3) => +x.toFixed(n), url = (b, o) => { const u = new URL(b); for (const k in o) if (o[k] !== undefined && o[k] !== null) u.searchParams.set(k, o[k]); return u; };
export const lienSur = (u) => { try { const x = new URL(/^https?:\/\//i.test(u) ? u : `https://${u}`); return ['https:', 'http:'].includes(x.protocol) ? x.href : null; } catch { return null; } };

/* ---- Nominatim (OpenStreetMap) : à la validation seulement, une demande par seconde au plus ---- */
let dernier = 0, file = Promise.resolve();
const TYPES = { hotel: 'hotel', guest_house: 'hotel', hostel: 'hotel', apartment: 'hotel', motel: 'hotel', resort: 'hotel', restaurant: 'resto', cafe: 'resto', fast_food: 'resto', bar: 'resto', pub: 'resto', aerodrome: 'transport', station: 'transport', ferry_terminal: 'transport', bus_station: 'transport' };
export const chercherEnLigne = (q) => garder(`nom:${sansAccent(q)}`, 30 * J, () => (file = file.catch(() => {}).then(async () => {
  const w = dernier + 1100 - Date.now(); if (w > 0) await new Promise((r) => setTimeout(r, w)); dernier = Date.now();
  const l = await json(url('https://nominatim.openstreetmap.org/search', { q, format: 'jsonv2', limit: 10, addressdetails: 1, 'accept-language': 'fr' })), vus = new Set();
  return l.map((x) => { const a = x.address || {}, nom = x.name || x.display_name.split(',')[0], ou = [a.suburb || a.neighbourhood, a.city || a.town || a.village || a.municipality, a.state].filter((y, i, t) => y && y !== nom && t.indexOf(y) === i).slice(0, 2).join(', '); return { nom, detail: ou, pays: (a.country_code || '').toUpperCase(), lat: arr(+x.lat, 6), lon: arr(+x.lon, 6), cat: TYPES[x.type] || (['tourism', 'historic', 'natural', 'leisure'].includes(x.category) ? 'visite' : null), genreOsm: x.type, ville: ['city', 'town', 'village', 'hamlet', 'administrative', 'suburb', 'municipality'].includes(x.type), boite: x.boundingbox?.map(Number), enLigne: true }; }).filter((x) => { const k = `${x.nom}${x.lat.toFixed(2)}${x.lon.toFixed(2)}`; if (vus.has(k) || !Number.isFinite(x.lat)) return false; vus.add(k); return true; });
}))).then((r) => r.v);

/* ---- Overpass (OpenStreetMap) ---- */
const REGIONS = { Europe: 'api', Africa: 'api-af', Asia: 'api-as', Oceania: 'api-oc' };
const serveurs = (lat, lon, region) => ['https://overpass.private.coffee/api/interpreter', `https://ovp.dresel.systems/${REGIONS[region] || (lat < 12.6 && lon > -82 ? 'api-sa' : lat < 23 && lon > -92.5 ? 'api-ca' : 'api-na')}/interpreter`];
async function overpass(q, lat, lon, region, ms = 32000) { let err; for (const s of serveurs(lat, lon, region)) { try { return (await json(s, { method: 'POST', body: new URLSearchParams({ data: q }), ms })).elements; } catch (e) { err = e; if (e.message === 'coupe') throw e; } } throw err; }
const CATS = {
  visite: ['nwr$["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|theme_park|aquarium)$"]["name"]', 'nwr$["historic"]["name"]["historic"!~"^(district|boundary_stone|milestone|wayside_cross|wayside_shrine|memorial|building|house)$"]', 'nwr$["historic"="memorial"]["name"]["wikidata"]', 'nwr$["natural"~"^(beach|peak|volcano|waterfall|cave_entrance)$"]["name"]', 'nwr$["leisure"~"^(park|garden|nature_reserve)$"]["name"]["wikidata"]', 'nwr$["amenity"~"^(marketplace|place_of_worship|theatre)$"]["name"]["wikidata"]', 'nwr$["amenity"="marketplace"]["name"]'],
  hotel: ['nwr$["tourism"~"^(hotel|guest_house|hostel|apartment|motel|chalet)$"]["name"]', 'nwr$["leisure"="resort"]["name"]'],
  resto: ['nwr$["amenity"~"^(restaurant|cafe|fast_food|bar|food_court|ice_cream)$"]["name"]'],
  utile: ['nwr$["amenity"~"^(hospital|clinic|pharmacy|police|bank|atm|bureau_de_change|post_office)$"]', 'nwr$["aeroway"="aerodrome"]["iata"]', 'nwr$["amenity"~"^(bus_station|ferry_terminal)$"]["name"]', 'nwr$["railway"="station"]["name"]'],
};
export const NOMS_OSM = { attraction: 'À voir', museum: 'Musée', gallery: 'Galerie', viewpoint: 'Point de vue', zoo: 'Zoo', theme_park: 'Parc d’attractions', aquarium: 'Aquarium', beach: 'Plage', peak: 'Sommet', volcano: 'Volcan', waterfall: 'Cascade', cave_entrance: 'Grotte', park: 'Parc', garden: 'Jardin', nature_reserve: 'Réserve naturelle', marketplace: 'Marché', place_of_worship: 'Lieu de culte', theatre: 'Théâtre', monument: 'Monument', memorial: 'Mémorial', castle: 'Château', ruins: 'Ruines', archaeological_site: 'Site archéologique', fort: 'Fort', palace: 'Palais', church: 'Église', mosque: 'Mosquée', temple: 'Temple', city_gate: 'Porte de ville', tomb: 'Tombeau', hotel: 'Hôtel', guest_house: 'Maison d’hôtes', hostel: 'Auberge', apartment: 'Appartement', motel: 'Motel', chalet: 'Chalet', resort: 'Complexe hôtelier', restaurant: 'Restaurant', cafe: 'Café', fast_food: 'Restauration rapide', bar: 'Bar', food_court: 'Espace restauration', ice_cream: 'Glacier', hospital: 'Hôpital', clinic: 'Clinique', pharmacy: 'Pharmacie', police: 'Police', bank: 'Banque', atm: 'Distributeur', bureau_de_change: 'Bureau de change', post_office: 'Poste', aerodrome: 'Aéroport', bus_station: 'Gare routière', ferry_terminal: 'Port, ferry', station: 'Gare' };
const lieuOsm = (e, cat) => { const t = e.tags || {}, genre = t.tourism && t.tourism !== 'yes' ? t.tourism : t.amenity || t.historic || t.natural || t.leisure || t.aeroway || t.railway, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon; if (!Number.isFinite(lat)) return null; const nom = t['name:fr'] || t.name || NOMS_OSM[genre]; return { id: `${e.type[0]}${e.id}`, nom, local: t.name && t.name !== nom ? t.name : '', genre: NOMS_OSM[genre] || (cat === 'visite' ? 'Site historique' : ''), cat: cat === 'utile' ? (['aerodrome', 'bus_station', 'ferry_terminal', 'station'].includes(genre) ? 'transport' : 'autre') : cat, lat: arr(lat, 6), lon: arr(lon, 6), connu: !!(t.wikipedia || t.wikidata), wiki: t.wikipedia || '', etoiles: +t.stars || 0, cuisine: t.cuisine || '', horaires: t.opening_hours || '', tel: t.phone || t['contact:phone'] || '', site: t.website || t['contact:website'] || '', adresse: [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), iata: t.iata || '' }; };
// Lieux autour d'un point. Le cercle s'élargit tant qu'il y a moins de 6 réponses.
export const autour = (lat, lon, cat, region, rayons = [1200, 4000, 14000]) => garder(`autour:${cat}:${arr(lat)},${arr(lon)}:${rayons[0]}`, 20 * J, async () => {
  let l = [], r = rayons[0];
  for (r of rayons) { const e = await overpass(`[out:json][timeout:25];(${CATS[cat].map((x) => `${x.replace('$', `(around:${r},${arr(lat, 5)},${arr(lon, 5)})`)};`).join('')});out center tags 160;`, lat, lon, region), vus = new Set(); l = e.map((x) => lieuOsm(x, cat)).filter((x) => { if (!x || !x.nom) return false; const k = `${sansAccent(x.nom)}${x.lat.toFixed(3)}`; if (vus.has(k)) return false; vus.add(k); return true; }); if (l.length >= 6) break; }
  for (const x of l) x.km = distance([lon, lat], [x.lon, x.lat]);
  return { rayon: r, l: l.sort((a, b) => (cat === 'visite' ? b.connu - a.connu : 0) || a.km - b.km).slice(0, 80) };
}).then((r) => ({ ...r.v, frais: r.frais, t: r.t }));
export const quartier = (lat, lon, region, r = 420) => garder(`quartier:${arr(lat, 4)},${arr(lon, 4)}:${r}`, 90 * J, async () => {
  const a = `(around:${r},${arr(lat, 5)},${arr(lon, 5)})`, dl = r / 111200, dc = dl / Math.cos((lat * Math.PI) / 180), e = await overpass(`[out:json][timeout:30];(way${a}["building"];relation${a}["building"]["type"="multipolygon"];way${a}["highway"]["area"!="yes"];way${a}["natural"~"^(water|beach|sand|wood|scrub|coastline|wetland)$"];relation${a}["natural"="water"];way${a}["landuse"~"^(grass|forest|meadow|recreation_ground|cemetery|orchard|farmland)$"];way${a}["leisure"~"^(park|garden|pitch|swimming_pool|playground)$"];way${a}["waterway"~"^(river|stream|canal)$"];node${a}["natural"="tree"];node${a}["name"]["tourism"];node${a}["name"]["amenity"~"^(restaurant|cafe|bar|place_of_worship|marketplace|hospital|pharmacy)$"];);out geom(${[lat - dl * 1.15, lon - dc * 1.15, lat + dl * 1.15, lon + dc * 1.15].map((x) => x.toFixed(5)).join(',')}) qt;`, lat, lon, region, 45000);
  const g = (p) => p.map((q) => q && [arr((q.lon - lon) * 111200 * Math.cos((lat * Math.PI) / 180), 1), arr((q.lat - lat) * 111200, 1)]), garde = ['building', 'building:levels', 'height', 'roof:shape', 'highway', 'natural', 'landuse', 'leisure', 'waterway', 'name', 'name:fr', 'tourism', 'amenity', 'building:colour'];
  // Une ligne qui sort de la zone revient en plusieurs morceaux : on ne relie pas les bouts entre eux.
  const morceaux = (l) => { const t = [[]]; for (const q of l) { if (q) t.at(-1).push(q); else if (t.at(-1).length) t.push([]); } return t.filter((m) => m.length > 1); }, ligne = (x) => x.type === 'way' && (x.tags?.highway || x.tags?.waterway || x.tags?.natural === 'coastline');
  return e.flatMap((x) => (ligne(x) ? morceaux(x.geometry || []).map((m) => ({ ...x, geometry: m })) : [x])).map((x) => ({ y: x.type[0], i: x.id, t: Object.fromEntries(garde.filter((k) => x.tags?.[k]).map((k) => [k, x.tags[k]])), ...(x.type === 'node' ? { p: g([x])[0] } : x.type === 'way' ? { g: g((x.geometry || []).filter(Boolean)) } : { m: (x.members || []).filter((m) => m.geometry && m.type === 'way').map((m) => [m.role === 'inner' ? 1 : 0, g(m.geometry.filter(Boolean))]) }) }));
}).then((r) => r.v);

/* ---- Météo : Open-Meteo ---- */
const CODES = [[0, 'Ciel dégagé', 'soleil'], [1, 'Plutôt dégagé', 'soleil'], [2, 'Partiellement nuageux', 'voile'], [3, 'Couvert', 'nuage'], [48, 'Brouillard', 'brume'], [57, 'Bruine', 'pluie'], [67, 'Pluie', 'pluie'], [77, 'Neige', 'neige'], [82, 'Averses', 'pluie'], [86, 'Averses de neige', 'neige'], [99, 'Orage', 'orage']];
export const temps = (c, nuit) => { const [, nom, i] = CODES.find(([n]) => c <= n) || CODES[3]; return { nom, icone: nuit && i === 'soleil' ? 'lune' : i }; };
export const meteo = (lat, lon) => garder(`meteo:${arr(lat, 2)},${arr(lon, 2)}`, H, async () => { const r = await json(url('https://api.open-meteo.com/v1/forecast', { latitude: arr(lat), longitude: arr(lon), current: 'temperature_2m,weather_code,is_day', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum', timezone: 'auto', forecast_days: 16 })); return { tz: r.timezone, la: { t: r.current.temperature_2m, code: r.current.weather_code, nuit: !r.current.is_day }, jours: r.daily.time.map((j, i) => ({ j, code: r.daily.weather_code[i], max: r.daily.temperature_2m_max[i], min: r.daily.temperature_2m_min[i], pluie: r.daily.precipitation_sum[i] })) }; });
const moyenne = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null), annees = () => { const a = new Date().getFullYear(); return [a - 3, a - 1]; };
// Mois par mois, d'après les relevés des trois dernières années complètes. Un jour de pluie : au moins 1 mm (convention courante).
export const climat = (lat, lon) => garder(`climat:${arr(lat, 1)},${arr(lon, 1)}:${annees()[1]}`, 400 * J, async () => {
  const [a, b] = annees(), r = (await json(url('https://archive-api.open-meteo.com/v1/archive', { latitude: arr(lat, 2), longitude: arr(lon, 2), start_date: `${a}-01-01`, end_date: `${b}-12-31`, daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum', timezone: 'auto' }), { ms: 25000 })).daily;
  return { de: a, a: b, mois: Array.from({ length: 12 }, (_, m) => { const i = r.time.map((t, k) => (+t.slice(5, 7) === m + 1 ? k : -1)).filter((k) => k >= 0), v = (k) => i.map((x) => r[k][x]).filter((x) => x !== null), p = v('precipitation_sum'); return { max: moyenne(v('temperature_2m_max')), min: moyenne(v('temperature_2m_min')), pluie: p.length ? (p.filter((x) => x >= 1).length / p.length) * (i.length / (b - a + 1)) : null, mm: p.length ? p.reduce((x, y) => x + y, 0) / (b - a + 1) : null }; }) };
}).then((r) => r.v);
// Un même mois dans plusieurs lieux d'un coup, pour comparer.
export const climatMois = (points, m) => garder(`mois:${m}:${points.map((p) => `${arr(p.lat, 1)},${arr(p.lon, 1)}`).join(';')}:${annees()[1]}`, 400 * J, async () => {
  const [a, b] = annees(), mm = String(m + 1).padStart(2, '0'), an = Array.from({ length: b - a + 1 }, (_, i) => a + i), fin = (y) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const reps = await Promise.all(an.map((y) => json(url('https://archive-api.open-meteo.com/v1/archive', { latitude: points.map((p) => arr(p.lat, 2)).join(','), longitude: points.map((p) => arr(p.lon, 2)).join(','), start_date: `${y}-${mm}-01`, end_date: `${y}-${mm}-${fin(y)}`, daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum', timezone: 'auto' }), { ms: 25000 }).then((r) => (Array.isArray(r) ? r : [r]))));
  return points.map((_, i) => { const v = (k) => reps.flatMap((r) => r[i].daily[k]).filter((x) => x !== null), p = v('precipitation_sum'); return { max: moyenne(v('temperature_2m_max')), min: moyenne(v('temperature_2m_min')), pluie: p.length ? (p.filter((x) => x >= 1).length / p.length) * fin(b) : null }; });
}).then((r) => r.v);
export const temperatures = (points) => garder(`temp:${points.length}`, H, async () => { const l = []; for (let i = 0; i < points.length; i += 60) { const p = points.slice(i, i + 60), r = await json(url('https://api.open-meteo.com/v1/forecast', { latitude: p.map((x) => arr(x[2], 2)).join(','), longitude: p.map((x) => arr(x[1], 2)).join(','), current: 'temperature_2m' }), { ms: 25000 }); l.push(...(Array.isArray(r) ? r : [r]).map((x) => x.current?.temperature_2m ?? null)); } return l; });

/* ---- Wikipédia et Wikimedia Commons ---- */
const texteDe = (x) => (x ? new DOMParser().parseFromString(String(x), 'text/html').body.textContent.replace(/\s+/g, ' ').trim() : '');
const PROPS = { action: 'query', format: 'json', origin: '*', redirects: 1, prop: 'extracts|coordinates|pageimages|info|pageprops', exintro: 1, explaintext: 1, exlimit: 'max', piprop: 'thumbnail|name', pithumbsize: 960, inprop: 'url', ppprop: 'disambiguation|wikibase_item' };
const phrases = (t, n = 420) => { t = t.replace(/\s*\([^()]*(?:\/|prononc|API|écouter)[^()]*\)/g, '').replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1').trim(); if (t.length <= n) return t; const c = t.slice(0, n), p = Math.max(c.lastIndexOf('. '), c.lastIndexOf('! '), c.lastIndexOf('? ')); return p > n * 0.4 ? c.slice(0, p + 1) : `${c.slice(0, c.lastIndexOf(' '))}…`; };
export const resume = (x) => garder(`wiki:${sansAccent(x.nom)}:${arr(x.lat, 1)},${arr(x.lon, 1)}`, 60 * J, async () => {
  const nom = x.nom.replace(/ \(.*\)/, ''), tol = x.estPays ? 1e5 : x.ville ? 40 : 15;
  for (const lang of ['fr', 'en']) {
    const base = `https://${lang}.wikipedia.org/w/api.php`, bon = (p) => { if (!p || p.missing !== undefined || p.pageprops?.disambiguation !== undefined || !p.extract) return false; const c = p.coordinates?.[0]; return x.estPays || (c && distance([c.lon, c.lat], [x.lon, x.lat]) <= tol); };
    let l = Object.values((await json(url(base, { ...PROPS, titles: [...new Set([x.wiki?.startsWith(`${lang}:`) ? x.wiki.slice(3) : nom, nom])].join('|') }))).query?.pages || {}), p = l.find(bon);
    if (!p && !x.estPays) { l = Object.values((await json(url(base, { ...PROPS, generator: 'search', gsrlimit: 8, gsrsearch: `${nom} nearcoord:${tol}km,${arr(x.lat, 4)},${arr(x.lon, 4)}` }))).query?.pages || {}); const q = sansAccent(nom); p = l.filter(bon).filter((y) => { const t = sansAccent(y.title); return t.includes(q) || q.includes(t.replace(/ .*/, '')) && t.length > 3; }).sort((a, b) => a.index - b.index)[0]; }
    if (p) return { titre: p.title, texte: phrases(p.extract), url: p.fullurl, lang, image: p.thumbnail?.source || null, fichier: p.pageimage || null };
  }
  return null;
}).then((r) => r.v);
const image = (p) => { const i = p.imageinfo?.[0]; if (!i || !/jpe?g|png|webp/.test(i.mime) || !i.thumburl) return null; const m = i.extmetadata || {}; return { mini: i.thumburl, page: i.descriptionurl, w: i.thumbwidth, h: i.thumbheight, auteur: texteDe(m.Artist?.value).slice(0, 70) || 'Auteur non précisé', licence: texteDe(m.LicenseShortName?.value) || 'Licence sur la page', licenceUrl: m.LicenseUrl?.value || '', legende: texteDe(m.ImageDescription?.value).slice(0, 160), titre: p.title.replace(/^File:|\.\w+$/g, '') }; };
const INFO = { action: 'query', format: 'json', origin: '*', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: 960, iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|ImageDescription', iiextmetadatalanguage: 'fr' };
export const images = (x) => garder(`photos:${sansAccent(x.nom)}:${arr(x.lat, 1)},${arr(x.lon, 1)}`, 60 * J, async () => {
  const base = 'https://commons.wikimedia.org/w/api.php', nom = x.nom.replace(/ \(.*\)/, '').replace(/"/g, ''), km = x.estPays ? 0 : x.ville ? 25 : x.genre === 'ile' || x.genre === 'nature' ? 40 : 4, q = async (s, n = 12) => Object.values((await json(url(base, { ...INFO, generator: 'search', gsrnamespace: 6, gsrlimit: n, gsrsearch: s }))).query?.pages || {}).sort((a, b) => a.index - b.index).map(image).filter((i) => i && i.w >= i.h * 0.6);
  const w = await resume(x).catch(() => null), l = []; if (w?.fichier) l.push(...Object.values((await json(url(base, { ...INFO, titles: `File:${w.fichier}` }))).query?.pages || {}).map(image).filter(Boolean));
  const pres = km ? ` nearcoord:${km}km,${arr(x.lat, 4)},${arr(x.lon, 4)}` : '';
  l.push(...await q(`"${nom}"${pres} filetype:bitmap filew:>1200`)); if (l.length < 4 && km) l.push(...await q(`nearcoord:${Math.max(2, km / 3)}km,${arr(x.lat, 4)},${arr(x.lon, 4)} filetype:bitmap filew:>1200`, 8)); if (!l.length) l.push(...await q(`"${nom}" filetype:bitmap filew:>1200`, 8));
  const vus = new Set(); return l.filter((i) => !vus.has(i.page) && vus.add(i.page)).slice(0, 12);
}).then((r) => r.v);
// Une image gardée en entier, pour la revoir hors connexion.
export const imageGardee = (u) => garder(`image:${u}`, 400 * J, async () => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); const b = await r.blob(); return new Promise((ok, ko) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = ko; f.readAsDataURL(b); }); }).then((r) => r.v);

/* ---- Taux de change ---- */
// Parités fixes : 1 € vaut toujours ces montants (franc CFA, franc comorien, franc Pacifique).
export const FIXES = { EUR: 1, XOF: 655.957, XAF: 655.957, KMF: 491.96775, XPF: 119.331742 };
export const taux = () => garder('taux', 20 * H, async () => { const r = await json('https://open.er-api.com/v6/latest/EUR'); if (r.result !== 'success') throw new Error('taux'); return { t: r.time_last_update_unix * 1000, r: { ...r.rates, ...FIXES } }; }).then((r) => r.v).catch(() => ({ t: 0, r: FIXES }));
export const convertir = (v, de, vers, t) => (de === vers ? v : t?.[de] && t?.[vers] ? (v / t[de]) * t[vers] : null);
export const LIENS = { osm: 'https://www.openstreetmap.org/copyright', meteo: 'https://open-meteo.com/', taux: 'https://www.exchangerate-api.com' };
export { borne };
