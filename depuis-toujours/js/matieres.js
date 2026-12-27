// Les 13 matières de la Terre, une par époque.
// Chaque matière est une fonction GLSL : elle reçoit un point de la Terre et rend sa couleur.

export const COMMUN = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D altA, altB, penA, penB, coteA, coteB, gros1, gros2, etA, etB, palA, palB, villes;
uniform vec3 uChoix; // numéro de l'État choisi dans chaque image, et force du choix
uniform float uMotif, mRel, mEt, uMer, uT, uEtats, uGlace, uPhase, uAlt, uDpr, mG1, mG2, uFlou, uLoin;
uniform vec4 uG1, uG2; // image de détail : ouest, sud, largeur, hauteur, en degrés
float gPx; // taille d'un pixel, en radians
uniform vec3 uSoleil, uOeil;
uniform vec4 uFoyers[9];

struct Pt { vec3 p; vec2 uv; float h, c, et, id, bord, dif, brillant, px, terre; vec3 n, v; };

float h1(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * bruit(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= .5; } return s; }
// Cellules : (distance au centre, distance au bord, numéro)
vec3 cellules(vec3 x){
  vec3 i = floor(x), f = fract(x); float a = 8., b = 8., id = 0.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int w = -1; w <= 1; w++) {
    vec3 g = vec3(w, y, z), k = i + g, o = vec3(h1(k), h1(k + 7.1), h1(k + 13.7));
    float d = length(g + o - f);
    if (d < a) { b = a; a = d; id = h1(k + 3.3); } else if (d < b) b = d;
  }
  return vec3(a, b - a, id);
}
vec2 versUv(vec3 p){ return vec2(atan(-p.z, p.x) / 6.2831853 + .5, asin(clamp(p.y, -1., 1.)) / 3.14159265 + .5); }
vec3 versP(vec2 uv){ float lo = (uv.x - .5) * 6.2831853, la = (uv.y - .5) * 3.14159265; return vec3(cos(la) * cos(lo), sin(la), -cos(la) * sin(lo)); }
// Lecture lissée de près, et moyenne des points voisins de loin : pas de carrés, pas de scintillement
float lisse(sampler2D s, vec2 uv, float largeur, float mini){
  vec2 r = vec2(textureSize(s, 0)); float n = max(log2(gPx * r.x / largeur), max(uFlou, mini));
  if (n > .3) return textureLod(s, uv, n).r;
  vec2 q = uv * r + .5, i = floor(q), f = fract(q); f = f * f * f * (f * (f * 6. - 15.) + 10.); return textureLod(s, (i + f - .5) / r, 0.).r;
}
float lisse(sampler2D s, vec2 uv, float largeur){ return lisse(s, uv, largeur, 0.); }
const float TOUR = 6.2831853;
// Place d'un point dans une image de détail, avec un bord fondu
float dans(vec2 uv, vec4 g, out vec2 q){
  float x = (uv.x - .5) * 360. - g.x; x -= 360. * floor(x / 360.); q = vec2(x / g.z, ((uv.y - .5) * 180. - g.y) / g.w); vec2 b = min(q, 1. - q);
  return smoothstep(0., .10, min(b.x, b.y));
}
// Quatre bandes l'une sous l'autre : altitude, pente est, pente nord, distance à la côte
float bande(sampler2D s, vec2 q, float k, vec4 g){ return lisse(s, vec2(clamp(q.x, .001, .999), (3. - k + clamp(q.y, .002, .998)) / 4.), radians(g.z), k > 2.5 ? 1.3 : 0.); }
float champ(vec2 uv, float v, float k){
  vec2 q; float a; if (mG1 > 0.) { a = dans(uv, uG1, q) * mG1; if (a > 0.) v = mix(v, bande(gros1, q, k, uG1), a); }
  if (mG2 > 0.) { a = dans(uv, uG2, q) * mG2; if (a > 0.) v = mix(v, bande(gros2, q, k, uG2), a); } return v;
}
// 128 = niveau de la mer ; racine carrée de l'altitude, 8 000 m au plus
float altitude(vec2 uv){
  float v = mix(lisse(altA, uv, TOUR), lisse(altB, uv, TOUR), mRel); v = champ(uv, v, 0.) * 255. - 128.;
  return (v >= 0. ? v * v / 16129. : -v * v / 16384.) * 8000. - uMer;
}
// Distance à la côte en degrés, positive dans les terres
float cote(vec2 uv){ float v = mix(lisse(coteA, uv, TOUR, 1.), lisse(coteB, uv, TOUR, 1.), mRel); v = champ(uv, v, 3.) * 2. - 1.004; return sign(v) * v * v * 10.; }
// Pente du terrain, en mètres par mètre, vers l'est et vers le nord
vec2 pente(vec2 uv){
  vec2 h = vec2(uv.x, .5 + clamp(uv.y, .001, .999) * .5), b = vec2(uv.x, clamp(uv.y, .001, .999) * .5);
  vec2 v = mix(vec2(lisse(penA, h, TOUR), lisse(penA, b, TOUR)), vec2(lisse(penB, h, TOUR), lisse(penB, b, TOUR)), mRel);
  v = vec2(champ(uv, v.x, 1.), champ(uv, v.y, 2.)) * 2. - 1.004; return sign(v) * v * v * .5;
}
float brutEtat(vec2 q, bool b){ vec2 r = vec2(2048., 1024.); vec2 uv = (q + .5) / r; return floor((b ? textureLod(etB, uv, 0.).r : textureLod(etA, uv, 0.).r) * 255. + .5); }
// Teinte d'un État, de 1 à 12
float teinteDe(float id, bool b){ ivec2 k = ivec2(int(id + .5), 0); return id < .5 ? 0. : floor((b ? texelFetch(palB, k, 0).r : texelFetch(palA, k, 0).r) * 255. + .5); }
// Numéro de l'État qui tient ce point (0 = personne), avec un contour lissé
float etat(vec2 uv, bool nouveau){
  vec2 q = uv * vec2(2048., 1024.) - .5, i = floor(q), f = smoothstep(0., 1., fract(q));
  float a = brutEtat(i, nouveau), b = brutEtat(i + vec2(1, 0), nouveau), c = brutEtat(i + vec2(0, 1), nouveau), d = brutEtat(i + vec2(1, 1), nouveau);
  float wa = (1. - f.x) * (1. - f.y), wb = f.x * (1. - f.y), wc = (1. - f.x) * f.y, wd = f.x * f.y;
  float A = wa + (b == a ? wb : 0.) + (c == a ? wc : 0.) + (d == a ? wd : 0.);
  float B = wb + (c == b ? wc : 0.) + (d == b ? wd : 0.), C = wc + (d == c ? wd : 0.);
  return A >= B && A >= C && A >= wd ? a : B >= C && B >= wd ? b : C >= wd ? c : d;
}
// Les frontières d'une date à l'autre gagnent comme une tache d'encre
bool nouveauIci(vec3 p){ return bruit(p * 9.) * .7 + bruit(p * 31.) * .3 < mEt * 1.3 - .15; }
float frontiere(vec3 p, vec2 uv, float et, float w, bool nv){
  float c = max(.12, cos((uv.y - .5) * 3.14159)); vec2 d = vec2(w / 6.2831853 / c, w / 3.14159265); float s = 0.;
  s += step(.5, abs(etat(uv + vec2(d.x, 0.), nv) - et)); s += step(.5, abs(etat(uv - vec2(d.x, 0.), nv) - et));
  s += step(.5, abs(etat(uv + vec2(0., d.y), nv) - et)); s += step(.5, abs(etat(uv - vec2(0., d.y), nv) - et));
  return min(1., s * .5);
}
// Rangées qui suivent les parallèles : (numéro de case, position dans la case, centre)
void rangees(vec2 uv, float t, out vec2 id, out vec2 q, out vec2 centre){
  float la = (uv.y - .5) * 180., r = floor(la / t), n = max(1., floor(360. * cos(radians((r + .5) * t)) / t)), dec = h2(vec2(r, 3.)) ;
  float x = fract(uv.x + dec) * n, k = floor(x);
  id = vec2(k, r); q = vec2(x - k, la / t - r) - .5; centre = vec2(fract((k + .5) / n - dec), (r + .5) * t / 180. + .5);
}
// Taille qui double quand on s'éloigne, pour garder le même grain à l'écran
float palier(float base, out float m){ float l = log2(uAlt / 8000.); m = smoothstep(.72, 1., fract(l)); return base * uMotif * exp2(floor(l)); }
float glace(vec3 p){
  if (uGlace <= 0.) return 0.;
  vec3 a = versP(vec2(.5 - 85. / 360., .5 + 62. / 180.)), b = versP(vec2(.5 - 122. / 360., .5 + 56. / 180.)), c = versP(vec2(.5 + 22. / 360., .5 + 64. / 180.)), d = versP(vec2(.5 - 41. / 360., .5 + 72. / 180.)), e = versP(vec2(.5 - 5. / 360., .5 + 57. / 180.));
  float s = max(max(dot(p, a) - cos(.40), dot(p, b) - cos(.17)), max(max(dot(p, c) - cos(.21), dot(p, d) - cos(.19)), max(dot(p, e) - cos(.06), -p.y - .925)));
  return smoothstep(-.012, .012, s + (bruit(p * 22.) - .5) * .03 - (1. - uGlace) * .08);
}
`;

const M = {};

M.magma = /* glsl */ `
vec3 matiere(Pt s){
  vec3 q = s.p * 5. + fbm(s.p * 3. + uT * .02) * 1.6; vec3 v = cellules(q);
  float chaud = 1. - smoothstep(1.6, 2.7, uPhase), refroidi = smoothstep(0., 2., uPhase);
  float faille = 1. - smoothstep(.02, mix(.42, .10, refroidi), v.y), veine = 1. - smoothstep(0., .05, abs(fbm(s.p * 9. - uT * .015) - .5));
  vec3 croute = mix(vec3(.16, .055, .035), vec3(.05, .045, .05), refroidi) * (.5 + fbm(s.p * 22.)) * (.55 + s.dif * .9);
  float feu = clamp(faille + veine * .45 * (1. - refroidi * .7), 0., 1.) * chaud;
  vec3 lave = croute * (1. - feu) + mix(vec3(.80, .09, .01), vec3(1., .66, .20), feu * feu) * feu * 1.12;
  // Une Terre imaginée : personne ne connaît la forme de ces continents
  float g = fbm(s.p * 2.1 + 4.) + .22 * fbm(s.p * 9.) - mix(.735, .64, smoothstep(2., 5., uPhase));
  float t = smoothstep(-.006, .006, g), rouille = smoothstep(3.7, 4.8, uPhase);
  vec3 mer = mix(vec3(.13, .20, .13), vec3(.04, .19, .31), rouille) * (.65 + .5 * s.dif) + vec3(.35, .42, .38) * s.brillant * .35;
  mer = mix(mer, mix(vec3(.28, .36, .20), vec3(.16, .46, .50), rouille), smoothstep(-.05, 0., g) * .6);
  vec3 sol = mix(vec3(.20, .17, .16), vec3(.47, .22, .12), rouille) * (.45 + .9 * s.dif) * (.7 + .6 * fbm(s.p * 26.));
  vec3 monde = mix(mer, sol, t);
  float gel = smoothstep(5.05, 5.55, uPhase) * (1. - smoothstep(6.05, 6.7, uPhase)), f = cellules(s.p * 11.).y;
  float blanc = smoothstep(0., .2, gel * 1.35 - abs(1. - abs(s.p.y) * 1.02) * .98 + (bruit(s.p * 12.) - .5) * .12);
  monde = mix(monde, mix(vec3(.55, .72, .82), vec3(.93, .96, .98), smoothstep(.0, .06, f)) * (.6 + .5 * s.dif), blanc);
  float nuages = smoothstep(.52, .78, fbm(s.p * 3.4 + vec3(uT * .012, 0., 0.) + fbm(s.p * 7.))) * smoothstep(2.4, 3.4, uPhase);
  monde = mix(monde, vec3(.92, .88, .82) * (.65 + .4 * s.dif), nuages * .5 * (1. - blanc));
  return mix(monde, lave, chaud);
}`;

M.ardoise = /* glsl */ `
float ammonite(vec2 uv, float t, float graine, out float creux){
  vec2 id, q, c; rangees(uv, t, id, q, c); float k = h2(id + graine); creux = 0.;
  if (k > .34) return 0.;
  q -= (vec2(h2(id + 5.), h2(id + 9.)) - .5) * .35; float r = length(q), R = .13 + .17 * h2(id + 2.); if (r > R) return 0.;
  float a = atan(q.y, q.x) + k * 40., sp = fract(a / 6.2831853 + log(r / R + .0001) * 1.05), spire = smoothstep(0., .16, sp) * smoothstep(1., .84, sp);
  creux = (sp - .5) * 1.4 + .55 * sin(a * 21. + sp * 3.) * spire; return smoothstep(R, R * .93, r) * (.45 + .55 * spire);
}
vec3 matiere(Pt s){
  float feuille = bruit(s.p * vec3(9., 70., 9.)), fil = bruit(s.p * vec3(34., 260., 34.));
  vec3 fond = mix(vec3(.105, .135, .165), vec3(.175, .215, .25), feuille * .7 + fil * .3) * (.62 + .62 * s.dif) + vec3(.5, .58, .66) * s.brillant * .20;
  float strate = abs(fract(textureLod(altA, s.uv, 4.).r * 13. + fbm(s.p * 7.) * 1.6 + fil * .10) - .5) * 2.;
  vec3 pierre = mix(vec3(.60, .575, .52), vec3(.76, .73, .665), feuille * .5 + fil * .3) * (.34 + .92 * s.dif);
  pierre *= .82 + .18 * smoothstep(.0, .30, strate); pierre = mix(pierre, vec3(.55, .30, .16) * (.4 + .8 * s.dif), smoothstep(.62, .82, fbm(s.p * 7.)) * .5);
  float cr, cr2; float am = ammonite(s.uv, 17., 1., cr), am2 = ammonite(s.uv + vec2(.013, .021), 6.5, 11., cr2) * .8;
  fond = mix(fond, mix(vec3(.20, .23, .25), vec3(.46, .47, .45), .5 + .5 * cr) * (.55 + .6 * s.dif), am * .62); fond = mix(fond, mix(vec3(.15, .18, .2), vec3(.38, .39, .38), .5 + .5 * cr2), am2 * .5);
  vec3 c = mix(fond, pierre, s.terre);
  c *= 1. - .55 * smoothstep(.55, .0, abs(s.c + .12)) * (1. - s.terre); return c;
}`;

M.jungle = /* glsl */ `
vec3 matiere(Pt s){
  float haut = smoothstep(-3200., -40., s.h); vec3 mer = mix(vec3(.015, .135, .175), vec3(.03, .27, .30), haut); mer = mix(mer, vec3(.20, .60, .55), smoothstep(-260., -5., s.h) * .85);
  float vague = bruit(s.p * 160. + vec3(uT * .25, 0., uT * .1)); mer *= .72 + .42 * s.dif + .08 * vague; mer += vec3(1., .95, .8) * pow(s.brillant, 1.4) * (.25 + .35 * vague);
  float m; float t = palier(1., m); vec3 a = cellules(s.p * 74. / t), b = cellules(s.p * 37. / t); vec3 v = mix(a, b, m);
  float bosse = 1. - smoothstep(0., .75, v.x), humide = fbm(s.p * 4. + 2.);
  vec3 vert = mix(vec3(.030, .125, .045), vec3(.30, .47, .12), bosse * (.45 + .6 * s.dif)); vert = mix(vert, vec3(.52, .56, .16) * (.35 + .75 * s.dif), v.z * smoothstep(.45, .72, humide) * .8);
  vec3 sec = mix(vec3(.52, .37, .19), vec3(.72, .56, .33), v.z) * (.35 + .8 * s.dif); float aride = smoothstep(.50, .66, fbm(s.p * 2.4 + 8.) + smoothstep(5., 10., s.c) * .13);
  vec3 sol = mix(vert, sec, aride); sol = mix(sol, vec3(.42, .36, .30) * (.3 + .95 * s.dif), smoothstep(1500., 2900., s.h)); sol = mix(sol, vec3(.86, .85, .82) * (.4 + .7 * s.dif), smoothstep(3900., 5200., s.h));
  sol = mix(vec3(.88, .77, .53) * (.55 + .5 * s.dif), sol, smoothstep(.05, .34, s.c + (v.z - .5) * .16));
  vec3 c = mix(mer, sol, s.terre); float brume = smoothstep(.50, .80, fbm(s.p * 5. + vec3(uT * .015, 0., 0.))) * .34; return mix(c, vec3(.90, .92, .82), brume * (.5 + .5 * s.dif));
}`;

M.ocre = /* glsl */ `
vec3 matiere(Pt s){
  float g = fbm(s.p * 4.), fin = fbm(s.p * 30.), coulure = bruit(s.p * vec3(60., 5., 60.));
  vec3 roche = mix(vec3(.55, .43, .31), vec3(.86, .74, .57), g * .85 + fin * .25) * (.80 + .22 * coulure); roche *= .82 + .3 * smoothstep(.02, .10, abs(fbm(s.p * 8. + 3.) - .5));
  float m; float t = palier(1., m); float pt = mix(bruit(s.p * 260. / t), bruit(s.p * 130. / t), m), souffle = mix(bruit(s.p * 70. / t), bruit(s.p * 35. / t), m);
  float bord = smoothstep(-.75, .45, s.c + (souffle - .5) * 1.1), dens = bord * (.62 + .38 * fbm(s.p * 9.));
  vec3 ocre = mix(vec3(.36, .115, .05), vec3(.60, .27, .11), fbm(s.p * 13.) * .8 + souffle * .3); float couvre = smoothstep(.78 - dens * .62, 1.10 - dens * .62, pt * .50 + .30 + g * .28); vec3 c = mix(roche, ocre * (.48 + .80 * g + .30 * fin), couvre * (.62 + .30 * smoothstep(.30, .62, fbm(s.p * 6. + 9.))));
  float relief = smoothstep(.0, .28, abs(s.dif - .62)) ; c *= mix(1., .72 + .55 * s.dif, s.terre);
  float trait = 1. - smoothstep(.02, .16 + .22 * souffle, abs(s.c + (souffle - .5) * .30)); c = mix(c, vec3(.09, .065, .055), trait * smoothstep(.22, .52, pt + .18) * .88);
  float mont = smoothstep(1400., 2600., s.h) * smoothstep(.44, .60, pt); c = mix(c, vec3(.16, .10, .08), mont * .55);
  float gl = glace(s.p); c = mix(c, vec3(.96, .93, .87) * (.88 + .16 * fin), gl * smoothstep(.20, .46, pt + gl * .30) * .95);
  float torche = pow(clamp(dot(s.p, normalize(uOeil)), 0., 1.), 1.6) * (.93 + .07 * sin(uT * 7.) * sin(uT * 3.1)); return c * (vec3(.17, .125, .10) + vec3(1.06, .93, .74) * torche);
}`;

M.argile = /* glsl */ `
vec3 matiere(Pt s){
  float doigt = sin(fbm(s.p * 5.) * 26. + s.p.y * 14.) * .5 + .5, grain = bruit(s.p * 180.);
  vec3 mouillee = mix(vec3(.27, .155, .115), vec3(.40, .235, .17), doigt * .5 + .2) * (.55 + .62 * s.dif) + vec3(1., .86, .74) * pow(s.brillant, 1.7) * (.40 + .25 * doigt);
  vec3 seche = mix(vec3(.70, .42, .275), vec3(.86, .60, .42), fbm(s.p * 11.) * .8 + grain * .2) * (.30 + .92 * s.dif); float craq = cellules(s.p * 46.).y; seche *= .84 + .16 * smoothstep(0., .09, craq);
  vec3 c = mix(mouillee, seche, s.terre);
  float boudin = 1. - smoothstep(0., .42, abs(s.c + .10)); c = mix(c, vec3(.80, .52, .36) * (.45 + .75 * s.dif) * (.8 + .4 * sin(clamp((s.c + .10) / .42, -1., 1.) * 1.5 + 1.)), boudin * .75);
  float champs = 0.; for (int i = 0; i < 9; i++) if (uFoyers[i].w > 0.) champs = max(champs, smoothstep(cos(uFoyers[i].w), cos(uFoyers[i].w * .55), dot(s.p, uFoyers[i].xyz) - (bruit(s.p * 16.) - .5) * .02));
  if (champs > 0. && s.terre > .5) {
    vec2 id, q, ce; float m; float t = palier(1.7, m); rangees(s.uv, t, id, q, ce); float k = h2(id), sens = h2(id + 4.); float sillon = sin((sens > .5 ? q.x : q.y + q.x * .3) * 44.) * .5 + .5;
    vec3 champ = k < .36 ? vec3(.86, .66, .22) : k < .66 ? vec3(.46, .54, .19) : k < .84 ? vec3(.62, .38, .20) : vec3(.72, .70, .38); champ *= (.62 + .38 * sillon) * (.42 + .75 * s.dif);
    float haie = smoothstep(.5, .45, max(abs(q.x), abs(q.y))); c = mix(c, mix(vec3(.25, .17, .10), champ, haie), champs * smoothstep(.1, .5, s.c) * (1. - smoothstep(1400., 2300., s.h)) * step(.12, k * champs + champs * .6));
  }
  float gl = glace(s.p); return mix(c, vec3(.93, .94, .93) * (.65 + .4 * s.dif), gl);
}`;

M.tablette = /* glsl */ `
float coin(vec2 q, float a){ q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; q.y += .10; float tete = max(abs(q.x) * 1.15 + q.y * .62 - .16, -q.y - .02), queue = max(abs(q.x) - .035 * (1. - clamp(-q.y / .42, 0., 1.)), abs(q.y + .20) - .22); return min(tete, queue); }
float ecriture(vec2 uv, float t){
  vec2 id, q, c; rangees(uv, t, id, q, c); float d = 1.;
  for (int i = 0; i < 3; i++) { float k = h2(id + float(i) * 17.); if (k < .16) continue; vec2 o = vec2((float(i) - 1.) * .30 + (h2(id + float(i) * 5. + 1.) - .5) * .12, (h2(id + float(i) * 9. + 2.) - .5) * .34); d = min(d, coin((q - o) * 1.25, k < .52 ? 0. : k < .82 ? -1.5708 : .8)); }
  float ligne = abs(abs(q.y) - .5) - .012; return min(d, ligne);
}
vec3 matiere(Pt s){
  float grain = bruit(s.p * 210.), nu = fbm(s.p * 6.); float m; float t = palier(3.1, m); float w = clamp(s.px * 57.3 / t * 1.6, .004, .2);
  float d1 = ecriture(s.uv, t); vec3 cuite = mix(vec3(.50, .33, .20), vec3(.66, .46, .29), nu * .8 + grain * .2) * (.52 + .62 * s.dif);
  float e = smoothstep(w, -w, d1), e2 = smoothstep(w, -w, ecriture(s.uv - vec2(.0010, -.0016) * t / 3.1, t)); cuite = mix(cuite, vec3(.22, .13, .08), e * .82); cuite += vec3(.42, .32, .20) * max(0., e2 - e) * .75;
  vec3 terre = mix(vec3(.80, .62, .41), vec3(.93, .79, .57), nu * .7 + grain * .25) * (.36 + .84 * s.dif); terre *= .90 + .10 * smoothstep(0., .1, cellules(s.p * 30.).y);
  if (s.et > 0.) { float k = s.et; vec3 lav = k < 3.5 ? vec3(.74, .28, .15) : k < 6.5 ? vec3(.80, .52, .17) : k < 9.5 ? vec3(.35, .39, .30) : vec3(.48, .24, .22); terre = mix(terre, lav * (.45 + .75 * s.dif) * (.84 + .3 * nu), .66 * uEtats); }
  vec3 c = mix(cuite, terre, s.terre); c = mix(c, vec3(.17, .10, .06), s.bord * s.terre * .85 * uEtats);
  float creux = 1. - smoothstep(0., .22, abs(s.c + .06)); return mix(c, vec3(.24, .145, .085), creux * .8);
}`;

M.mosaique = /* glsl */ `
vec3 tesselle(vec2 uv, float t, vec3 v, float px){
  vec2 id, q, ce; rangees(uv, t, id, q, ce); float k = h2(id), k2 = h2(id + 31.); q += (vec2(h2(id + 3.), h2(id + 6.)) - .5) * .07;
  float h = altitude(ce), c = cote(ce), ide = uEtats > .01 ? etat(ce, nouveauIci(versP(ce))) : 0., et = teinteDe(ide, nouveauIci(versP(ce))); vec3 col;
  if (h > 0.) {
    if (et > 0. && k2 < uEtats * 1.02) { float e = mod(et, 6.); col = e < .5 ? vec3(.70, .22, .13) : e < 1.5 ? vec3(.85, .62, .22) : e < 2.5 ? vec3(.36, .45, .24) : e < 3.5 ? vec3(.78, .46, .36) : e < 4.5 ? vec3(.40, .25, .32) : vec3(.88, .78, .52); }
    else col = mix(vec3(.88, .81, .66), vec3(.76, .66, .49), k2);
    col = mix(col, vec3(.55, .47, .38), smoothstep(1500., 3500., h) * .6);
  } else { float onde = sin(c * 3.4 + sin(ce.x * 70.) * .8); col = onde > .45 ? vec3(.55, .74, .73) : onde > -.15 ? vec3(.17, .45, .53) : vec3(.075, .25, .38); col = mix(col, vec3(.05, .17, .28), smoothstep(4., 9., -c) * .7); }
  if (abs(c) < .55 * t) col = vec3(.12, .095, .09); if (h > 0. && uEtats > .4 && abs(c) >= .55 * t) { vec2 d = vec2(t / 360. / max(.2, cos((ce.y - .5) * 3.14159)), t / 180.); bool nv = nouveauIci(versP(ce)); if (etat(ce + vec2(d.x, 0.), nv) != ide || etat(ce + vec2(0., d.y), nv) != ide) col = vec3(.16, .11, .10); }
  col *= .80 + .40 * k; vec3 pc = versP(ce), est = normalize(vec3(pc.z, 0., -pc.x)), nord = cross(pc, est), n = normalize(pc + est * (k - .5) * .34 + nord * (k2 - .5) * .34);
  float dif = clamp(dot(n, uSoleil), 0., 1.), sp = pow(clamp(dot(reflect(-uSoleil, n), v), 0., 1.), 22.); col = col * (.40 + .78 * dif) + vec3(1., .95, .85) * sp * .55;
  float b = max(abs(q.x), abs(q.y)), w = clamp(px * 57.3 / t, .01, .3); return mix(vec3(.23, .205, .18), col, smoothstep(.465, .465 - w - .02, b));
}
vec3 matiere(Pt s){ float m; float t = palier(1.5, m); vec3 a = tesselle(s.uv, t, s.v, s.px); return m > 0. ? mix(a, tesselle(s.uv, t * 2., s.v, s.px), m) : a; }`;

M.enluminure = /* glsl */ `
vec3 matiere(Pt s){
  float velin = fbm(s.p * 9.), fin = bruit(s.p * 150.); float m; float t = palier(4., m); float w = s.px * 57.3;
  float or1 = .52 + 1.25 * pow(s.brillant, .8) + .22 * fin; vec3 feuille = mix(vec3(.50, .32, .07), vec3(.98, .80, .36), clamp(or1, 0., 1.)) + vec3(1., .92, .66) * pow(s.brillant, 5.) * .55;
  vec2 id, q, ce; rangees(s.uv, t, id, q, ce); vec2 e = vec2(q.x + (mod(id.y, 2.) > .5 ? .25 : -.25), q.y); e.x = fract(e.x + .5) - .5; float arc = abs(length(e + vec2(0., .5)) - .62), arc2 = abs(length(e + vec2(0., .5)) - .40), lw = clamp(w / t * .9, .012, .2);
  vec3 azur = mix(vec3(.045, .115, .36), vec3(.10, .24, .58), velin) * (.62 + .55 * s.dif); azur = mix(azur, vec3(.74, .82, .93), (smoothstep(lw * 1.5, 0., arc) * .62 + smoothstep(lw * 1.2, 0., arc2) * .38));
  vec3 page = mix(vec3(.90, .83, .67), vec3(.97, .92, .80), velin + fin * .15); page *= .74 + .36 * s.dif;
  if (s.et > 0.) { float k = mod(s.et, 6.); vec3 lav = k < .5 ? vec3(.77, .20, .14) : k < 1.5 ? vec3(.17, .44, .30) : k < 2.5 ? vec3(.88, .64, .60) : k < 3.5 ? vec3(.24, .37, .66) : k < 4.5 ? vec3(.90, .72, .33) : vec3(.55, .30, .47);
    vec2 i2, q2, c2; rangees(s.uv, t * .5, i2, q2, c2); float los = abs(abs(q2.x) + abs(q2.y) - .5), pt = length(q2); lav *= .76 + .36 * s.dif + .10 * velin; lav = mix(lav, lav * 1.32 + .07, smoothstep(.05 + lw, .02, los) * .55); lav = mix(lav, feuille, smoothstep(.12, .09 - lw * .4, pt) * .9); page = mix(page, lav, .90 * uEtats); }
  page = mix(page, page * vec3(.70, .62, .50), smoothstep(1500., 3200., s.h) * .7);
  vec3 c = mix(azur, page, s.terre); c = mix(c, feuille, s.bord * s.terre * uEtats);
  float r = smoothstep(.10 + w * .9, .04 + w * .4, abs(s.c - .02)), o = smoothstep(.34 + w * .7, .26, abs(s.c + .20)); c = mix(c, feuille, o * (1. - s.terre)); return mix(c, vec3(.30, .07, .05), r * .92);
}`;

M.gravure = /* glsl */ `
float taille(float x, float force, float w){ float f = abs(fract(x) - .5) * 2.; return smoothstep(force + w, force - w, f); }
vec3 matiere(Pt s){
  vec3 papier = mix(vec3(.90, .845, .735), vec3(.965, .93, .85), fbm(s.p * 7.) + bruit(s.p * 240.) * .16), encre = vec3(.145, .095, .07);
  float m; float t = palier(.62, m); float w = clamp(s.px * 57.3 / t * 1.5, .05, .8); float la = (s.uv.y - .5) * 180., ondule = (bruit(s.p * 14.) - .5) * .8;
  float ombre = clamp(1.05 - s.dif * 1.12, 0., 1.); vec3 c = papier;
  if (s.terre > .5) {
    if (s.et > 0.) { float k = mod(s.et, 5.); vec3 lav = k < .5 ? vec3(.80, .46, .36) : k < 1.5 ? vec3(.86, .74, .40) : k < 2.5 ? vec3(.56, .67, .50) : k < 3.5 ? vec3(.62, .70, .76) : vec3(.80, .62, .66); float large = frontiere(s.p, s.uv, s.id, max(.021, s.px * 9.), nouveauIci(s.p)); c = mix(c, c * lav * 1.18, uEtats * (.40 + .55 * large)); }
    float diag = (s.p.x * .6 + s.p.y + s.p.z * .4) * 57.3 + ondule; float h = taille(diag / t, ombre * 1.15 - .18, w); h = max(h, taille((s.p.x - s.p.y * .8 + s.p.z * .5) * 57.3 / t, ombre * 1.25 - .62, w)); c = mix(c, encre, h * .80);
  } else {
    float d = max(-s.c, 0.), l = sqrt(d) * 3.6, fl = clamp(fwidth(l) * 2., .04, .9), cote = taille(l + .5, min(.32, fwidth(l) * mix(.7, 2., smoothstep(3., .1, d))), fl * .6) * smoothstep(3.4, 1.4, d) * smoothstep(.9, .5, fl);
    float plat = taille(la / t + ondule * .25, .16 + ombre * .55, w) * smoothstep(1.0, 3.4, d); c = mix(c * vec3(.93, .965, .955), encre, max(cote, plat * .72) * .85);
  }
  c = mix(c, encre, smoothstep(.024 + s.px * 95., .008 + s.px * 30., abs(s.c)) * .95); return mix(c, encre, s.bord * s.terre * uEtats * step(.35, fract(s.uv.x * 900.)) * .8);
}`;

M.lithographie = /* glsl */ `
vec3 matiere(Pt s){
  float m; float t = palier(1., m); float crayon = mix(bruit(s.p * 330. / t), bruit(s.p * 165. / t), m) * .75 + mix(bruit(s.p * 620. / t), bruit(s.p * 310. / t), m) * .35;
  vec2 dec = vec2(s.px, -s.px) * vec2(.16, .32) * 2.4 * uDpr; float ombre = 1. - s.dif, cran = smoothstep(.40, .47, ombre * 1.25 + (crayon - .5) * .55), clair = smoothstep(.40, .47, s.dif * .92 + (crayon - .5) * .5 - .28);
  vec3 mer = vec3(.055, .37, .42); mer = mix(mer, vec3(.035, .23, .30), cran); float bande = smoothstep(.0, .05, sin(s.p.y * 40. + sin(s.p.x * 9.) * 1.2) - .62) ; mer = mix(mer, vec3(.17, .52, .55), bande * .55 * (1. - cran));
  mer = mix(mer, vec3(.62, .78, .72), smoothstep(-.9, -.75, s.c) * .75);
  vec3 sol = vec3(.955, .865, .66); if (s.et > 0.) { float e = etat(s.uv + dec, nouveauIci(s.p)); e = e > 0. ? teinteDe(e, nouveauIci(s.p)) : s.et; float k = mod(e, 7.); vec3 enc = k < .5 ? vec3(.84, .24, .14) : k < 1.5 ? vec3(.93, .66, .19) : k < 2.5 ? vec3(.17, .22, .38) : k < 3.5 ? vec3(.50, .63, .47) : k < 4.5 ? vec3(.93, .50, .30) : k < 5.5 ? vec3(.62, .19, .22) : vec3(.86, .77, .56); sol = mix(sol, enc, uEtats); }
  sol = mix(sol, sol * vec3(.52, .47, .50), cran * .85); sol = mix(sol, mix(sol, vec3(1., .95, .80), .5), clair * .8);
  vec3 c = mix(mer, sol, s.terre), trait = vec3(.10, .085, .115); c = mix(c, trait, smoothstep(.09 + s.px * 70., .05, abs(s.c)) * .95); return mix(c, trait, s.bord * s.terre * uEtats * .9);
}`;

M.pellicule = /* glsl */ `
vec3 matiere(Pt s){
  float n = floor(uT * 16.), g = h2(floor(gl_FragCoord.xy / uDpr) + n * 7.31); float l = s.terre > .5 ? .43 : .115;
  if (s.et > 0. && s.terre > .5) l = mix(l, .22 + .56 * fract(s.et * .381), uEtats);
  l *= .34 + .92 * s.dif; l += s.brillant * (s.terre > .5 ? .05 : .24); l = mix(l, .92, s.bord * s.terre * uEtats * .75); l = mix(l, .78, smoothstep(.10 + s.px * 60., .03, abs(s.c)) * .7);
  l *= .965 + .05 * sin(uT * 41.) * sin(uT * 17.); l += (g - .5) * .15; float ray = step(.9985, h2(vec2(floor(gl_FragCoord.x / uDpr / 1.3), n))) * .10; l = clamp(l + ray, 0., 1.); l = l * l * (3. - 2. * l) * .45 + l * .55; return vec3(l) * vec3(1.02, 1., .955);
}`;

M.quadrichromie = /* glsl */ `
float point(vec2 f, float a, float v, float t){ f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f / t; vec2 q = fract(f) - .5; float r = sqrt(clamp(v, 0., 1.)) * .74; return smoothstep(r + .5 / t, r - .5 / t, length(q)) * step(.03, v); }
vec3 matiere(Pt s){
  vec3 c = mix(vec3(.10, .55, .80), vec3(.46, .82, .90), smoothstep(-2600., -20., s.h));
  if (s.terre > .5) { c = vec3(.97, .92, .74); if (s.et > 0.) { float k = mod(s.et, 7.); vec3 e = k < .5 ? vec3(.95, .33, .26) : k < 1.5 ? vec3(1., .82, .17) : k < 2.5 ? vec3(.97, .55, .67) : k < 3.5 ? vec3(.45, .76, .37) : k < 4.5 ? vec3(1., .60, .20) : k < 5.5 ? vec3(.62, .47, .77) : vec3(.96, .91, .62); c = mix(c, e, uEtats); } }
  c = mix(c * vec3(.50, .47, .62), min(c * 1.12, 1.), smoothstep(.12, .80, s.dif)); vec3 cmj = 1. - c; float n = min(cmj.x, min(cmj.y, cmj.z)) * .85; cmj -= n * .8;
  vec2 f = gl_FragCoord.xy / uDpr; float t = 4.6; vec3 p = vec3(1.); p *= mix(vec3(1.), vec3(.02, .64, .90), point(f, .262, cmj.x, t)); p *= mix(vec3(1.), vec3(.93, .10, .50), point(f, 1.309, cmj.y, t)); p *= mix(vec3(1.), vec3(1., .91, .06), point(f, 0., cmj.z, t)); p *= mix(vec3(1.), vec3(.10), point(f, .785, n, t));
  p = mix(p, c, .38); float tr = max(smoothstep(.08 + s.px * 70., .04, abs(s.c)), s.bord * s.terre * uEtats * .85); return mix(p, vec3(.09, .08, .14), tr * .9);
}`;

M.nuit = /* glsl */ `
vec3 matiere(Pt s){
  vec3 c = mix(vec3(.010, .026, .062), vec3(.036, .062, .115) * (.55 + .75 * s.dif), s.terre); c += vec3(.10, .20, .34) * pow(s.brillant, 2.) * (1. - s.terre) * .32;
  c = mix(c, vec3(.36, .47, .58) * (.35 + .5 * s.dif), smoothstep(62., 76., abs(s.p.y) * 90. - s.c * 0. ) * s.terre * smoothstep(1100., 2200., s.h) * .7);
  float l = lisse(villes, s.uv, TOUR), sc = .85 + .15 * bruit(s.p * 420. + uT * .8); c += (vec3(1., .60, .22) * l * 1.05 + vec3(1., .90, .68) * pow(l, 3.) * 1.35) * sc * uLoin;
  c += vec3(.16, .34, .54) * smoothstep(.10 + s.px * 60., .03, abs(s.c)) * .55; return c + vec3(.22, .42, .62) * s.bord * s.terre * uEtats * .42;
}`;

export const MATIERES = M;
export const NOMS = Object.keys(M);

export const SOMMET = /* glsl */ `
precision highp float; precision highp sampler2D;
uniform sampler2D altA, altB; uniform float mRel, uBosse;
varying vec3 vP;
float bosse(vec3 p){ vec2 uv = vec2(atan(-p.z, p.x) / 6.2831853 + .5, asin(clamp(p.y, -1., 1.)) / 3.14159265 + .5); float v = max(0., mix(textureLod(altA, uv, 1.).r, textureLod(altB, uv, 1.).r, mRel) * 255. - 128.); return v * v / 16129. * uBosse; }
void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP * (1. + bosse(vP)), 1.); }`;

// Le dessus du bloc d'un pays : la même matière que la Terre, découpée au contour du pays et soulevée
export const SOMMET_BLOC = SOMMET.split('void main()')[0] + /* glsl */ `
attribute vec2 place; uniform mat3 uRot; uniform float uSommet; varying vec2 vPlace;
void main(){ vP = normalize(uRot * position); vPlace = place; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP * (uSommet + bosse(vP)), 1.); }`;
export const fragmentBloc = (nom) => fragment(nom).replace('void main(){', 'uniform sampler2D masque; uniform float uOp; varying vec2 vPlace;\nvoid main(){\n  if (texture2D(masque, vPlace).r < .5) discard;').replace('gl_FragColor = vec4(c, 1.);', 'gl_FragColor = vec4(c, uOp);');

export const fragment = (nom) => COMMUN + M[nom] + /* glsl */ `
uniform float uMasque, uSens; varying vec3 vP;
void main(){
  Pt s; s.p = normalize(vP); s.uv = versUv(s.p); s.px = length(fwidth(s.p)) * .7; gPx = s.px;
  // Passage d'une époque à l'autre : la nouvelle matière gagne par taches
  if (uMasque < 1.) { float f = fbm(s.p * 3.2) * .62 + bruit(s.p * 24.) * .16 + (1. - dot(s.p, normalize(uOeil))) * .12; if (f > uMasque * 1.05) discard; }
  s.h = altitude(s.uv); s.c = cote(s.uv); s.terre = smoothstep(-.5, .5, s.h / max(8., s.px * 26000.)); s.v = normalize(uOeil - s.p);
  // La pente est exagérée de loin, presque vraie de près
  vec3 est = normalize(vec3(s.p.z, 0., -s.p.x)), nord = cross(s.p, est); vec2 pe = pente(s.uv) * mix(5., 26., smoothstep(700., 11000., uAlt)) * mix(.35, 1., s.terre);
  s.n = normalize(s.p - est * pe.x - nord * pe.y); s.dif = clamp(dot(s.n, uSoleil) * .5 + .5, 0., 1.); s.dif = pow(s.dif, 1.7);
  s.brillant = pow(clamp(dot(reflect(-uSoleil, s.n), s.v), 0., 1.), 14.); s.et = 0.; s.id = 0.; s.bord = 0.; float choisi = 0.;
  if (uEtats > .01 && s.h > 0.) { bool nv = nouveauIci(s.p); s.id = etat(s.uv, nv); s.et = teinteDe(s.id, nv); s.bord = frontiere(s.p, s.uv, s.id, max(.0012, s.px * 1.3), nv); float voulu = nv ? uChoix.y : uChoix.x; choisi = voulu > .5 && abs(s.id - voulu) < .5 ? 1. : 0.; }
  vec3 c = matiere(s); float bordMasque = 0.;
  // Un État choisi : les autres s'effacent un peu, son contour s'allume
  if (uChoix.z > 0.) { float g = dot(c, vec3(.30, .59, .11)); c = mix(c, mix(vec3(g), c, .35) * .62, (1. - choisi) * uChoix.z); c = mix(c, vec3(1., .54, .19), choisi * s.bord * uChoix.z); }
  if (uMasque < 1.) { float f = fbm(s.p * 3.2) * .62 + bruit(s.p * 24.) * .16 + (1. - dot(s.p, normalize(uOeil))) * .12; bordMasque = smoothstep(.035, 0., uMasque * 1.05 - f); }
  c = mix(c, uLisere, bordMasque * .8); gl_FragColor = vec4(c, 1.);
}`.replace('uniform float uMasque', 'uniform vec3 uLisere; uniform float uMasque');

// Ce qui entoure la Terre : fond, halo, encre du texte et couleur des tracés
export const DECOR = {
  magma: { fond: ['#120604', '#2a0d06'], halo: [1, .38, .10, .85], clair: true, trace: '#ffd27a', liserer: [1, .62, .18], etoiles: 1 },
  ardoise: { fond: ['#0f1317', '#232b32'], halo: [.55, .66, .76, .28], clair: true, trace: '#e8b36a', liserer: [.75, .72, .64], etoiles: 0 },
  jungle: { fond: ['#e9edd2', '#b9d3b4'], halo: [.98, 1, .86, .75], clair: false, trace: '#8a2f12', liserer: [.85, .92, .45], etoiles: 0 },
  ocre: { fond: ['#0d0705', '#3a2114'], halo: [1, .66, .34, .30], clair: true, trace: '#fff1d6', liserer: [.98, .88, .70], etoiles: 0 },
  argile: { fond: ['#ecd9c3', '#d6b394'], halo: [1, .95, .86, .55], clair: false, trace: '#5b2413', liserer: [.95, .80, .62], etoiles: 0 },
  tablette: { fond: ['#d9bb8d', '#b98f5f'], halo: [1, .93, .78, .5], clair: false, trace: '#5a1c0c', liserer: [.30, .18, .10], etoiles: 0 },
  mosaique: { fond: ['#e8e0cf', '#c6b797'], halo: [1, 1, .94, .5], clair: false, trace: '#7a1d10', liserer: [.20, .17, .15], etoiles: 0 },
  enluminure: { fond: ['#f6ecd2', '#e3cd9b'], halo: [1, .90, .55, .6], clair: false, trace: '#8c1410', liserer: [.95, .75, .30], etoiles: 0 },
  gravure: { fond: ['#f4ecdb', '#e2d3b4'], halo: [.35, .25, .17, .16], clair: false, trace: '#7d1f14', liserer: [.16, .11, .08], etoiles: 0 },
  lithographie: { fond: ['#f3cf73', '#e8a24a'], halo: [1, .96, .80, .55], clair: false, trace: '#12131f', liserer: [.95, .86, .64], etoiles: 0 },
  pellicule: { fond: ['#1b1b1a', '#060606'], halo: [.8, .8, .78, .22], clair: true, trace: '#ffffff', liserer: [.95, .95, .92], etoiles: 0 },
  quadrichromie: { fond: ['#fff4c9', '#ffd9d2'], halo: [1, 1, 1, .6], clair: false, trace: '#d3123f', liserer: [.93, .12, .50], etoiles: 0 },
  nuit: { fond: ['#02040b', '#0a1630'], halo: [.28, .62, 1, .75], clair: true, trace: '#8fe0ff', liserer: [1, .75, .35], etoiles: 1 },
};
