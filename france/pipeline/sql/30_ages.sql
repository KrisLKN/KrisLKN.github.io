-- Les âges (Insee). Deux tables, aucun calcul : on garde les effectifs publiés.

-- 1. La France métropolitaine, âge par âge, depuis 1901. Les centenaires sont regroupés.
create or replace table ages_france as
select annee, sexe, least(age, 100) as age, sum(habitants) as habitants
from brut_pyramide
group by all;

-- 2. Les départements, par tranche de cinq ans, depuis 1975 (1990 outre-mer, 2014 à Mayotte).
create or replace table ages_departement as
select departement, annee, sexe, age, habitants
from brut_population
where departement in (select code from departements);
