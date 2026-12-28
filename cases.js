/* ÉTUDES DE CAS : contenu affiché quand on ouvre un projet (FR / EN). */
window.CASES = {
  hackathon: {
    meta: {
      fr: ["Hackathon en équipe de 5 (équipe YSSAK)", "Novembre 2026", "Défi 2 · Les mobilités et l'emploi"],
      en: ["Team hackathon of 5 (team YSSAK)", "November 2026", "Challenge 2 · Mobility and employment"]
    },
    context: {
      fr: "Comment les Franciliens vont-ils travailler, d'où viennent les actifs d'un territoire, et quel lien avec les revenus, le chômage et l'offre ferrée ? Le défi demandait de répondre à partir des données publiques, de façon claire pour le grand public.",
      en: "How do people in Île-de-France get to work, where do a territory's workers come from, and how does it relate to income, unemployment and rail service? The challenge was to answer from public data, clearly for a general audience."
    },
    goals: {
      fr: ["Télécharger et normaliser automatiquement 14 sources ouvertes", "Modéliser un schéma en étoile avec dbt (staging, intermediate, marts)", "Garantir la qualité avec 50 tests (unicité, parts entre 0 et 100…)", "Publier un site interactif sans serveur à maintenir", "Tout rendre reproductible et reconstruit chaque semaine"],
      en: ["Automatically download and normalise 14 open sources", "Model a star schema with dbt (staging, intermediate, marts)", "Guarantee quality with 50 tests (uniqueness, shares between 0 and 100…)", "Publish an interactive site with no server to maintain", "Make everything reproducible and rebuilt weekly"]
    },
    flow: ["INSEE · IDFM · Etalab", "Python", "dbt + DuckDB", "Observable", "GitHub Pages"],
    approach: {
      fr: "Un script Python télécharge chaque source et la normalise en Parquet. dbt construit ensuite un modèle en étoile : 1 342 territoires sur 5 mailles, 19 indicateurs, 999 gares et 235 000 flux domicile-travail par mode. Le site Observable lit directement les Parquet avec DuckDB dans le navigateur. J'ai monté le pipeline complet, fiabilisé l'intégration continue face aux pannes des sources et rendu les graphiques lisibles.",
      en: "A Python script downloads each source and normalises it to Parquet. dbt then builds a star schema: 1,342 territories across 5 levels, 19 indicators, 999 stations and 235,000 commute flows by mode. The Observable site reads the Parquet files directly with DuckDB in the browser. I built the full pipeline, made CI resilient to source outages and made the charts readable."
    },
    results: {
      fr: "Un site public, open source et reproductible : on choisit sa commune et on voit comment ses habitants vont travailler, d'où viennent ses actifs, et le lien avec les revenus, le chômage et les gares.",
      en: "A public, open-source, reproducible site: pick your town and see how its residents get to work, where its workers come from, and how this relates to income, unemployment and stations."
    },
    team: { fr: "Taha Yassine Tourbi, Kris Lokoun, Mohamed-Sami Mechaiakh, Arsène Tognifode, Soriba Touré.", en: "Taha Yassine Tourbi, Kris Lokoun, Mohamed-Sami Mechaiakh, Arsène Tognifode, Soriba Touré." },
    photo: {"src": "assets/img/lieux/hackathon.jpg", "cap": {"fr": "Un RER aux couleurs d'Île-de-France Mobilités, gare de Lyon", "en": "An Île-de-France Mobilités RER train, Gare de Lyon"}, "credit": {"auteur": "Remontees", "licence": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:Z_20500_en_livr%C3%A9e_%C3%8Ele-de-France-Mobilit%C3%A9s_en_gare_souterraine_de_Paris-Gare-de-Lyon_%C3%A0_la_voie_1_(1).jpg"}},
    gallery: [["assets/img/projets/hackathon/cover.jpg", { fr: "Présentation de la démarche", en: "Approach presentation" }]]
  },
  fresque: {
    meta: {
      fr: ["Projet personnel", "Décembre 2026", "Site statique sur GitHub Pages"],
      en: ["Personal project", "December 2026", "Static site on GitHub Pages"]
    },
    context: {
      fr: "L'histoire s'apprend souvent par morceaux : un pays, un siècle, un thème. Ici, tout se passe sur une seule Terre. On choisit une date, un pays ou un sujet, et on voit ce qui existait au même moment ailleurs. La planète est à chaque fois faite de ce que l'époque a laissé : de la mosaïque pour Rome, de l'enluminure pour le Moyen Âge, des affiches pour le XIXᵉ siècle.",
      en: "History is often learnt in pieces: a country, a century, a theme. Here, everything happens on a single Earth. You pick a date, a country or a subject, and see what existed elsewhere at the same time. The planet is always made of what the era left behind: mosaic for Rome, illumination for the Middle Ages, posters for the 19th century."
    },
    goals: {
      fr: ["Montrer la Terre à n'importe quelle date, de 4,54 milliards d'années à aujourd'hui", "Ouvrir chaque pays couche par couche", "Suivre un sujet étape par étape", "Répondre aux questions avec une source, ou dire « je ne sais pas »", "N'utiliser que des données à licence libre", "Tenir dans un navigateur de téléphone, sans serveur"],
      en: ["Show the Earth at any date, from 4.54 billion years ago to today", "Open each country layer by layer", "Follow a subject step by step", "Answer questions with a source, or say “I do not know”", "Use only data with an open licence", "Fit in a phone browser, with no server"]
    },
    flow: ["Cliopatria · Wikidata · Scotese · Paleobiology Database", "GitHub Actions", "Python · DuckDB", "Images et fichiers compacts", "Three.js · GLSL"],
    approach: {
      fr: "Une tâche GitHub récupère les données publiques, vérifie leur licence, puis des programmes Python les nettoient. Les frontières de 550 dates sont rangées dans des images où chaque point porte le numéro d'un État. La carte graphique les relit et dessine la Terre avec 13 matières écrites en GLSL. Chaque personne, événement, ville ou fossile a une date de début et de fin : seuls ceux de la date affichée apparaissent. J'ai corrigé ce que les sources disent mal : des régimes qui survivaient à leur fin, 35 villes aux coordonnées fausses, et 180 terres données au mauvais État, comme l'Islande au Danemark jusqu'en 2024. J'ai aussi placé 170 événements à la main, en écrivant pourquoi là. La vie des gens vient de la Banque mondiale, des Nations unies, de Gapminder et du Global Carbon Budget : les chiffres sont ceux des sources, sans calcul.",
      en: "A GitHub job fetches the public data and checks each licence, then Python programs clean it. The borders of 550 dates are stored in images where each point carries a state number. The graphics card reads them back and draws the Earth with 13 materials written in GLSL. Each person, event, city or fossil has a start and an end date: only those of the date on screen appear. I corrected what the sources get wrong: regimes that outlived their end, 35 cities with false coordinates, and 180 lands given to the wrong state, such as Iceland to Denmark until 2024. I also placed 170 events by hand, writing down why there. The figures on people's lives come from the World Bank, the United Nations, Gapminder and the Global Carbon Budget, shown exactly as published."
    },
    results: {
      fr: "Un site en français et en anglais : un film de 99 plans, 205 pays qui ont chacun leur film, dont 200 avec leurs chiffres montrés sur cent habitants, une frise de 5 400 ans, un jeu, un premier thème en 19 étapes. Le moteur de questions a été essayé sur 218 questions : au niveau de base, 148 bonnes réponses sur 152 en français et 144 en anglais, et aucune réponse inventée aux 18 questions pièges. Les limites sont écrites dans le site : les frontières anciennes sont des reconstitutions, et Wikidata couvre mieux l'Europe et l'époque récente.",
      en: "A site in French and English: a 99-shot film, 205 countries that each have their own film, 200 of them with their figures shown as a hundred inhabitants, a 5,400-year timeline, a game, a first theme in 19 steps. The question engine was tried on 218 questions: at the basic level, 148 right answers out of 152 in French and 144 in English, and no made-up answer to the 18 trick questions. The limits are written in the site: ancient borders are reconstructions, and Wikidata covers Europe and recent times better."
    },
    gallery: [
      ["assets/img/projets/fresque/explorer.jpg", { fr: "Explorer : l'Europe en 1650, ses États et les gens de l'époque", en: "Explore: Europe in 1650, its states and the people of the time" }],
      ["assets/img/projets/fresque/pays.jpg", { fr: "Un pays : la France en 14 couches, une par époque", en: "A country: France in 14 layers, one per era" }],
      ["assets/img/projets/fresque/film-pays.jpg", { fr: "Le film d'un pays : la France en 1792, son contour d'aujourd'hui en orange", en: "A country's film: France in 1792, today's outline in orange" }],
      ["assets/img/projets/fresque/vie-des-gens.jpg", { fr: "La vie des gens : le Sénégal de 1990 comme s'il avait cent habitants, 39 vivent en ville", en: "People's lives: Senegal in 1990 as if it had a hundred inhabitants, 39 live in cities" }],
      ["assets/img/projets/fresque/theme.jpg", { fr: "Un thème : se déplacer, le premier avion en 1903", en: "A theme: getting around, the first aeroplane in 1903" }],
      ["assets/img/projets/fresque/frise.jpg", { fr: "La frise : la largeur d'un ruban suit la surface de l'État", en: "The river: a ribbon's width follows the state's area" }],
      ["assets/img/projets/fresque/mosaique.jpg", { fr: "Le film : l'Empire romain en 117, en mosaïque", en: "The film: the Roman Empire in 117, in mosaic" }],
      ["assets/img/projets/fresque/enluminure.jpg", { fr: "Le film : Angkor, en enluminure", en: "The film: Angkor, as an illuminated page" }],
      ["assets/img/projets/fresque/nuit.jpg", { fr: "Aujourd'hui : une lampe par ville d'au moins 4 000 habitants", en: "Today: one lamp for each town of at least 4,000 people" }],
      ["assets/img/projets/fresque/telephone.jpg", { fr: "Sur téléphone : l'accueil, une année, un pays, la frise", en: "On a phone: home, a year, a country, the timeline" }]
    ]
  },
  afrique: {
    meta: {
      fr: ["Projet personnel", "Décembre 2026", "Site statique sur GitHub Pages"],
      en: ["Personal project", "December 2026", "Static site on GitHub Pages"]
    },
    context: {
      fr: "On connaît souvent l'histoire de l'Afrique par petits bouts : les pyramides, la traite, les indépendances. Ici, le continent a son propre globe. Les autres terres restent visibles, mais discrètes : elles servent à montrer les liens. Et chaque pays s'apprend de la même façon, dans le même ordre.",
      en: "African history is often known in small pieces: the pyramids, the slave trade, independence. Here, the continent has its own globe. The other lands stay visible but quiet: they are there to show the ties. And every country is learnt the same way, in the same order."
    },
    goals: {
      fr: ["Montrer tout le continent, de la Pangée à 2026", "Relier l'Afrique au reste du monde à chaque époque", "Apprendre chaque pays dans le même ordre, sans se perdre", "Dater chaque dirigeant et chaque coup d'État", "N'utiliser que des photos et des données libres", "Tenir dans un navigateur de téléphone, sans serveur"],
      en: ["Show the whole continent, from Pangaea to 2026", "Tie Africa to the rest of the world in every era", "Learn each country in the same order, without getting lost", "Date every leader and every coup", "Use only free photos and data", "Fit in a phone browser, with no server"]
    },
    flow: ["Wikidata · Wikipédia · Banque mondiale · Glottolog", "GitHub Actions", "Tables relues à la main", "Python", "Three.js · GLSL"],
    approach: {
      fr: "Les royaumes, les étapes, les dirigeants et les coups d'État sont écrits dans des tables simples, puis comparés à Wikidata et à Wikipédia. Un programme Python réunit le tout. L'Afrique est une plaque à part, découpée sur ses côtes et soulevée par son relief : elle bouge avec la dérive des continents. La carte graphique colore chaque pays selon qui le tenait à la date affichée. Les liens avec le monde sont des arcs tracés au-dessus du globe. Les questions des défis sont tirées des mêmes tables, avec des règles pour éviter les pièges injustes : deux puissances ont parfois tenu le même pays.",
      en: "Kingdoms, steps, leaders and coups are written in simple tables, then compared with Wikidata and Wikipedia. A Python program gathers everything. Africa is a separate plate, cut along its coasts and raised by its relief: it moves with continental drift. The graphics card colours each country by who held it on the date shown. The ties with the world are arcs drawn above the globe. The quiz questions come from the same tables, with rules to avoid unfair traps: two powers sometimes held the same country."
    },
    results: {
      fr: "Un site en français et en anglais : 54 moments, 78 royaumes, 67 liens avec le monde, 333 étapes, 416 passages au pouvoir, 184 coups d'État, 144 guerres, 279 villes, 2 125 langues, 17 thèmes suivis année par année, 681 photos libres et 1 115 portraits, avec leur auteur. Chaque pays a son film, ses dirigeants, ses stars, ses villes à placer soi-même, et se compare à n'importe quel autre. Les défis des 54 pays ont été tirés 3 240 fois dans chaque langue pour vérifier qu'aucune question n'est vide ou en double. Les limites sont écrites dans le site : les royaumes n'avaient pas de frontières nettes, et les dates anciennes sont des repères.",
      en: "A site in French and English: 54 moments, 78 kingdoms, 67 ties with the world, 333 steps, 416 terms in power, 184 coups, 144 wars, 279 cities, 2,125 languages, 17 themes followed year by year, 681 free photos and 1 115 portraits, with their authors. Each country has its own film, its leaders, its stars, its cities to place yourself, and can be compared with any other. The quizzes of the 54 countries were drawn 3,240 times in each language to check that no question is empty or repeated. The limits are written in the site: kingdoms had no sharp borders, and ancient dates are landmarks."
    },
    gallery: [
      ["assets/img/projets/afrique/partage-1914.jpg", { fr: "1914 : chaque trait part de la capitale qui commande", en: "1914: each line leaves from the capital in charge" }],
      ["assets/img/projets/afrique/traversee.jpg", { fr: "1780 : les routes de la traite, par l'Atlantique, le Sahara et l'océan Indien", en: "1780: the slave trade routes, across the Atlantic, the Sahara and the Indian Ocean" }],
      ["assets/img/projets/afrique/coups.jpg", { fr: "Le Burkina Faso : ses coups d'État, qui est renversé et par qui", en: "Burkina Faso: its coups, who was overthrown and by whom" }],
      ["assets/img/projets/afrique/langues.jpg", { fr: "Le Nigeria : un point par langue, une couleur par famille", en: "Nigeria: one dot per language, one colour per family" }],
      ["assets/img/projets/afrique/tondibi.jpg", { fr: "1591 : l'armée marocaine traverse le Sahara et fait tomber le Songhaï", en: "1591: the Moroccan army crosses the Sahara and brings down the Songhai" }],
      ["assets/img/projets/afrique/face-a-face.jpg", { fr: "Deux pays face à face, année après année", en: "Two countries side by side, year after year" }]
    ]
  },
  france: {
    meta: {
      fr: ["Projet personnel", "Décembre 2026", "Site statique sur GitHub Pages"],
      en: ["Personal project", "December 2026", "Static site on GitHub Pages"]
    },
    context: {
      fr: "Les données publiques françaises sont riches, mais elles arrivent en gros fichiers : Parquet, Excel, XML, archives. Le projet en tire cinq sujets que chacun peut explorer sur un téléphone, sans rien installer et sans perdre le lien avec la source.",
      en: "French open data is rich, but it comes as large files: Parquet, Excel, XML, archives. This project turns it into five topics anyone can explore on a phone, with nothing to install and without losing the link to the source."
    },
    goals: {
      fr: ["Télécharger les fichiers de l'Insee, de Météo-France et du ministère de la Transition écologique sans changer un chiffre", "Réunir 9,2 millions de lignes dans une seule base", "Ne rien publier si un seul contrôle échoue", "Donner à chaque sujet une forme en 3D qui suit ses données", "Retrouver sa ville, son département ou son prénom"],
      en: ["Download the files of Insee, Météo-France and the Ministry for Ecological Transition without changing a figure", "Gather 9.2 million rows in a single database", "Publish nothing if a single check fails", "Give each topic a 3D shape that follows its data", "Find your town, your department or your first name"]
    },
    flow: ["Insee · Météo-France · SDES", "Python", "DuckDB + SQL", "19 contrôles", "Three.js"],
    approach: {
      fr: "Un script Python télécharge les sources avec GitHub Actions. DuckDB les charge, des requêtes SQL les transforment, puis 19 contrôles vérifient les totaux, les trous et les raccords : les âges additionnés redonnent par exemple la population publiée, partout et chaque année. Les pages reçoivent des fichiers compacts, lus directement par le navigateur. Les cinq sujets partagent le même moteur 3D : caméra, gestes, étiquettes, recherche.",
      en: "A Python script downloads the sources with GitHub Actions. DuckDB loads them, SQL queries transform them, then 19 checks verify totals, gaps and joins: for instance, ages added up give back the published population, everywhere and every year. The pages receive compact files, read directly by the browser. The five topics share the same 3D engine: camera, gestures, labels, search."
    },
    results: {
      fr: "Cinq pages en français et en anglais, sans serveur. Chacune explique ses choix et ses limites : prénoms rares regroupés par l'Insee, année 2026 provisoire pour le climat, aucun taux de chômage publié pour Mayotte.",
      en: "Five pages in French and English, with no server. Each explains its choices and limits: rare first names grouped by Insee, a provisional 2026 for climate, no unemployment rate published for Mayotte."
    },
    gallery: [
      ["assets/img/projets/france/prenoms.jpg", { fr: "La galaxie des prénoms, une étoile par prénom", en: "The galaxy of first names, one star per name" }],
      ["assets/img/projets/france/climat.jpg", { fr: "La spirale du climat, une marche par année", en: "The climate spiral, one step per year" }],
      ["assets/img/projets/france/ages.jpg", { fr: "Le vase des âges, la population tournée comme une poterie", en: "The vase of ages, the population thrown like pottery" }],
      ["assets/img/projets/france/voitures.jpg", { fr: "La vague électrique, cent voitures par commune", en: "The electric wave, one hundred cars per town" }],
      ["assets/img/projets/france/chomage.jpg", { fr: "Le relief du chômage, une ligne par département", en: "The unemployment range, one ridge per department" }]
    ]
  },
  ciel: {
    meta: {
      fr: ["Projet personnel", "Décembre 2026", "Site statique sur GitHub Pages"],
      en: ["Personal project", "December 2026", "Static site on GitHub Pages"]
    },
    context: {
      fr: "Savoir ce qu'on regarde dans le ciel demande trois choses : l'heure, le lieu et la direction. Un téléphone a les trois. Le projet les réunit pour nommer ce qui est au-dessus de soi, même loin de tout réseau.",
      en: "Knowing what you are looking at in the sky takes three things: the time, the place and the direction. A phone has all three. The project brings them together to name what is above you, even far from any network."
    },
    goals: {
      fr: ["Placer étoiles, planètes et constellations à leur vraie position", "Suivre les mouvements du téléphone, sur iPhone et Android", "Dire ce qui se voit cette nuit depuis un lieu donné", "Montrer le système solaire et les constellations en relief", "Fonctionner hors ligne, sans compte ni serveur"],
      en: ["Place stars, planets and constellations where they really are", "Follow the phone's movements, on iPhone and Android", "Tell what can be seen tonight from a given place", "Show the solar system and the constellations in depth", "Work offline, with no account and no server"]
    },
    flow: ["Catalogues d'étoiles", "Calcul des positions", "Capteurs", "Rendu WebGL", "Fiches et quiz"],
    approach: {
      fr: "Les positions des astres sont calculées dans le navigateur, pour l'instant et le lieu choisis. Les capteurs du téléphone donnent la direction visée, corrigée du nord magnétique. Le ciel entier est dessiné par la carte graphique : Voie lactée, étoiles, traits des constellations, planètes éclairées.",
      en: "Positions are computed in the browser, for the chosen time and place. The phone's sensors give the direction it points to, corrected for magnetic north. The whole sky is drawn by the graphics card: Milky Way, stars, constellation lines, lit planets."
    },
    results: {
      fr: "Un site en ligne, installable sur téléphone, avec cinq espaces : le ciel, ce soir, l'espace en 3D, un jeu et un carnet. Les seuils, comme la hauteur minimale d'un astre ou l'éclat visible en ville, sont écrits comme des choix.",
      en: "A live site, installable on a phone, with five areas: the sky, tonight, space in 3D, a game and a logbook. Thresholds, such as the minimum height of an object or the brightness visible in a city, are written down as choices."
    },
    gallery: [
      ["assets/img/projets/ciel/cover.jpg", { fr: "La constellation du Bouvier", en: "The constellation Boötes" }],
      ["assets/img/projets/ciel/espace.jpg", { fr: "Ce soir et l'espace en 3D", en: "Tonight and space in 3D" }]
    ]
  },
  voyage: {
    meta: {
      fr: ["Projet personnel", "Décembre 2026", "Site statique sur GitHub Pages"],
      en: ["Personal project", "December 2026", "Static site on GitHub Pages"]
    },
    context: {
      fr: "Préparer un voyage demande une carte, une météo, un budget et des notes. Le projet réunit le tout autour d'un globe. C'est la suite de MonVoyage, une application Python faite pendant mes études.",
      en: "Preparing a trip takes a map, a forecast, a budget and notes. The project brings them together around a globe. It follows MonVoyage, a Python application made during my studies."
    },
    goals: {
      fr: ["Chercher une ville ou un pays, même hors connexion", "Comparer des destinations selon le mois, la distance et ses envies", "Préparer le voyage : étapes, valise, budget", "Survoler le relief et voir un quartier en 3D", "Garder les données sur l'appareil, protégées par un code si on le souhaite"],
      en: ["Search for a town or a country, even offline", "Compare destinations by month, distance and interests", "Prepare the trip: stops, packing, budget", "Fly over the terrain and see a neighbourhood in 3D", "Keep data on the device, protected by a code if wanted"]
    },
    flow: ["Données ouvertes", "Globe WebGL", "Carnet de voyage", "Budget", "Souvenirs"],
    approach: {
      fr: "Le globe est dessiné avec Three.js, avec cinq styles et des noms qui ne se recouvrent pas. La recherche des villes tient dans un fichier lu par le navigateur. Les services en ligne, comme la météo ou les images satellite, ne sont appelés que lorsqu'un écran en a besoin. Les profils protégés sont chiffrés sur l'appareil.",
      en: "The globe is drawn with Three.js, with five styles and labels that never overlap. The town search fits in one file read by the browser. Online services, such as weather or satellite images, are only called when a screen needs them. Protected profiles are encrypted on the device."
    },
    results: {
      fr: "Un site en ligne, sur téléphone et sur ordinateur, qui va de l'idée de départ aux souvenirs : globe, comparaison, programme, budget, valise, photos et film du voyage.",
      en: "A live site, on phones and computers, that goes from the first idea to the memories: globe, comparison, schedule, budget, packing, photos and a film of the trip."
    },
    gallery: [
      ["assets/img/projets/voyage/cover.jpg", { fr: "Le globe et ses monuments miniatures", en: "The globe and its miniature landmarks" }],
      ["assets/img/projets/voyage/ecran.jpg", { fr: "L'écran « Où veux-tu aller ? »", en: "The \"Where do you want to go?\" screen" }]
    ]
  },
  gabarit: {
    meta: {
      fr: ["Projet personnel", "Décembre 2026", "Site statique sur GitHub Pages"],
      en: ["Personal project", "December 2026", "Static site on GitHub Pages"]
    },
    context: {
      fr: "Pendant une séance de musculation, on veut savoir quel muscle travaille, si le mouvement est bon et si l'on progresse. Le projet montre les trois sur un corps en 3D, à ses propres mesures.",
      en: "During a workout, you want to know which muscle is working, whether the move is right and whether you are improving. The project shows all three on a 3D body, with your own measurements."
    },
    goals: {
      fr: ["Montrer un corps en 3D déformé selon ses mesures", "Animer 79 mouvements avec les muscles ciblés", "Construire un programme de 8 semaines selon le but choisi", "Compter les répétitions avec la caméra", "Garder toutes les données sur l'appareil"],
      en: ["Show a 3D body shaped by your measurements", "Animate 79 moves with their target muscles", "Build an 8-week programme for the chosen goal", "Count repetitions with the camera", "Keep all data on the device"]
    },
    flow: ["Mesures", "Corps 3D", "Programme", "Caméra", "Suivi"],
    approach: {
      fr: "Le corps vient de modèles libres (MakeHuman, CC0) et se déforme selon les mesures saisies. Chaque exercice est une animation avec ses zones musculaires. La caméra suit les articulations dans le navigateur pour compter les répétitions et mesurer l'amplitude. Les profils protégés sont chiffrés sur l'appareil.",
      en: "The body comes from free models (MakeHuman, CC0) and changes with the measurements entered. Each exercise is an animation with its muscle areas. The camera follows the joints in the browser to count repetitions and measure range of motion. Protected profiles are encrypted on the device."
    },
    results: {
      fr: "Un site en ligne, installable sur téléphone : séances guidées, mouvements animés, repas, mesures, photos de progression et bilan du mois. Les règles chiffrées du programme sont réunies au même endroit, écrites comme des choix.",
      en: "A live site, installable on a phone: guided workouts, animated moves, meals, measurements, progress photos and a monthly review. The programme's numeric rules are kept in one place, written as choices."
    },
    gallery: [
      ["assets/img/projets/gabarit/cover.jpg", { fr: "Le squat et les muscles qui travaillent", en: "The squat and the muscles at work" }],
      ["assets/img/projets/gabarit/ecran.jpg", { fr: "La fiche d'un exercice", en: "An exercise sheet" }]
    ]
  },
  anime: {
    meta: {
      fr: ["Projet personnel", "Décembre 2026", "Site statique sur GitHub Pages"],
      en: ["Personal project", "December 2026", "Static site on GitHub Pages"]
    },
    context: {
      fr: "Les chiffres de l'anime et du manga sont dispersés entre catalogues, classements et rapports de l'industrie. Le projet les réunit sur un seul site, avec la source de chaque chiffre.",
      en: "Anime and manga figures are scattered between catalogues, charts and industry reports. The project brings them together on one site, with the source of every figure."
    },
    goals: {
      fr: ["Lire le marché mondial de l'animation japonaise depuis 2019", "Suivre 1 500 anime et 1 500 mangas parmi les plus suivis", "Montrer où chaque anime est regardé, pays par pays", "Mettre les données à jour chaque jour sans intervention"],
      en: ["Read the world market of Japanese animation since 2019", "Track 1,500 anime and 1,500 manga among the most followed", "Show where each anime is watched, country by country", "Refresh the data every day with no manual step"]
    },
    flow: ["AniList · Netflix · AJA", "Node.js", "GitHub Actions", "Fichiers de données", "GitHub Pages"],
    approach: {
      fr: "Un script Node.js sans dépendance relit chaque jour les catalogues et les classements, puis GitHub Actions enregistre le résultat. Les graphiques, les cartes et la galerie de l'accueil sont écrits à la main en SVG, HTML et CSS.",
      en: "A dependency-free Node.js script re-reads catalogues and charts every day, then GitHub Actions saves the result. Charts, maps and the home gallery are hand-written in SVG, HTML and CSS."
    },
    results: {
      fr: "Un site de sept pages, en français et en anglais, qui se tient à jour seul. Ce qui n'a pas pu être vérifié auprès d'une source publique n'est pas affiché.",
      en: "A seven-page site, in French and English, that keeps itself up to date. What could not be checked against a public source is not shown."
    },
    gallery: [
      ["assets/img/projets/anime/cover.jpg", { fr: "Semaines d'un anime dans le Top 10 Netflix, pays par pays", en: "Weeks of an anime in the Netflix Top 10, country by country" }]
    ]
  },
  opendatadesk: {
    meta: {
      fr: ["Projet personnel", "Décembre 2026", "Code ouvert, licence MIT"],
      en: ["Personal project", "December 2026", "Open code, MIT licence"]
    },
    context: {
      fr: "Lire un gros CSV, le nettoyer ou le résumer peut obliger à installer un logiciel ou à envoyer ses fichiers à un service en ligne. OpenDataDesk fait ces gestes dans le navigateur.",
      en: "Reading a large CSV, cleaning it or summarising it can mean installing software or sending files to an online service. OpenDataDesk does it all in the browser."
    },
    goals: {
      fr: ["Ouvrir des fichiers CSV et Excel, même lourds", "Nettoyer : doublons, espaces, dates, nombres", "Convertir, découper, fusionner", "Résumer chaque colonne dans un rapport à imprimer", "Ne jamais envoyer un fichier"],
      en: ["Open CSV and Excel files, even heavy ones", "Clean: duplicates, spaces, dates, numbers", "Convert, split, merge", "Summarise every column in a printable report", "Never send a file"]
    },
    flow: ["CSV · Excel", "Lecture locale", "Profil des colonnes", "Graphiques", "Rapport"],
    approach: {
      fr: "Les fichiers sont lus et calculés sur l'appareil. Chaque colonne reçoit un profil, et le rapport écrit les constats en phrases simples. Le site est reconstruit et publié par GitHub Actions à chaque modification.",
      en: "Files are read and computed on the device. Each column gets a profile, and the report writes the findings in plain sentences. The site is rebuilt and published by GitHub Actions at every change."
    },
    results: {
      fr: "Dix outils en ligne, sans compte ni paiement, et un rapport qui s'imprime ou s'enregistre en PDF.",
      en: "Ten live tools, with no account and no payment, and a report that can be printed or saved as PDF."
    },
    gallery: [
      ["assets/img/projets/opendatadesk/cover.jpg", { fr: "Le rapport d'un fichier de commandes d'exemple", en: "The report of a sample orders file" }]
    ]
  },
  tennis: {
    meta: {
      fr: ["Projet personnel", "Décembre 2026", "Data Engineering & Machine Learning"],
      en: ["Personal project", "December 2026", "Data Engineering & Machine Learning"]
    },
    context: {
      fr: "Prévoir un match de tennis est un bon terrain d'essai pour le machine learning : beaucoup de matchs, un seul gagnant, et un risque permanent d'utiliser sans le vouloir une information du futur. Le projet porte d'abord sur la méthode.",
      en: "Forecasting a tennis match is a good testing ground for machine learning: many matches, one winner, and a constant risk of using information from the future by accident. The project is about method first."
    },
    goals: {
      fr: ["Réunir les matchs ATP et WTA depuis 2000 dans une base SQLite", "Calculer 105 variables avec le passé seulement", "Comparer cinq modèles, puis un arbitre qui réunit leurs avis", "Écrire chaque pronostic avant le match et le vérifier ensuite", "Relancer toute la chaîne toutes les 6 heures"],
      en: ["Gather ATP and WTA matches since 2000 in a SQLite database", "Compute 105 variables from past data only", "Compare five models, then a referee that combines them", "Write each forecast before the match and check it afterwards", "Run the whole pipeline every 6 hours"]
    },
    flow: ["Résultats ATP et WTA", "SQLite", "105 variables", "5 modèles + arbitre", "Page de pronostics"],
    approach: {
      fr: "Des contrôles bloquent la chaîne en cas d'anomalie. Le niveau de chaque joueur est suivi dans le temps par un filtre de Kalman, et une chaîne de Markov donne les scores en sets. Chaque saison depuis 2012 est jugée par des modèles entraînés avant elle.",
      en: "Checks stop the pipeline if something is wrong. Each player's level is tracked over time with a Kalman filter, and a Markov chain gives the scores in sets. Every season since 2012 is judged by models trained before it."
    },
    results: {
      fr: "De 2024 à fin décembre 2026, les pronostics classés « sûrs » ont eu 88,1 % de réussite chez les hommes, sur 15 % des matchs, et 91,2 % chez les femmes, sur 11 % des matchs. Les blessures, la météo et les cotes ne sont pas prises en compte.",
      en: "From 2024 to the end of December 2026, forecasts labelled \"safe\" were right 88.1% of the time for men, on 15% of matches, and 91.2% for women, on 11% of matches. Injuries, weather and odds are not taken into account."
    },
    gallery: [
      ["assets/img/projets/tennis/cover.jpg", { fr: "Le court et les chances de chaque joueur", en: "The court and each player's chances" }]
    ]
  },
  streaming: {
    meta: {
      fr: ["Projet personnel", "Décembre 2026", "Site statique sur GitHub Pages"],
      en: ["Personal project", "December 2026", "Static site on GitHub Pages"]
    },
    context: {
      fr: "Les chiffres du streaming musical sont dispersés : rapports de l'industrie, résultats trimestriels des plateformes, compteurs publics d'écoutes, catalogues. Aucune plateforme ne publie tout, et certaines ne publient presque rien. Le projet réunit ces sources dans un seul site, en disant clairement d'où vient chaque chiffre et ce qu'il ne mesure pas.",
      en: "Music streaming figures are scattered: industry reports, platforms' quarterly results, public stream counters, catalogues. No platform publishes everything, and some publish almost nothing. This project brings those sources together in one site, stating clearly where each figure comes from and what it does not measure."
    },
    goals: {
      fr: ["Croiser plusieurs sources publiques plutôt qu'une seule plateforme", "Mettre les données à jour chaque jour sans intervention", "Donner une fiche complète par artiste, plateforme par plateforme", "Montrer où chaque artiste est écouté, pays par pays", "Rester gratuit : ni serveur, ni clé d'API, ni dépendance"],
      en: ["Cross several public sources instead of a single platform", "Refresh the data every day with no manual step", "Give a full profile per artist, platform by platform", "Show where each artist is streamed, country by country", "Stay free: no server, no API key, no dependency"]
    },
    flow: ["Kworb · Deezer · IFPI · SNEP", "Node.js", "GitHub Actions", "Fichiers de données", "GitHub Pages"],
    approach: {
      fr: "Un script Node.js sans dépendance relit chaque jour les écoutes Spotify de 3 000 artistes, les vues YouTube, les classements Spotify, Apple Music et Deezer, et le classement quotidien de 72 pays. GitHub Actions le lance, enregistre le résultat dans le dépôt et le site se republie. Le navigateur complète en direct avec l'API Deezer, le catalogue Apple, Wikipédia et Wikidata. Les graphiques et les cartes sont dessinés à la main en SVG et en HTML. Les chiffres de marché, qui ne changent que quelques fois par an, restent dans des fichiers CSV modifiables.",
      en: "A dependency-free Node.js script re-reads every day the Spotify streams of 3,000 artists, YouTube views, the Spotify, Apple Music and Deezer charts, and the daily chart of 72 countries. GitHub Actions runs it, commits the result to the repository and the site republishes. The browser adds live data from the Deezer API, the Apple catalogue, Wikipedia and Wikidata. Charts and maps are hand-drawn in SVG and HTML. Market figures, which only change a few times a year, stay in editable CSV files."
    },
    results: {
      fr: "Un site en ligne de sept pages, bilingue, qui se tient à jour seul. Chaque limite est écrite à côté du chiffre : compteurs non officiels, écoutes par pays limitées au top 200 de chaque pays, plateformes qui ne publient pas leurs écoutes.",
      en: "A live seven-page bilingual site that keeps itself up to date. Each limit is written next to the figure: unofficial counters, streams by country limited to each country's top 200, platforms that do not publish stream counts."
    },
    gallery: [["assets/img/projets/streaming/cover.jpg", { fr: "Carte du monde des écoutes d'un artiste", en: "World map of an artist's streams" }]]
  },
  cube: {
    meta: {
      fr: ["Projet personnel", "Décembre 2026", "Site statique sur GitHub Pages"],
      en: ["Personal project", "December 2026", "Static site on GitHub Pages"]
    },
    context: {
      fr: "Résoudre un cube mélangé demande de lire ses 54 cases sans erreur, de calculer une solution, puis de la suivre sans se perdre. Le projet réunit ces trois étapes sur un téléphone, et explique la méthode au lieu de donner seulement une suite de lettres.",
      en: "Solving a scrambled cube means reading its 54 stickers without error, computing a solution, then following it without getting lost. The project brings these three steps together on a phone, and explains the method instead of only giving a string of letters."
    },
    goals: {
      fr: ["Lire les six faces avec la caméra ou des photos", "Résoudre les cubes du 2×2 au 7×7, le Pyraminx, le Skewb et le Megaminx", "Suivre les étapes des méthodes débutant et pro", "Animer chaque mouvement en 3D, avec export en vidéo", "Rester gratuit et utilisable hors ligne"],
      en: ["Read the six faces with the camera or photos", "Solve cubes from 2×2 to 7×7, the Pyraminx, the Skewb and the Megaminx", "Follow the steps of the beginner and advanced methods", "Animate every move in 3D, with video export", "Stay free and usable offline"]
    },
    flow: ["Caméra ou photo", "Lecture des couleurs", "Contrôle du cube", "Solveur", "Animation 3D"],
    approach: {
      fr: "La face est repérée dans l'image par ses cases unies et ses lignes, puis les couleurs sont classées toutes ensemble, chaque couleur étant attribuée le même nombre de fois. Le site vérifie que le cube est possible et redresse les photos tournées. Les solveurs tournent dans un calcul séparé pour garder la 3D fluide, et chaque solution est rejouée avant d'être affichée.",
      en: "The face is located in the image from its flat stickers and lines, then colours are classified all together, each colour being assigned the same number of times. The site checks that the cube is possible and straightens rotated photos. Solvers run in a separate worker to keep the 3D smooth, and each solution is replayed before being shown."
    },
    results: {
      fr: "Un site en ligne, installable sur téléphone, avec cours, entraînement aux formules et chronomètre. Des tests automatiques contrôlent les formules, les solveurs et la lecture des couleurs sur des images simulées.",
      en: "A live site, installable on a phone, with lessons, algorithm training and a timer. Automated tests check the algorithms, the solvers and colour reading on simulated images."
    },
    gallery: [
      ["assets/img/projets/cube/cover.jpg", { fr: "Solution suivie pas à pas", en: "Step-by-step solution" }],
      ["assets/img/projets/cube/megaminx.jpg", { fr: "Megaminx en 3D", en: "Megaminx in 3D" }],
      ["assets/img/projets/cube/formules.jpg", { fr: "Cours sur les formules OLL", en: "OLL algorithm lesson" }]
    ]
  },
  dwh: {
    meta: {
      fr: ["Conception & développement, en binôme avec Abel Thys", "Sept. 2025 — janv. 2026", "SAE S4 · BUT Science des Données"],
      en: ["Design & development, paired with Abel Thys", "Sep 2025 — Jan 2026", "Year-2 university project"]
    },
    context: {
      fr: "Bâtir une solution décisionnelle complète à partir de Chinook, la base transactionnelle d'un magasin de musique en ligne (11 tables, environ 15 000 lignes). Le défi : transformer une base pensée pour les opérations du quotidien en un entrepôt optimisé pour l'analyse stratégique.",
      en: "Build a complete decision-support solution from Chinook, the transactional database of an online music store (11 tables, about 15,000 rows). The challenge: turn a database designed for day-to-day operations into a warehouse optimised for strategic analysis."
    },
    goals: {
      fr: ["Analyser la source et identifier les axes d'analyse pertinents", "Concevoir un modèle en étoile (table de faits + dimensions)", "Mettre en place une architecture ELT en 3 couches (DSA, ODS, DWH)", "Automatiser les chargements avec SSIS", "Restituer les indicateurs clés dans Power BI"],
      en: ["Analyse the source and identify relevant analysis axes", "Design a star schema (fact table + dimensions)", "Set up a 3-layer ELT architecture (DSA, ODS, DWH)", "Automate loads with SSIS", "Deliver key indicators in Power BI"]
    },
    flow: ["Chinook", "DSA", "ODS", "DWH", "Power BI"],
    approach: {
      fr: "La DSA recopie la source à l'identique, l'ODS historise les données avec une date de chargement, puis le DWH restructure le tout en étoile, avec des dimensions à évolution lente (SCD2) pour garder l'historique des changements. Les flux sont orchestrés par des packages SSIS sous SQL Server.",
      en: "The DSA copies the source as is, the ODS historises the data with a load date, and the DWH restructures everything into a star schema, with slowly changing dimensions (SCD2) to keep the history of changes. Flows are orchestrated by SSIS packages on SQL Server."
    },
    results: {
      fr: "Un rapport Power BI multi-pages : synthèse globale, ventes, profil client, catalogue et performance des employés. Les flux SSIS s'exécutent de bout en bout de façon fiable et reproductible.",
      en: "A multi-page Power BI report: overall summary, sales, customer profile, catalogue and employee performance. SSIS flows run end to end reliably and reproducibly."
    },
    gallery: [
      ["assets/img/projets/data-warehouse/synthese.jpg", { fr: "Tableau de bord de synthèse", en: "Summary dashboard" }],
      ["assets/img/projets/data-warehouse/ventes.jpg", { fr: "Analyse des ventes", en: "Sales analysis" }],
      ["assets/img/projets/data-warehouse/clients.jpg", { fr: "Analyse client", en: "Customer analysis" }],
      ["assets/img/projets/data-warehouse/catalogue.jpg", { fr: "Catalogue musical", en: "Music catalogue" }],
      ["assets/img/projets/data-warehouse/employes.jpg", { fr: "Performance des employés", en: "Employee performance" }],
      ["assets/img/projets/data-warehouse/etoile.png", { fr: "Modèle en étoile", en: "Star schema" }],
      ["assets/img/projets/data-warehouse/ssis-load.png", { fr: "Chargement SSIS du DWH", en: "SSIS load of the DWH" }],
      ["assets/img/projets/data-warehouse/scd2.png", { fr: "Historisation SCD2", en: "SCD2 history" }]
    ]
  },
  ufc: {
    meta: {
      fr: ["Conception & développement (personnel)", "Projet portfolio", "Data Engineering & Machine Learning"],
      en: ["Design & development (personal)", "Portfolio project", "Data Engineering & Machine Learning"]
    },
    context: {
      fr: "Construire un pipeline de bout en bout, de style production, qui prédit le vainqueur d'un combat UFC, des CSV bruts jusqu'à un tableau de bord interactif. Le vrai sujet n'est pas le score brut mais la méthode : qualité des données testée, variables sans fuite temporelle et évaluation honnête face à une baseline.",
      en: "Build a production-style, end-to-end pipeline that predicts the winner of a UFC fight, from raw CSVs to an interactive dashboard. The real topic is not the raw score but the method: tested data quality, leakage-free features and an honest evaluation against a baseline."
    },
    goals: {
      fr: ["Stocker et interroger les données dans DuckDB", "Transformer et documenter avec dbt (staging puis marts)", "Garantir l'intégrité avec 29 tests automatisés", "Construire des variables sans fuite, avec un découpage train/test temporel", "Comparer plusieurs modèles et exposer les prédictions dans Streamlit"],
      en: ["Store and query the data in DuckDB", "Transform and document with dbt (staging then marts)", "Guarantee integrity with 29 automated tests", "Build leakage-free features with a time-based train/test split", "Compare several models and expose predictions in Streamlit"]
    },
    flow: ["CSV", "DuckDB", "dbt", "scikit-learn", "Streamlit"],
    approach: {
      fr: "Les modèles dbt de staging nettoient la source, les marts construisent la table d'apprentissage. Toutes les variables cumulées n'utilisent que les combats passés, et le modèle est entraîné sur les anciens combats puis testé sur les récents, comme en conditions réelles. Le modèle final est une régression logistique à 16 variables : plus simple, elle généralise mieux que Random Forest ou XGBoost, qui sur-apprennent.",
      en: "dbt staging models clean the source and marts build the training table. Every cumulative feature only uses past fights, and the model is trained on older fights then tested on recent ones, as in real conditions. The final model is a 16-feature logistic regression: simpler, it generalises better than Random Forest or XGBoost, which overfit."
    },
    results: {
      fr: "Environ 60 % d'accuracy en test, contre 51 % pour la baseline. C'est solide pour le MMA, où même les modèles professionnels plafonnent autour de 60 à 65 %. Les variables sans signal mesurable ont été écartées : un choix guidé par les données.",
      en: "About 60% test accuracy versus 51% for the baseline. That is solid for MMA, where even professional models plateau around 60 to 65%. Features with no measurable signal were dropped: a data-driven choice."
    },
    gallery: [
      ["assets/img/projets/ufc/predictions.jpg", { fr: "Prédictions du modèle pour un événement", en: "Model predictions for an event" }],
      ["assets/img/projets/ufc/dbt-tests.jpg", { fr: "29 tests de qualité dbt validés", en: "29 dbt quality tests passing" }]
    ]
  },
  monvoyage: {
    meta: {
      fr: ["Conception & développement (individuel)", "Semestre 3 · 2025-2026", "SAE S3 · BUT Science des Données"],
      en: ["Design & development (solo)", "Semester 3 · 2025-2026", "Year-2 university project"]
    },
    context: {
      fr: "Concevoir une application Python qui planifie un voyage de A à Z : l'utilisateur indique une ville, un nombre de jours et de personnes, et l'application collecte automatiquement les informations utiles sur le web pour générer un programme complet.",
      en: "Design a Python application that plans a trip from A to Z: the user enters a city, a number of days and people, and the app automatically collects useful information from the web to generate a complete itinerary."
    },
    goals: {
      fr: ["Collecter des données via des API et du scraping (BeautifulSoup)", "Structurer l'application en programmation orientée objet", "Estimer un budget par catégorie de dépense", "Générer un programme jour par jour", "Afficher les lieux sur une carte interactive (Folium)"],
      en: ["Collect data via APIs and scraping (BeautifulSoup)", "Structure the app with object-oriented programming", "Estimate a budget per spending category", "Generate a day-by-day itinerary", "Show places on an interactive map (Folium)"]
    },
    flow: ["API & scraping", "Pandas", "Classes POO", "Budget", "Carte Folium"],
    approach: {
      fr: "L'application s'articule autour de six classes (Voyage, Ville, Hôtel, Restaurant, Attraction, Transport). Chaque source (météo, hébergement, restauration, activités) est collectée par API ou scraping, puis nettoyée avec pandas.",
      en: "The app is built around six classes (Trip, City, Hotel, Restaurant, Attraction, Transport). Each source (weather, accommodation, food, activities) is collected through an API or scraping, then cleaned with pandas."
    },
    results: {
      fr: "Un itinéraire jour par jour, une carte interactive des points d'intérêt et un budget prévisionnel détaillé, à partir d'une simple saisie. Le projet est documenté par un notebook de démonstration sur Paris.",
      en: "A day-by-day itinerary, an interactive map of points of interest and a detailed budget forecast, from a single input. The project is documented by a demo notebook on Paris."
    },
    gallery: [
      ["assets/img/projets/monvoyage/comparaison.jpg", { fr: "Comparaison de destinations (Paris / Lyon)", en: "Destination comparison (Paris / Lyon)" }],
      ["assets/img/projets/monvoyage/classes.jpg", { fr: "Diagramme de classes UML", en: "UML class diagram" }],
      ["assets/img/projets/monvoyage/meteo.jpg", { fr: "Prévisions météo collectées", en: "Collected weather forecast" }],
      ["assets/img/projets/monvoyage/hotels.jpg", { fr: "Analyse des hôtels", en: "Hotel analysis" }],
      ["assets/img/projets/monvoyage/restaurants.jpg", { fr: "Restaurants & cafés", en: "Restaurants & cafés" }],
      ["assets/img/projets/monvoyage/budget.jpg", { fr: "Répartition du budget", en: "Budget breakdown" }]
    ]
  }
};

/* SCHÉMAS : colonnes de gauche à droite (t = titre, s = sous-titre) */
window.SCHEMAS = {
  hackathon: [[{ t: "INSEE" }, { t: "IDF Mobilités" }, { t: "France Travail" }], [{ t: "Python", s: { fr: "ingestion → Parquet", en: "ingestion → Parquet" } }], [{ t: "dbt staging" }, { t: "dbt marts", s: { fr: "étoile · 50 tests", en: "star · 50 tests" } }], [{ t: "Observable", s: { fr: "DuckDB-wasm", en: "DuckDB-wasm" } }], [{ t: "GitHub Pages", s: { fr: "rebuild hebdo (Actions)", en: "weekly rebuild (Actions)" } }]],
  dwh: [[{ t: "Chinook", s: { fr: "base OLTP · 11 tables", en: "OLTP · 11 tables" } }], [{ t: "DSA", s: { fr: "copie brute", en: "raw copy" } }], [{ t: "ODS", s: { fr: "historisation", en: "history" } }], [{ t: "DWH", s: { fr: "étoile + SCD2", en: "star + SCD2" } }], [{ t: "Power BI", s: { fr: "5 tableaux de bord", en: "5 dashboards" } }]],
  ufc: [[{ t: "CSV bruts", s: { fr: "combats & combattants", en: "fights & fighters" } }], [{ t: "DuckDB", s: { fr: "base analytique", en: "analytical DB" } }], [{ t: "dbt staging", s: { fr: "nettoyage", en: "cleaning" } }, { t: "dbt marts", s: { fr: "29 tests", en: "29 tests" } }], [{ t: "scikit-learn", s: { fr: "régression logistique", en: "logistic regression" } }], [{ t: "Streamlit", s: { fr: "démo interactive", en: "interactive demo" } }]],
  monvoyage: [[{ t: "API météo" }, { t: "Scraping hôtels" }, { t: "Scraping restos" }], [{ t: "Pandas", s: { fr: "nettoyage", en: "cleaning" } }], [{ t: "6 classes POO", s: { fr: "Voyage, Ville, Hôtel…", en: "Trip, City, Hotel…" } }], [{ t: "Programme" }, { t: "Budget" }, { t: "Carte Folium" }]],
  vdl: [[{ t: { fr: "Agents terrain", en: "Field staff" } }], [{ t: "Power Apps", s: { fr: "saisie mobile", en: "mobile input" } }], [{ t: "SharePoint", s: { fr: "stockage", en: "storage" } }], [{ t: "Power Automate", s: { fr: "flux temps réel", en: "real-time flows" } }], [{ t: "Power BI", s: { fr: "pilotage", en: "monitoring" } }, { t: "QGIS", s: { fr: "cartes d'incivilités", en: "incivility maps" } }]],
  aio: [[{ t: "ERP" }, { t: "CSV" }, { t: { fr: "E-mails", en: "Emails" } }], [{ t: "Python", s: "Playwright" }], [{ t: "PostgreSQL", s: { fr: "1 M+ enregistrements", en: "1M+ records" } }], [{ t: "Power BI", s: { fr: "finance & SLA", en: "finance & SLA" } }]]
};

/* FICHES EXPÉRIENCE : ouvertes en cliquant une étape du parcours */
window.XP = {
  vdl: {
    photos: [{"src": "assets/img/lieux/vdl.jpg", "cap": {"fr": "L'Hôtel de Ville et le beffroi de Lille", "en": "Lille City Hall and belfry"}, "credit": {"auteur": "Rémih", "licence": "Public domain", "page": "https://commons.wikimedia.org/wiki/File:H%C3%B4tel_de_Ville_et_beffroi_Lille_2.JPG"}}, {"src": "assets/img/lieux/vdl-grandplace.jpg", "cap": {"fr": "La Grand-Place de Lille", "en": "Lille's Grand-Place"}, "credit": {"auteur": "Zairon", "licence": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:Lille_Grand-Place_01.jpg"}}],
    logo: "assets/img/logos/vdl.png",
    company: { fr: "La Direction de la Propreté Publique de la Ville de Lille assure la propreté de l'espace public : nettoyage des rues, enlèvement des dépôts sauvages et lutte contre les incivilités.",
               en: "The City of Lille's Public Cleanliness Department keeps public spaces clean: street cleaning, removal of illegal dumping and fighting incivilities." },
    missions: { fr: ["Application mobile Power Apps de saisie terrain, connectée à SharePoint", "Flux Power Automate mettant à jour un tableau de bord Power BI en temps réel", "Cartographies décisionnelles des zones d'incivilités (QGIS, PyQGIS)", "Tableaux de bord Power BI (DAX) et automatisation VBA sous Excel"],
                en: ["Power Apps mobile field-input app connected to SharePoint", "Power Automate flows refreshing a Power BI dashboard in real time", "Decision maps of incivility hotspots (QGIS, PyQGIS)", "Power BI dashboards (DAX) and Excel VBA automation"] },
    results: { fr: "Des données terrain disponibles immédiatement pour décider où intervenir, et des coûts de suivi rationalisés.", en: "Field data available immediately to decide where to act, with streamlined tracking costs." },
    gallery: [["assets/img/stage/fiche-vdl.jpg", { fr: "Fiche métier du stage", en: "Internship job sheet" }]]
  },
  aio: {
    photos: [{"src": "assets/img/lieux/aio.jpg", "cap": {"fr": "Le quartier d'affaires du Kirchberg, Luxembourg", "en": "Kirchberg business district, Luxembourg"}, "credit": {"auteur": "Plumbago Capensis", "licence": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:Kirchberg_Luxembourg_1.jpg"}}],
    logo: "assets/img/logos/aio.png",
    company: { fr: "All In One Technologies est une entreprise technologique basée au Luxembourg.", en: "All In One Technologies is a technology company based in Luxembourg." },
    missions: { fr: ["Automatisation Python (Playwright) de l'extraction de 50+ rapports financiers mensuels", "Centralisation de plus d'un million d'enregistrements (ERP, CSV, e-mails) dans PostgreSQL", "Tableaux de bord Power BI de performance financière et de suivi des SLA"],
                en: ["Python automation (Playwright) extracting 50+ monthly financial reports", "Centralised 1M+ records (ERP, CSV, emails) in PostgreSQL", "Power BI dashboards for financial performance and SLA tracking"] },
    results: { fr: "Extraction passée de 5 h à 3 min, et délais d'intervention réduits de 4 jours.", en: "Extraction cut from 5 h to 3 min, and response times reduced by 4 days." },
    gallery: [["assets/img/stage/fiche-aio.jpg", { fr: "Fiche métier du stage", en: "Internship job sheet" }]]
  }
};
