-- Le chômage (Insee, taux localisés, corrigés des variations saisonnières).
create or replace table chomage as
select
    case zone when 'FM' then 'metropole' when 'FR-D976' then 'france' else substr(zone, 2) end as zone,
    cast(left(trimestre, 4) as smallint)  as annee,
    cast(right(trimestre, 1) as tinyint)  as trimestre,
    taux
from brut_chomage
where zone in ('FM', 'FR-D976') or zone like 'D%';
