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
