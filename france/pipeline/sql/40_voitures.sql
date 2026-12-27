-- Les voitures (SDES, ministère de la Transition écologique). Le parc est compté au 1er janvier,
-- à la commune de la carte grise.
create or replace table voitures as
with long as (
    unpivot brut_voitures
    on columns('PARC_.*')
    into name colonne value voitures
)
select
    COMMUNE_CODE as commune,
    case when COMMUNE_CODE like '97%' then left(COMMUNE_CODE, 3) else left(COMMUNE_CODE, 2) end as departement,
    cast(right(colonne, 4) as smallint)       as annee,
    STATUT_UTILISATEUR = 'Particulier'        as particulier,
    case
        when CARBURANT = 'Electrique'  then 'electrique'
        when CARBURANT like '% HR'     then 'rechargeable'
        when CARBURANT like '% HNR'    then 'hybride'
        when CARBURANT = 'Essence'     then 'essence'
        when CARBURANT = 'Diesel'      then 'diesel'
        else 'autre'                          -- gaz, hydrogène, biodiesel, inconnu
    end                                       as energie,
    sum(voitures)                             as voitures
from long
group by all;

-- Les noms des communes. Paris, Lyon et Marseille réunissent leurs arrondissements.
create or replace table communes as
select distinct
    COMMUNE_CODE as commune,
    case
        when COMMUNE_CODE between '75101' and '75120' then '75056'
        when COMMUNE_CODE between '69381' and '69389' then '69123'
        when COMMUNE_CODE between '13201' and '13216' then '13055'
        else COMMUNE_CODE
    end as ville,
    COMMUNE_NOM as nom
from brut_voitures
where COMMUNE_NOM not like 'Inconnu%';
