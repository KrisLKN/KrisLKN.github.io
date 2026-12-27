-- Les contrôles. Chaque requête doit renvoyer zéro ligne, sinon rien n'est écrit.

-- contrôle : prénoms, une seule ligne par prénom, sexe et année
select prenom, sexe, annee from prenoms_france group by all having count(*) > 1;
-- contrôle : prénoms, toutes les années de 1900 à 2025 pour les deux sexes
select a, s from range(1900, 2026) t(a), (values ('f'), ('m')) v(s)
where not exists (select 1 from prenoms_annee where annee = a and sexe = s);
-- contrôle : prénoms, tous les effectifs sont des multiples de 5
select * from prenoms_france where naissances % 5 <> 0 limit 5;
-- contrôle : prénoms, chaque département a un premier prénom, chaque année et pour chaque sexe
select t.departement, t.annee, t.sexe from prenoms_departement_annee t
left join prenoms_premiers p using (departement, annee, sexe) where p.prenom is null;
-- contrôle : prénoms, les départements additionnés ne dépassent pas la France et en couvrent plus de 70 %
select n.annee, n.t, r.t from (select annee, sum(naissances) t from prenoms_france group by all) n
join (select annee, sum(naissances) t from prenoms_departement group by all) r using (annee)
where r.t > n.t * 1.02 or r.t < n.t * 0.7;

-- contrôle : climat, deux stations pour chacun des 96 départements de métropole
select mesure, count(*) from stations group by mesure having count(*) <> 96;
-- contrôle : climat, aucune année manquante depuis 1961
select departement from climat where annee >= 1961 group by departement having count(*) <> max(annee) - 1960;
-- contrôle : climat, le minimum du mois est toujours sous le maximum
select * from temperatures_mois where poste in (select poste from stations where mesure = 'temperature') and tn >= tx limit 5;
-- contrôle : climat, la moyenne de 1961 à 1990 est bien le zéro de chaque département
select departement, avg(ecart) from climat where annee between 1961 and 1990 group by departement having abs(avg(ecart)) > 0.001;
-- contrôle : climat, série corrigée et relevés bruts se rejoignent sur les deux dernières années communes
select s.departement, avg(abs(t.tx - try_cast(b.TX as double))) from stations s
join temperatures_mois t using (poste)
join brut_meteo b on b.NUM_POSTE = t.poste and b.AAAAMM = printf('%04d%02d', t.annee, t.mois)
where s.mesure = 'temperature' and t.annee in (2023, 2024) group by s.departement having avg(abs(t.tx - try_cast(b.TX as double))) > 0.1;

-- contrôle : âges, la somme des âges redonne la population totale publiée, partout et chaque année
select a.departement, a.annee, a.sexe, a.t, p.habitants from (select departement, annee, sexe, sum(habitants) t from ages_departement group by all) a
join brut_population_totaux p using (departement, annee, sexe) where abs(a.t - p.habitants) > 12;
-- contrôle : âges, les 96 départements additionnés redonnent la France métropolitaine
select a.annee, a.sexe, a.t, p.habitants from (select annee, sexe, sum(habitants) t from ages_departement where length(departement) = 2 group by all) a
join brut_population_totaux p on p.departement = 'France métropolitaine' and p.annee = a.annee and p.sexe = a.sexe where abs(a.t - p.habitants) > 200;
-- contrôle : âges, les deux fichiers de l'Insee donnent la même France en 2026
select f.t, d.t from (select sum(habitants) t from ages_france where annee = 2026) f, (select sum(habitants) t from ages_departement where annee = 2026 and length(departement) = 2) d where f.t <> d.t;
-- contrôle : âges, aucune pyramide nationale ne manque, sauf de 1915 à 1919 où l'Insee n'en publie pas
select a from range(1901, 2027) t(a) where a not between 1915 and 1919 and not exists (select 1 from ages_france where annee = a and age = 0);

-- contrôle : voitures, 16 années et cinq énergies partout
select departement from voitures where departement <> '00' group by departement having count(distinct annee) <> 16 or count(distinct energie) < 5;
-- contrôle : voitures, rien ne se perd entre le fichier et la base
select b.t, v.t from (select sum(PARC_2026) t from brut_voitures) b, (select sum(voitures) t from voitures where annee = 2026) v where b.t <> v.t;
-- contrôle : voitures, moins d'une voiture sur mille a une commune inconnue
select u.n, t.n from (select sum(voitures) n from voitures where annee = 2026 and commune not in (select commune from communes)) u, (select sum(voitures) n from voitures where annee = 2026) t where u.n > t.n / 1000;

-- contrôle : chômage, 96 départements suivis depuis début 1982, sans trou
select count(*) from (select zone from chomage where length(zone) = 2 group by zone having min(annee) = 1982 and count(*) = (max(annee * 4 + trimestre) - (1982 * 4 + 1) + 1)) having count(*) <> 96;
-- contrôle : chômage, tous les taux sont entre 0 et 40 %
select * from chomage where taux is null or taux <= 0 or taux >= 40;
