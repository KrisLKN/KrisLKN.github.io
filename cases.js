/* ÉTUDES DE CAS : contenu affiché quand on ouvre un projet (FR / EN). */
window.CASES = {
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
