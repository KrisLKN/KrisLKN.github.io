-- Les prénoms (Insee). Une naissance = un premier prénom de l'état civil.

-- 1. Donner des noms clairs aux colonnes. Aucun effectif n'est corrigé.
create or replace table prenoms_france as
select
    case when sexe = '1' then 'm' else 'f' end  as sexe,
    joli(prenom)                                as prenom,
    cast(periode as smallint)                   as annee,
    cast(valeur as integer)                     as naissances,
    try_cast(rang as integer)                   as rang
from brut_prenoms_nat
where try_cast(periode as smallint) is not null   -- années inconnues écartées
  and prenom not like '\_%' escape '\'            -- « _PRENOMS_RARES » n'est pas un prénom
  and cast(valeur as integer) > 0;

create or replace table prenoms_departement as
select
    case when sexe = '1' then 'm' else 'f' end  as sexe,
    joli(prenom)                                as prenom,
    cast(periode as smallint)                   as annee,
    upper(dpt)                                  as departement,
    cast(valeur as integer)                     as naissances
from brut_prenoms_dpt
where try_cast(periode as smallint) is not null
  and prenom not like '\_%' escape '\'
  and cast(valeur as integer) > 0;

-- 2. Une ligne par prénom et par sexe : son total, son sommet et son meilleur rang.
create or replace table prenoms_annee as
select sexe, annee, sum(naissances) as naissances, count(*) as prenoms
from prenoms_france
group by all;

create or replace table prenoms as
select
    prenom,
    sexe,
    sum(naissances)              as total,
    max(naissances)              as sommet,
    arg_max(annee, naissances)   as annee_sommet,
    min(rang)                    as meilleur_rang,
    arg_min(annee, rang)         as annee_meilleur_rang
from prenoms_france
group by prenom, sexe;

-- 3. La variété : combien de prénoms faut-il, chaque année, pour atteindre la moitié des naissances ?
create or replace table prenoms_variete as
with classe as (
    select
        n.sexe, n.annee, n.naissances, t.naissances as total,
        row_number() over (partition by n.sexe, n.annee order by n.naissances desc, n.prenom) as place,
        sum(n.naissances) over (
            partition by n.sexe, n.annee
            order by n.naissances desc, n.prenom
            rows between unbounded preceding and current row
        ) as cumul
    from prenoms_france n
    join prenoms_annee t using (sexe, annee)
)
select sexe, annee, min(place) filter (cumul >= total * 0.5) as pour_la_moitie
from classe
group by sexe, annee;

-- 4. La carte : le prénom le plus donné par département et par an,
--    puis chaque prénom courant par département et par décennie.
create or replace table prenoms_departement_annee as
select sexe, annee, departement, sum(naissances) as naissances
from prenoms_departement
group by all;

create or replace table prenoms_premiers as
with place_nationale as (   -- sert seulement à départager les ex æquo
    select sexe, annee, prenom,
        row_number() over (partition by sexe, annee order by naissances desc, rang, prenom) as place
    from prenoms_france
),
classe as (
    select r.sexe, r.annee, r.departement, r.prenom, r.naissances,
        row_number() over (
            partition by r.sexe, r.annee, r.departement
            order by r.naissances desc, p.place nulls last, r.prenom
        ) as place
    from prenoms_departement r
    left join place_nationale p using (sexe, annee, prenom)
)
select c.sexe, c.annee, c.departement, c.prenom, c.naissances, t.naissances as total
from classe c
join prenoms_departement_annee t using (sexe, annee, departement)
where c.place = 1;

create or replace table prenoms_decennie as
select
    prenom, sexe, departement,
    cast(floor(annee / 10) * 10 as smallint) as decennie,
    sum(naissances)                          as naissances
from prenoms_departement
semi join (select prenom, sexe from prenoms where total >= getvariable('seuil_carte')) using (prenom, sexe)
group by all;
