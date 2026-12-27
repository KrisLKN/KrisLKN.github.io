-- Les températures (Météo-France).

-- 1. Les mois. On part des longues séries homogénéisées : Météo-France y corrige les ruptures
--    dues aux déménagements de stations et aux changements d'appareils. Les mois plus récents
--    viennent des relevés de la même station, sans correction.
create or replace table temperatures_mois as
with corriges as (
    select
        poste, annee, mois,
        max(valeur) filter (where parametre = 'TN') as tn,
        max(valeur) filter (where parametre = 'TX') as tx,
        bool_and(homogene)                          as homogene
    from brut_lsh
    group by poste, annee, mois
),
releves as (
    select
        NUM_POSTE                         as poste,
        cast(left(AAAAMM, 4) as smallint) as annee,
        cast(right(AAAAMM, 2) as tinyint) as mois,
        try_cast(TN as double)            as tn,
        try_cast(TX as double)            as tx,
        false                             as homogene
    from brut_meteo
)
select * from corriges
where tn is not null and tx is not null
union all
select releves.* from releves
where annee > (select max(annee) from corriges)
  and poste in (select poste from corriges)
  and tn is not null and tx is not null;

-- 2. L'année : la moyenne des douze mois. Une année où il manque un mois n'est pas calculée.
create or replace table temperatures_annee as
select poste, annee, avg((tn + tx) / 2) as temperature
from temperatures_mois
group by poste, annee
having count(*) = 12;

-- 3. La normale de chaque station : sa moyenne de 1961 à 1990.
create or replace table normales as
select poste, avg(temperature) as normale
from temperatures_annee
where annee between 1961 and 1990
group by poste
having count(*) = 30;

-- 4. Une station par département : la plus proche de la préfecture, en préférant la plaine à la montagne
--    (choix : 10 mètres d’altitude comptent comme un kilomètre).
--    a. Pour la température, parmi les séries corrigées sans année manquante depuis 1961.
--    b. Pour les jours chauds et les jours de gel, parmi les relevés bruts presque complets depuis 1961.
--    Quand un département n'a pas de telle station, on prend la plus proche chez un voisin.
create or replace table postes as
select
    NUM_POSTE                      as poste,
    any_value(NOM_USUEL)           as nom,
    any_value(cast(LAT as double)) as latitude,
    any_value(cast(LON as double)) as longitude,
    any_value(cast(ALTI as int))   as altitude
from brut_meteo
where left(NUM_POSTE, 2) < '97'
group by NUM_POSTE;

create or replace table jours_annee as
select
    NUM_POSTE                          as poste,
    cast(left(AAAAMM, 4) as smallint)  as annee,
    sum(cast(NBJTX30 as int))          as jours_chauds,
    sum(cast(NBJGELEE as int))         as jours_gel
from brut_meteo
group by all
having count(NBJTX30) = 12 and count(NBJGELEE) = 12;

create or replace table stations as
with candidates as (
    select 'temperature' as mesure, poste
    from temperatures_annee join normales using (poste)
    group by poste
    having min(annee) <= 1961
       and max(annee) = (select max(annee) from temperatures_annee)
       and count(*) = max(annee) - min(annee) + 1
    union all
    select 'jours' as mesure, poste
    from jours_annee
    where annee >= 1961
    group by poste
    having max(annee) = (select max(annee) from temperatures_annee)
       and count(*) >= 0.85 * (max(annee) - 1960)
),
distances as (
    select
        c.mesure, d.code as departement, p.*,
        111.2 * sqrt(pow(p.latitude - d.latitude, 2)
                   + pow((p.longitude - d.longitude) * cos(radians(d.latitude)), 2)) as km,
        left(p.poste, 2) = case when d.code in ('2A', '2B') then '20' else d.code end as chez_lui
    from departements d
    cross join candidates c
    join postes p using (poste)
    where length(d.code) = 2
)
select * from distances
qualify row_number() over (partition by mesure, departement order by chez_lui desc, km + altitude / 10) = 1;

-- 5. Ce que le site montre : l'écart à la normale, les jours à 30 °C ou plus, les jours de gel.
create or replace table climat as
select s.departement, t.annee, t.temperature, t.temperature - n.normale as ecart
from stations s
join temperatures_annee t using (poste)
join normales n using (poste)
where s.mesure = 'temperature';

create or replace table climat_jours as
select s.departement, j.annee, j.jours_chauds, j.jours_gel
from stations s
join jours_annee j using (poste)
where s.mesure = 'jours' and j.annee >= (select min(annee) from climat);

create or replace table climat_france as
select annee, avg(ecart) as ecart, count(*) as departements
from climat
group by annee;
