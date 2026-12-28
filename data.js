/*
  CONTENU DU PORTFOLIO (FR / EN)
  ------------------------------------------------------------
  Tous les textes du site sont ici. Modifiez-les puis rechargez la page.
  - ui      : textes fixes de l'interface (menus, titres, boutons)
  - stats   : chiffres clés animés
  - timeline: parcours (le premier élément "current: true" est mis en avant)
  - projects: projets (cat = filtres ; skills = compétences liées)
  - skills  : groupes de compétences (cliquer une compétence filtre les projets)
*/
window.SITE = {
  person: {
    first: "Kris",
    last: "Lokoun",
    email: "kris.lokoun.etu@univ-lille.fr",
    linkedin: "https://www.linkedin.com/in/kris-lokoun-4a5714353/",
    github: "https://github.com/KrisLKN",
    cv: "assets/docs/cv.pdf"
  },

  ui: {
    "nav.about":      { fr: "À propos", en: "About" },
    "nav.journey":    { fr: "Parcours", en: "Journey" },
    "nav.projects":   { fr: "Projets", en: "Projects" },
    "nav.skills":     { fr: "Compétences", en: "Skills" },
    "nav.contact":    { fr: "Contact", en: "Contact" },
    "nav.office":     { fr: "Bureau 3D", en: "3D office" },
    "nav.cv":         { fr: "CV", en: "Resume" },

    "hero.badge":     { fr: "Alternant Data Analyst · La Poste Groupe", en: "Data Analyst apprentice · La Poste Groupe" },
    "hero.role":      { fr: "Data Analyst & Business Intelligence", en: "Data Analyst & Business Intelligence" },
    "hero.lead":      { fr: "Je relie les données du terrain aux décisions : des flux automatisés jusqu'aux tableaux de bord que les équipes utilisent vraiment.",
                        en: "I connect field data to decisions: from automated data flows to dashboards that teams actually use." },
    "hero.cta1":      { fr: "Voir mes projets", en: "See my projects" },
    "hero.cta2":      { fr: "Télécharger mon CV", en: "Download my resume" },
    "hero.cta3":      { fr: "Entrer dans mon bureau 3D", en: "Enter my 3D office" },
    "hero.hint":      { fr: "Bougez la souris sur les données", en: "Move your mouse over the data" },
    "step.collect":   { fr: "Collecter", en: "Collect" },
    "step.model":     { fr: "Modéliser", en: "Model" },
    "step.analyse":   { fr: "Analyser", en: "Analyse" },
    "step.share":     { fr: "Restituer", en: "Deliver" },

    "about.kicker":   { fr: "À propos", en: "About" },
    "about.title":    { fr: "La chaîne complète de la donnée", en: "The full data chain" },
    "about.p1":       { fr: "Étudiant en 3ᵉ année de BUT Science des Données (parcours VCOD, Visualisation et Conception d'Outils Décisionnels) à l'IUT de Lille, en alternance chez La Poste Groupe.",
                        en: "Third-year Data Science bachelor student (BUT, VCOD track: decision-support tools and visualisation) at IUT de Lille, working as an apprentice at La Poste Groupe." },
    "about.p2":       { fr: "Je travaille sur toute la chaîne : collecte et scraping, intégration ETL, modélisation en étoile, analyse, puis restitution dans des tableaux de bord clairs que les équipes métier utilisent vraiment.",
                        en: "I work across the whole chain: collection and scraping, ETL integration, star-schema modelling, analysis, and finally clear dashboards that business teams actually use." },
    "about.p3":       { fr: "Ce qui me motive : rendre la donnée fiable, simple et utile, et faire gagner du temps grâce à l'automatisation.",
                        en: "What drives me: making data reliable, simple and useful, and saving people time through automation." },
    "about.lang":     { fr: "Langues", en: "Languages" },
    "about.langs":    { fr: "Français (natif) · Anglais (C1)", en: "French (native) · English (C1)" },
    "about.soft":     { fr: "Savoir-être", en: "Soft skills" },
    "about.softs":    { fr: "Esprit d'équipe · Adaptabilité · Vulgarisation des analyses", en: "Team spirit · Adaptability · Explaining analyses clearly" },
    "about.cert":     { fr: "Certification", en: "Certification" },
    "about.certs":    { fr: "RGPD, cours en ligne de la CNIL : 4 modules validés (80 à 98 %), janvier 2026", en: "GDPR, CNIL online course: 4 modules passed (80–98%), January 2026" },
    "about.loc":      { fr: "Hauts-de-France", en: "Hauts-de-France, France" },

    "journey.kicker": { fr: "Parcours", en: "Journey" },
    "journey.title":  { fr: "Expérience & formation", en: "Experience & education" },
    "journey.now":    { fr: "En cours", en: "Current" },
    "journey.more":   { fr: "Voir la fiche", en: "View details" },
    "xp.company":     { fr: "L'entreprise", en: "The company" },
    "xp.missions":    { fr: "Mes missions", en: "My missions" },
    "xp.schema":      { fr: "Ce que j'ai construit", en: "What I built" },
    "xp.results":     { fr: "Résultats", en: "Results" },
    "xp.tools":       { fr: "Outils", en: "Tools" },
    "case.schema":    { fr: "Architecture", en: "Architecture" },
    "case.team":      { fr: "Équipe", en: "Team" },

    "projects.kicker":{ fr: "Projets", en: "Projects" },
    "projects.title": { fr: "Réalisations choisies", en: "Selected work" },
    "projects.all":   { fr: "Tous", en: "All" },
    "projects.details":{ fr: "Détails", en: "Details" },
    "projects.demo":  { fr: "Démo", en: "Demo" },
    "projects.empty": { fr: "Aucun projet pour ce filtre.", en: "No project for this filter." },
    "projects.case":  { fr: "Étude de cas", en: "Case study" },
    "projects.page":  { fr: "Page complète", en: "Full page" },

    "case.context":   { fr: "Contexte", en: "Context" },
    "case.goals":     { fr: "Objectifs", en: "Goals" },
    "case.flow":      { fr: "Pipeline", en: "Pipeline" },
    "case.approach":  { fr: "Démarche", en: "Approach" },
    "case.results":   { fr: "Résultats", en: "Results" },
    "case.gallery":   { fr: "Galerie", en: "Gallery" },

    "skills.kicker":  { fr: "Compétences", en: "Skills" },
    "skills.title":   { fr: "Stack technique", en: "Tech stack" },
    "skills.hint":    { fr: "Chaque compétence est reliée aux projets et expériences où je l'ai utilisée. Survolez pour voir les liens, cliquez pour filtrer les projets.", en: "Each skill is linked to the projects and roles where I used it. Hover to see the links, click to filter the projects." },
    "skills.drag":    { fr: "Glissez pour faire tourner", en: "Drag to rotate" },
    "skills.legend.hub": { fr: "Projets & expériences", en: "Projects & roles" },

    "video.kicker":   { fr: "Présentation", en: "Introduction" },
    "video.title":    { fr: "En vidéo", en: "On video" },
    "video.play":     { fr: "Lancer la vidéo", en: "Play the video" },

    "reco.kicker":    { fr: "Recommandation", en: "Recommendation" },

    "contact.kicker": { fr: "Contact", en: "Contact" },
    "contact.title":  { fr: "Travaillons ensemble", en: "Let's work together" },
    "contact.lead":   { fr: "Un sujet data, un tableau de bord ou une automatisation à imaginer ? Écrivez-moi.", en: "A data topic, a dashboard or an automation to design? Get in touch." },
    "contact.copy":   { fr: "Copier l'e-mail", en: "Copy email" },
    "contact.copied": { fr: "E-mail copié", en: "Email copied" },
    "contact.write":  { fr: "M'écrire", en: "Email me" },

    "footer":         { fr: "Conçu et développé par Kris Lokoun · HTML, CSS, JavaScript, Three.js", en: "Designed and built by Kris Lokoun · HTML, CSS, JavaScript, Three.js" }
  },

  stats: [
    { value: 5, suffix: " h → 3 min", label: { fr: "pour extraire 50+ rapports mensuels, grâce à Python", en: "to extract 50+ monthly reports, with Python" } },
    { value: 1, suffix: " M+", label: { fr: "enregistrements centralisés dans PostgreSQL", en: "records centralised in PostgreSQL" } },
    { value: 15000, suffix: "", label: { fr: "lignes traitées par un pipeline ETL en 3 couches", en: "rows processed by a 3-layer ETL pipeline" } },
    { value: 29, suffix: "", label: { fr: "tests dbt au vert sur un pipeline de Machine Learning", en: "passing dbt tests on a Machine Learning pipeline" } }
  ],

  timeline: [
    {
      current: true,
      when: { fr: "2026 — aujourd'hui", en: "2026 — present" },
      title: { fr: "Alternant Data Analyst", en: "Data Analyst apprentice" },
      id: "laposte",
      org: "La Poste Groupe · BSCC DEX Hauts-de-France",
      text: { fr: "", en: "" },
      tags: []
    },
    {
      id: "hackathon",
      case: "hackathon",
      when: { fr: "Nov. 2026", en: "Nov 2026" },
      title: { fr: "Hackathon HackaViz Mobilités 2026", en: "HackaViz Mobilités 2026 hackathon" },
      org: "Défi 2 · Les mobilités et l'emploi · Équipe YSSAK",
      text: { fr: "Pipeline open data de bout en bout : ingestion de 14 sources, modèles dbt testés sur DuckDB, tableau de bord Observable et déploiement automatique sur GitHub Pages.",
              en: "End-to-end open data pipeline: 14 sources ingested, tested dbt models on DuckDB, Observable dashboard and automatic deployment to GitHub Pages." },
      tags: ["Python", "dbt", "DuckDB", "Observable", "GitHub Actions"]
    },
    {
      when: { fr: "Avr. — juin 2026", en: "Apr — Jun 2026" },
      title: { fr: "Stagiaire Data Analyst, aide à la décision", en: "Data Analyst intern, decision support" },
      id: "vdl",
      org: "Ville de Lille",
      img: "assets/img/stage/vdl.jpg",
      text: { fr: "Application Power Apps de collecte terrain et flux Power Automate alimentant un tableau de bord Power BI en temps réel. Cartographies décisionnelles (QGIS) des zones d'incivilités et automatisation du reporting.",
              en: "Power Apps field-data app and Power Automate flows feeding a real-time Power BI dashboard. Decision maps (QGIS) of incivility hotspots and automated reporting." },
      tags: ["Power Apps", "Power Automate", "Power BI", "QGIS", "VBA"]
    },
    {
      when: { fr: "Juil. — août 2025", en: "Jul — Aug 2025" },
      title: { fr: "Stagiaire Data Analyst, BI Developer", en: "Data Analyst intern, BI Developer" },
      id: "aio",
      org: "All In One Technologies · Luxembourg",
      img: "assets/img/stage/aio.jpg",
      text: { fr: "Automatisation Python (Playwright) : 50+ rapports mensuels extraits en 3 min au lieu de 5 h. Centralisation de 1 M+ enregistrements (ERP, CSV, e-mails) dans PostgreSQL. Tableaux de bord financiers et suivi des SLA : délais d'intervention réduits de 4 jours.",
              en: "Python automation (Playwright): 50+ monthly reports extracted in 3 min instead of 5 h. Centralised 1M+ records (ERP, CSV, emails) in PostgreSQL. Financial dashboards and SLA tracking: response times cut by 4 days." },
      tags: ["Python", "Playwright", "PostgreSQL", "Power BI"]
    },
    {
      when: { fr: "2024 — 2027", en: "2024 — 2027" },
      title: { fr: "BUT Science des Données, parcours VCOD", en: "Data Science bachelor (BUT), VCOD track" },
      org: "IUT de Lille · site de Roubaix",
      text: { fr: "Collecte, intégration, entrepôts de données, statistiques et visualisation décisionnelle. 3ᵉ année en alternance.",
              en: "Data collection, integration, warehousing, statistics and decision-support visualisation. Third year as an apprentice." },
      tags: ["SQL", "R", "Python", "SSIS", "Power BI"]
    },
    {
      when: { fr: "Juin 2024", en: "June 2024" },
      title: { fr: "Baccalauréat, spécialité scientifique", en: "Baccalaureate, science major" },
      org: "École Européenne Luxembourg 2",
      text: { fr: "", en: "" },
      tags: []
    }
  ],

  filters: [
    { id: "bi",  label: { fr: "Power BI", en: "Power BI" } },
    { id: "sql", label: { fr: "SQL & ETL", en: "SQL & ETL" } },
    { id: "py",  label: { fr: "Python", en: "Python" } },
    { id: "ml",  label: { fr: "Machine Learning", en: "Machine Learning" } },
    { id: "web", label: { fr: "Web & dataviz", en: "Web & dataviz" } }
  ],

  /* L'espace « Projets perso » : il réunit tous les projets marqués perso: true ci-dessous. */
  perso: {
    title: { fr: "Projets perso", en: "Personal projects" },
    text: { fr: "Faits sur mon temps libre. Tout s'ouvre dans le navigateur, sur téléphone comme sur ordinateur.",
            en: "Built in my spare time. Everything opens in the browser, on a phone or a computer." }
  },

  projects: [
    {
      id: "hackathon",
      cat: ["sql", "py", "bi"],
      kicker: { fr: "Hackathon · HackaViz Mobilités 2026 · équipe de 5", en: "Hackathon · HackaViz Mobilités 2026 · team of 5" },
      title: "Aller travailler en Île-de-France",
      text: { fr: "Défi 2, « Les mobilités et l'emploi » : 14 jeux de données ouverts (INSEE, Île-de-France Mobilités, France Travail…) transformés par dbt sur DuckDB, puis publiés dans un site interactif de cartes et de graphiques, reconstruit chaque semaine par GitHub Actions.",
              en: "Challenge 2, \"Mobility and employment\": 14 open datasets (INSEE, Île-de-France Mobilités, France Travail…) transformed with dbt on DuckDB, then published as an interactive site of maps and charts, rebuilt every week by GitHub Actions." },
      metrics: [ { v: "14", l: { fr: "sources ouvertes", en: "open sources" } }, { v: "50", l: { fr: "tests dbt", en: "dbt tests" } }, { v: "235 000", l: { fr: "flux domicile-travail", en: "commute flows" } } ],
      img: "assets/img/projets/hackathon/cover.jpg",
      skills: ["Python", "dbt", "DuckDB", "SQL", "Modèle en étoile", "Observable", "GitHub Actions"],
      demo: "https://tourbiriad26-hub.github.io/hakathon_mobilite/",
      github: "https://github.com/tourbiriad26-hub/hakathon_mobilite"
    },
    {
      id: "dwh",
      cat: ["bi", "sql"],
      kicker: { fr: "Projet phare · SAE S4 · en binôme", en: "Flagship · university project · pair work" },
      title: "Data Warehouse Chinook",
      text: { fr: "Entrepôt de données complet à partir d'une base transactionnelle : pipeline ELT en 3 couches (DSA → ODS → DWH) avec SSIS, historisation SCD2, modèle en étoile et 5 tableaux de bord Power BI.",
              en: "Full data warehouse built from a transactional database: 3-layer ELT pipeline (DSA → ODS → DWH) with SSIS, SCD2 history, star schema and 5 Power BI dashboards." },
      metrics: [ { v: "11", l: { fr: "tables sources", en: "source tables" } }, { v: "15 000", l: { fr: "lignes", en: "rows" } }, { v: "5", l: { fr: "dashboards", en: "dashboards" } } ],
      img: "assets/img/projets/dwh-synthese.jpg",
      img2: "assets/img/projets/dwh-etoile.png",
      skills: ["SQL Server", "SSIS", "ETL / ELT", "Modèle en étoile", "SCD2", "Power BI", "DAX"],
      details: "projets/data-warehouse.html",
      github: "https://github.com/KrisLKN/data-warehouse-chinook-s4"
    },
    {
      id: "monvoyage",
      cat: ["py"],
      kicker: { fr: "Projet Python · SAE S3", en: "Python project · university project" },
      title: "MonVoyage",
      text: { fr: "Application Python orientée objet de planification de voyages : scraping, API REST météo, comparaison d'hôtels et de restaurants, budget et carte interactive.",
              en: "Object-oriented Python trip planner: scraping, weather REST API, hotel and restaurant comparison, budget and interactive map." },
      metrics: [ { v: "6", l: { fr: "classes POO", en: "OOP classes" } }, { v: "4", l: { fr: "sources de données", en: "data sources" } }, { v: "1", l: { fr: "carte interactive", en: "interactive map" } } ],
      img: "assets/img/projets/monvoyage.jpg",
      img2: "assets/img/projets/monvoyage-classes.jpg",
      skills: ["Python", "BeautifulSoup", "API REST", "Pandas", "Folium", "Matplotlib"],
      details: "projets/monvoyage.html",
      github: "https://github.com/KrisLKN/monvoyage-s3"
    },
    {
      id: "fresque",
      perso: true,
      line: { fr: "La Terre en 3D à n'importe quelle date, de sa naissance à aujourd'hui", en: "The Earth in 3D at any date, from its birth to today" },
      cat: ["web", "py"],
      kicker: { fr: "Projet personnel · Histoire & 3D", en: "Personal project · History & 3D" },
      title: "Depuis toujours",
      text: { fr: "Tire une règle du temps et regarde la Terre changer : ses États, ses villes, les gens nés cette année-là, les dinosaures trouvés sous tes pieds. Chaque pays s'ouvre comme un bloc de sol, une couche par époque, et a son propre film de deux minutes : ses frontières, ses grands moments, ceux qui l'ont dirigé. On peut aussi le voir comme s'il avait cent habitants : combien vivent en ville, ont internet, vont à l'école. Un film de 16 minutes raconte tout d'une traite. La planète change de matière à chaque époque, du magma à la nuit électrique.",
              en: "Drag a ruler through time and watch the Earth change: its states, its cities, the people born that year, the dinosaurs found under your feet. Each country opens up like a block of ground, one layer per era, and has its own two-minute film: its borders, its great moments, the people who ruled it. You can also see it as if it had a hundred inhabitants: how many live in cities, use the internet, go to school. A 16-minute film tells it all in one go. The planet changes material with every era, from magma to electric night." },
      metrics: [ { v: "550", l: { fr: "cartes des États", en: "maps of states" } }, { v: "205", l: { fr: "pays, couche par couche", en: "countries, layer by layer" } }, { v: "19 139", l: { fr: "personnes placées sur la Terre", en: "people placed on the Earth" } } ],
      img: "assets/img/projets/fresque/cover.jpg",
      skills: ["JavaScript", "Three.js", "GLSL", "Python", "DuckDB", "Wikidata", "GitHub Actions"],
      demo: "depuis-toujours/",
      parts: [
        { t: { fr: "Explorer une année", en: "Explore a year" }, href: "depuis-toujours/#/an/1500", img: "assets/img/projets/fresque/affiche-explorer.webp" },
        { t: { fr: "Un pays, couche par couche", en: "A country, layer by layer" }, href: "depuis-toujours/#/pays/FR", img: "assets/img/projets/fresque/affiche-pays.webp" },
        { t: { fr: "La vie des gens : 100 habitants", en: "People's lives: 100 inhabitants" }, href: "depuis-toujours/#/pays/BD/vie-ville", img: "assets/img/projets/fresque/affiche-vie.webp" },
        { t: { fr: "Un thème : se déplacer", en: "A theme: getting around" }, href: "depuis-toujours/#/theme/se-deplacer/1", img: "assets/img/projets/fresque/affiche-theme.webp" },
        { t: { fr: "La frise des États", en: "The river of states" }, href: "depuis-toujours/#/frise", img: "assets/img/projets/fresque/affiche-frise.webp" },
        { t: { fr: "Le film", en: "The film" }, href: "depuis-toujours/#chapitre-7", img: "assets/img/projets/fresque/affiche-7.webp" }
      ],
      github: "https://github.com/KrisLKN/KrisLKN.github.io/tree/main/depuis-toujours"
    },
    {
      id: "afrique",
      perso: true,
      line: { fr: "Le continent en 3D depuis la Pangée, et ses 54 pays étape par étape", en: "The continent in 3D since Pangaea, and its 54 countries step by step" },
      cat: ["web", "py"],
      kicker: { fr: "Projet personnel · Histoire & 3D", en: "Personal project · History & 3D" },
      title: "L'Afrique depuis toujours",
      text: { fr: "Un globe blanc, l'Afrique en or et en relief. On suit le continent en 54 moments, avec ses royaumes et ses liens avec le reste du monde : la route de l'or, La Mecque, la traite, les capitales coloniales. Puis on apprend un pays dans l'ordre : avant, colonisé, libre, ses dirigeants, ses coups d'État, ses tournants. Cinq questions à la fin, et son drapeau se plante sur le globe.",
              en: "A white globe, with Africa in gold and in relief. You follow the continent through 54 moments, with its kingdoms and its ties to the rest of the world: the gold road, Mecca, the slave trade, the colonial capitals. Then you learn a country in order: before, colonised, free, its leaders, its coups, its turning points. Five questions at the end, and its flag is planted on the globe." },
      metrics: [ { v: "54", l: { fr: "pays à maîtriser", en: "countries to master" } }, { v: "416", l: { fr: "passages au pouvoir", en: "terms in power" } }, { v: "184", l: { fr: "coups d'État datés", en: "dated coups" } } ],
      img: "assets/img/projets/afrique/cover.jpg",
      skills: ["JavaScript", "Three.js", "GLSL", "Python", "Wikidata", "GitHub Actions"],
      demo: "afrique/",
      parts: [
        { t: { fr: "Le continent : le voyage de Mansa Moussa", en: "The continent: Mansa Musa's journey" }, href: "afrique/#/temps/24", img: "assets/img/projets/afrique/affiche-continent.webp" },
        { t: { fr: "Un pays : le Ghana, étape par étape", en: "A country: Ghana, step by step" }, href: "afrique/#/pays/GH", img: "assets/img/projets/afrique/affiche-pays.webp" },
        { t: { fr: "Les 54 pays et leurs drapeaux", en: "The 54 countries and their flags" }, href: "afrique/#/pays", img: "assets/img/projets/afrique/affiche-liste.webp" }
      ],
      github: "https://github.com/KrisLKN/KrisLKN.github.io/tree/main/afrique"
    },
    {
      id: "france",
      perso: true,
      line: { fr: "Le climat, les prénoms, les âges, les voitures et le chômage en 3D", en: "Climate, first names, ages, cars and unemployment in 3D" },
      cat: ["web", "sql", "py"],
      kicker: { fr: "Projet personnel · Données ouvertes & 3D", en: "Personal project · Open data & 3D" },
      title: "La France en relief",
      text: { fr: "Cinq sujets de données publiques, chacun avec sa forme en 3D : les prénoms en galaxie, le climat en spirale, les âges en vase, les voitures en parking, le chômage en montagnes. On tape sa ville, son département ou son prénom, et la forme répond.",
              en: "Five open-data topics, each with its own 3D shape: first names as a galaxy, climate as a spiral, ages as a vase, cars as a car park, unemployment as mountains. Type a town, a department or a first name, and the shape answers." },
      metrics: [ { v: "9,2 M", l: { fr: "lignes lues", en: "rows read" } }, { v: "19", l: { fr: "contrôles bloquants", en: "blocking checks" } }, { v: "5", l: { fr: "formes en 3D", en: "3D shapes" } } ],
      img: "assets/img/projets/france/cover.jpg",
      skills: ["Python", "DuckDB", "SQL", "JavaScript", "Three.js", "GitHub Actions"],
      demo: "france/",
      parts: [
        { t: { fr: "La galaxie des prénoms", en: "The galaxy of first names" }, href: "france/prenoms/", img: "france/commun/affiches/prenoms.webp" },
        { t: { fr: "La spirale du climat", en: "The climate spiral" }, href: "france/climat/", img: "france/commun/affiches/climat.webp" },
        { t: { fr: "Le vase des âges", en: "The vase of ages" }, href: "france/ages/", img: "france/commun/affiches/ages.webp" },
        { t: { fr: "La vague électrique", en: "The electric wave" }, href: "france/voitures/", img: "france/commun/affiches/voitures.webp" },
        { t: { fr: "Le relief du chômage", en: "The unemployment range" }, href: "france/chomage/", img: "france/commun/affiches/chomage.webp" }
      ],
      github: "https://github.com/KrisLKN/KrisLKN.github.io/tree/main/france"
    },
    {
      id: "ciel",
      perso: true,
      line: { fr: "Le ciel au bout du téléphone, même sans réseau", en: "The sky at the end of your phone, even offline" },
      cat: ["web"],
      kicker: { fr: "Projet personnel · Astronomie & 3D", en: "Personal project · Astronomy & 3D" },
      title: "Ciel en direct",
      text: { fr: "On lève le téléphone : étoiles, planètes et constellations s'affichent à leur place, même sans réseau. Le site dit aussi ce qui se voit ce soir, montre le système solaire en 3D et se joue comme un quiz.",
              en: "Raise the phone: stars, planets and constellations show up where they are, even offline. The site also tells what can be seen tonight, shows the solar system in 3D and can be played as a quiz." },
      metrics: [ { v: "88", l: { fr: "constellations", en: "constellations" } }, { v: "123", l: { fr: "galaxies, nébuleuses et amas", en: "galaxies, nebulae and clusters" } }, { v: "0", l: { fr: "compte, serveur", en: "accounts, servers" } } ],
      img: "assets/img/projets/ciel/cover.jpg",
      skills: ["JavaScript", "Three.js", "WebGL", "Capteurs du téléphone", "Git"],
      demo: "ciel/",
      github: "https://github.com/KrisLKN/KrisLKN.github.io/tree/main/ciel"
    },
    {
      id: "voyage",
      perso: true,
      line: { fr: "Un globe pour trouver où partir", en: "A globe to find where to go" },
      cat: ["web"],
      kicker: { fr: "Projet personnel · Globe 3D", en: "Personal project · 3D globe" },
      title: "MonVoyage 3D",
      text: { fr: "Un globe en 3D pour chercher un lieu, préparer un voyage, suivre son budget et garder ses souvenirs. Nouvelle version web du projet Python MonVoyage. Les données restent sur l'appareil, protégées par un code si on le souhaite.",
              en: "A 3D globe to search for a place, prepare a trip, track the budget and keep memories. New web version of the MonVoyage Python project. Data stays on the device, protected by a code if wanted." },
      metrics: [ { v: "250", l: { fr: "pays et territoires", en: "countries and territories" } }, { v: "5", l: { fr: "styles de globe", en: "globe styles" } }, { v: "0", l: { fr: "compte, serveur", en: "accounts, servers" } } ],
      img: "assets/img/projets/voyage/cover.jpg",
      skills: ["JavaScript", "Three.js", "WebGL", "Chiffrement", "Git"],
      demo: "monvoyage/",
      github: "https://github.com/KrisLKN/KrisLKN.github.io/tree/main/monvoyage"
    },
    {
      id: "gabarit",
      perso: true,
      line: { fr: "Un corps en 3D, ses muscles et ses progrès", en: "A 3D body, its muscles and its progress" },
      cat: ["web"],
      kicker: { fr: "Projet personnel · Sport & 3D", en: "Personal project · Sport & 3D" },
      title: "Gabarit",
      text: { fr: "Un corps en 3D à ses mesures, 79 mouvements animés avec les muscles qui travaillent, un programme de 8 semaines et un suivi. La caméra compte les répétitions. Les données restent sur l'appareil, chiffrées si on le souhaite.",
              en: "A 3D body with your measurements, 79 animated moves showing the muscles at work, an 8-week programme and progress tracking. The camera counts repetitions. Data stays on the device, encrypted if wanted." },
      metrics: [ { v: "79", l: { fr: "mouvements animés", en: "animated moves" } }, { v: "8", l: { fr: "semaines de programme", en: "weeks of programme" } }, { v: "176", l: { fr: "aliments de base", en: "basic foods" } } ],
      img: "assets/img/projets/gabarit/cover.jpg",
      skills: ["JavaScript", "Three.js", "Vision par ordinateur", "Chiffrement", "Git"],
      demo: "gabarit/",
      github: "https://github.com/KrisLKN/KrisLKN.github.io/tree/main/gabarit"
    },
    {
      id: "cube",
      perso: true,
      vig: "assets/img/projets/cube/vignette.jpg",
      line: { fr: "Un cube filmé, puis résolu pas à pas", en: "A cube filmed, then solved step by step" },
      cat: ["web"],
      kicker: { fr: "Projet personnel · Vision & 3D", en: "Personal project · Vision & 3D" },
      title: "Solveur de cube 3D",
      text: { fr: "Site qui lit un Rubik's Cube avec la caméra, calcule la solution et la joue en 3D, mouvement par mouvement. Il apprend aussi les méthodes débutant et pro. Tout se passe dans le navigateur, sans serveur.",
              en: "Site that reads a Rubik's Cube with the camera, computes the solution and plays it in 3D, move by move. It also teaches the beginner and advanced methods. Everything runs in the browser, with no server." },
      metrics: [ { v: "9", l: { fr: "casse-têtes résolus", en: "puzzles solved" } }, { v: "119", l: { fr: "cas F2L, OLL et PLL animés", en: "animated F2L, OLL and PLL cases" } }, { v: "0", l: { fr: "serveur", en: "servers" } } ],
      img: "assets/img/projets/cube/cover.jpg",
      skills: ["JavaScript", "Three.js", "Vision par ordinateur", "Git"],
      demo: "cube-solver/",
      github: "https://github.com/KrisLKN/KrisLKN.github.io/tree/main/cube-solver"
    },
    {
      id: "streaming",
      perso: true,
      vig: "assets/img/projets/streaming/vignette.jpg",
      line: { fr: "3 000 artistes suivis chaque jour", en: "3,000 artists tracked every day" },
      cat: ["web"],
      kicker: { fr: "Projet personnel · Tableau de bord web", en: "Personal project · Web dashboard" },
      title: "Le streaming musical en chiffres",
      text: { fr: "Tableau de bord public du streaming musical, en français et en anglais : marché mondial, fiche complète de 3 000 artistes plateforme par plateforme, classements du jour et cartes du monde des écoutes par pays. Les données sont relues chaque jour par GitHub Actions, sans serveur ni clé d'API.",
              en: "Public music streaming dashboard, in French and English: global market, full profile of 3,000 artists platform by platform, daily charts and world maps of streams by country. Data is refreshed every day by GitHub Actions, with no server and no API key." },
      metrics: [ { v: "3 000", l: { fr: "artistes suivis", en: "artists tracked" } }, { v: "72", l: { fr: "pays cartographiés", en: "countries mapped" } }, { v: "1 / jour", l: { fr: "mise à jour automatique", en: "automatic refresh" } } ],
      img: "assets/img/projets/streaming/cover.jpg",
      skills: ["JavaScript", "API REST", "GitHub Actions", "Git"],
      demo: "https://krislkn.github.io/streaming-musical/",
      github: "https://github.com/KrisLKN/streaming-musical"
    },
    {
      id: "anime",
      perso: true,
      vig: "assets/img/projets/anime/vignette.jpg",
      line: { fr: "Le marché, les œuvres et les cartes", en: "The market, the titles and the maps" },
      cat: ["web"],
      kicker: { fr: "Projet personnel · Tableau de bord web", en: "Personal project · Web dashboard" },
      title: "Anime et manga en chiffres",
      text: { fr: "Tableau de bord du marché de l'anime et du manga : revenus, œuvres les plus suivies, classements du jour, studios et cartes par pays. Les données sont relues chaque jour par GitHub Actions, sans serveur ni clé d'API.",
              en: "Dashboard of the anime and manga market: revenue, most followed titles, daily charts, studios and maps by country. Data is refreshed every day by GitHub Actions, with no server and no API key." },
      metrics: [ { v: "3 000", l: { fr: "œuvres suivies", en: "titles tracked" } }, { v: "94", l: { fr: "pays cartographiés", en: "countries mapped" } }, { v: "1 / jour", l: { fr: "mise à jour automatique", en: "automatic refresh" } } ],
      img: "assets/img/projets/anime/cover.jpg",
      skills: ["JavaScript", "API REST", "GitHub Actions", "Git"],
      demo: "https://krislkn.github.io/anime-manga-data/",
      github: "https://github.com/KrisLKN/anime-manga-data"
    },
    {
      id: "ufc",
      perso: true,
      vig: "assets/img/projets/ufc/vignette.jpg",
      line: { fr: "Deux combattants, un pronostic", en: "Two fighters, one prediction" },
      cat: ["py", "ml", "sql"],
      kicker: { fr: "Projet personnel · Data Engineering & ML", en: "Personal project · Data Engineering & ML" },
      title: "UFC Fight Predictor",
      text: { fr: "Pipeline dbt sur DuckDB alimentant un modèle de Machine Learning qui prédit l'issue des combats UFC, testé contre une baseline, avec une démo interactive.",
              en: "dbt pipeline on DuckDB feeding a Machine Learning model that predicts UFC fight outcomes, evaluated against a baseline, with an interactive demo." },
      metrics: [ { v: "29", l: { fr: "tests dbt", en: "dbt tests" } }, { v: "~60 %", l: { fr: "accuracy (test)", en: "accuracy (test)" } }, { v: "16", l: { fr: "features", en: "features" } } ],
      img: "assets/img/projets/ufc.jpg",
      img2: "assets/img/projets/ufc-dbt.jpg",
      skills: ["Python", "DuckDB", "dbt", "scikit-learn", "Pandas", "Streamlit"],
      details: "projets/ufc.html",
      demo: "ufc/",
      github: "https://github.com/KrisLKN/ufc-fight-predictor"
    },
    {
      id: "opendatadesk",
      perso: true,
      vig: "assets/img/projets/opendatadesk/vignette.jpg",
      line: { fr: "Dix outils pour des fichiers de données", en: "Ten tools for data files" },
      cat: ["web"],
      kicker: { fr: "Projet personnel · Outils de données", en: "Personal project · Data tools" },
      title: "OpenDataDesk",
      text: { fr: "Dix outils gratuits pour lire, nettoyer, convertir et résumer des fichiers CSV et Excel. Tout se calcule dans le navigateur : aucun fichier n'est envoyé.",
              en: "Ten free tools to read, clean, convert and summarise CSV and Excel files. Everything is computed in the browser: no file is sent." },
      metrics: [ { v: "10", l: { fr: "outils gratuits", en: "free tools" } }, { v: "0", l: { fr: "fichier envoyé", en: "files sent" } }, { v: "MIT", l: { fr: "licence libre", en: "open licence" } } ],
      img: "assets/img/projets/opendatadesk/cover.jpg",
      skills: ["JavaScript", "Node.js", "GitHub Actions", "Git"],
      demo: "https://krislkn.github.io/opendatadesk/",
      github: "https://github.com/KrisLKN/opendatadesk"
    },
    {
      id: "tennis",
      perso: true,
      vig: "assets/img/projets/tennis/vignette.jpg",
      line: { fr: "Le gagnant probable de chaque match", en: "The likely winner of every match" },
      cat: ["py", "ml", "sql"],
      kicker: { fr: "Projet personnel · Data Engineering & ML", en: "Personal project · Data Engineering & ML" },
      title: "Pronostic tennis",
      text: { fr: "Chaîne Python et SQLite qui relit les résultats ATP et WTA, calcule 105 variables à partir du passé seulement, compare cinq modèles et écrit chaque pronostic avant le match. GitHub Actions la relance toutes les 6 heures.",
              en: "Python and SQLite pipeline that reads ATP and WTA results, computes 105 variables from past data only, compares five models and writes each forecast before the match. GitHub Actions runs it every 6 hours." },
      metrics: [ { v: "105", l: { fr: "variables par match", en: "variables per match" } }, { v: "5", l: { fr: "modèles comparés", en: "models compared" } }, { v: "6 h", l: { fr: "entre deux mises à jour", en: "between two updates" } } ],
      img: "assets/img/projets/tennis/cover.jpg",
      skills: ["Python", "SQLite", "scikit-learn", "GitHub Actions", "Git"],
      demo: "tennis-predict/",
      github: "https://github.com/KrisLKN/KrisLKN.github.io/tree/main/tennis-predict"
    }
  ],

  skills: [
    { title: { fr: "Business Intelligence", en: "Business Intelligence" }, icon: "bars",
      items: ["Power BI", "DAX", "Power Apps", "Power Automate", "Qlik Sense", "Excel (VBA)", "QGIS"] },
    { title: { fr: "Bases de données & ETL", en: "Databases & ETL" }, icon: "db",
      items: ["SQL Server", "PostgreSQL", "Oracle", "SSIS", "ETL / ELT", "Modèle en étoile", "SCD2", "DuckDB", "dbt"] },
    { title: { fr: "Programmation & automatisation", en: "Programming & automation" }, icon: "code",
      items: ["Python", "Pandas", "Playwright", "BeautifulSoup", "API REST", "Streamlit", "PBIP / TMDL", "Git"] },
    { title: { fr: "Statistiques & data science", en: "Statistics & data science" }, icon: "spark",
      items: ["R", "SAS", "scikit-learn", "Séries temporelles", "Folium", "Matplotlib"] }
  ],

  reco: {
    quote: { fr: "Kris est un étudiant motivé, déterminé et dynamique, prêt à relever des défis et à explorer de nouveaux outils. En stage au sein de notre direction, il est attentif aux besoins de nos équipes, soucieux de proposer des solutions adaptées et force de proposition.",
             en: "Kris is a motivated, determined and dynamic student, ready to take on challenges and explore new tools. During his internship in our department, he was attentive to our teams' needs, keen to propose suitable solutions and full of initiative." },
    name: "Léa Bourges",
    role: { fr: "Chargée de mission Systèmes d'Information, Ville de Lille · tutrice de stage", en: "Information Systems Project Manager, City of Lille · internship supervisor" }
  }
};
