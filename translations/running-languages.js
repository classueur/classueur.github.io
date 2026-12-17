/*
 * Language switch for the Running page
 *
 * Available languages:
 *
 *   EN  – English
 *   DE  – Deutsch
 *   FR  – Français
 *   IT  – Italiano
 *   PFL – Pfälzisch
 *   LAT – Latein
 *
 * The Pfälzisch and Latin translations are first drafts.
 *
 * The same storage key is used on the homepage:
 *   classueur-language
 */

(() => {

  /* ==================================================
     TRANSLATIONS
     ================================================== */

  const translations = {

    /* ==================================================
       ENGLISH
       ================================================== */

    en: {
      running_nav_label: 'Running navigation',
      mobile_nav_label: 'Mobile running navigation',
      language_label: 'Language selection',

      menu_home: 'HOME',
      menu_running: 'RUNNING',
      menu_results: 'RESULT EXTRACTION',
      menu_courses: 'RUNNING COURSES',

      page_title: 'RUNNING',

      results_title: 'RESULT EXTRACTION',

      results_intro:
        'Tools for finding and extracting race results. Select a results service below to open the corresponding tool.',

      raceresult_description:
        'Extract results from my.raceresult event pages.',

      brtiming_description:
        'Extract results from BR-Timing event pages.',

      parkrun_description:
        'Extract parkrun results for runners and walkers from a club.',

      open_tool: 'Open tool',

      raceresult_link_label:
        'Open my.raceresult extraction tool',

      brtiming_link_label:
        'Open runtix / BR-Timing extraction tool',

      parkrun_link_label:
        'Open parkrun extraction tool',

      courses_title: 'RUNNING COURSES',

      courses_description:
        'Explore a collection of running courses and routes.',

      view_courses: 'View running courses',

      coded_with:
        'Coded with HTML 5, CSS 3, JavaScript,',

      and_fontawesome: 'and Font Awesome',

      imprint: 'Imprint',
      privacy: 'Data protection'
    },


    /* ==================================================
       DEUTSCH
       ================================================== */

    de: {
      running_nav_label: 'Navigation Laufen',
      mobile_nav_label: 'Mobile Navigation Laufen',
      language_label: 'Sprachauswahl',

      menu_home: 'STARTSEITE',
      menu_running: 'LAUFEN',
      menu_results: 'ERGEBNISSE EXTRAHIEREN',
      menu_courses: 'LAUFSTRECKEN',

      page_title: 'LAUFEN',

      results_title: 'WETTKAMPFERGEBNISSE EXTRAHIEREN',

      results_intro:
        'Werkzeuge zum Suchen und Extrahieren von Wettkampfergebnissen. Wählen Sie unten einen Ergebnisdienst aus, um das entsprechende Werkzeug zu öffnen.',

      raceresult_description:
        'Wettkampfergebnisse von my.raceresult-Veranstaltungsseiten extrahieren.',

      brtiming_description:
        'Wettkampfergebnisse von BR-Timing-Veranstaltungsseiten extrahieren.',

      parkrun_description:
        'parkrun-Ergebnisse für Läufer*innen und Walker*innen eines Vereins extrahieren.',

      open_tool: 'Werkzeug öffnen',

      raceresult_link_label:
        'Werkzeug zum Extrahieren von my.raceresult-Ergebnissen öffnen',

      brtiming_link_label:
        'Werkzeug zum Extrahieren von runtix- und BR-Timing-Ergebnissen öffnen',

      parkrun_link_label:
        'Werkzeug zum Extrahieren von parkrun-Ergebnissen öffnen',

      courses_title: 'LAUFSTRECKEN',

      courses_description:
        'Eine Sammlung von Laufstrecken und Routen entdecken.',

      view_courses: 'Laufstrecken ansehen',

      coded_with:
        'Erstellt mit HTML 5, CSS 3, JavaScript,',

      and_fontawesome: 'und Font Awesome',

      imprint: 'Impressum',
      privacy: 'Datenschutz'
    },


    /* ==================================================
       FRANÇAIS
       ================================================== */

    fr: {
      running_nav_label: 'Navigation course à pied',
      mobile_nav_label: 'Navigation mobile course à pied',
      language_label: 'Choix de la langue',

      menu_home: 'ACCUEIL',
      menu_running: 'COURSE À PIED',
      menu_results: 'EXTRACTION DE RÉSULTATS',
      menu_courses: 'PARCOURS',

      page_title: 'COURSE À PIED',

      results_title: 'EXTRACTION DE RÉSULTATS',

      results_intro:
        'Outils pour rechercher et extraire des résultats de courses. Sélectionnez un service ci-dessous pour ouvrir l’outil correspondant.',

      raceresult_description:
        'Extraire les résultats des pages de manifestations my.raceresult.',

      brtiming_description:
        'Extraire les résultats des pages de manifestations BR-Timing.',

      parkrun_description:
        'Extraire les résultats de parkruns des coureurs et marcheurs d’un club.',

      open_tool: 'Ouvrir l’outil',

      raceresult_link_label:
        'Ouvrir l’outil d’extraction my.raceresult',

      brtiming_link_label:
        'Ouvrir l’outil d’extraction runtix / BR-Timing',

      parkrun_link_label:
        'Ouvrir l’outil d’extraction parkrun',

      courses_title: 'PARCOURS DE COURSE',

      courses_description:
        'Découvrez une collection de parcours et d’itinéraires de course à pied.',

      view_courses: 'Voir les parcours',

      coded_with:
        'Créé avec HTML 5, CSS 3, JavaScript,',

      and_fontawesome: 'et Font Awesome',

      imprint: 'Mentions légales',
      privacy: 'Protection des données'
    },


    /* ==================================================
       ITALIANO
       ================================================== */

    it: {
      running_nav_label: 'Navigazione corsa',
      mobile_nav_label: 'Navigazione mobile corsa',
      language_label: 'Selezione della lingua',

      menu_home: 'HOME',
      menu_running: 'CORSA',
      menu_results: 'ESTRAZIONE RISULTATI',
      menu_courses: 'PERCORSI',

      page_title: 'CORSA',

      results_title: 'ESTRAZIONE DEI RISULTATI',

      results_intro:
        'Strumenti per cercare ed estrarre i risultati delle gare. Seleziona un servizio qui sotto per aprire lo strumento corrispondente.',

      raceresult_description:
        'Estrai i risultati dalle pagine degli eventi my.raceresult.',

      brtiming_description:
        'Estrai i risultati dalle pagine degli eventi BR-Timing.',

      parkrun_description:
        'Estrai i risultati dei parkrun dei corridori e camminatori di un club.',

      open_tool: 'Apri lo strumento',

      raceresult_link_label:
        'Apri lo strumento di estrazione my.raceresult',

      brtiming_link_label:
        'Apri lo strumento di estrazione runtix / BR-Timing',

      parkrun_link_label:
        'Apri lo strumento di estrazione parkrun',

      courses_title: 'PERCORSI DI CORSA',

      courses_description:
        'Scopri una raccolta di percorsi e itinerari di corsa.',

      view_courses: 'Vedi i percorsi',

      coded_with:
        'Realizzato con HTML 5, CSS 3, JavaScript,',

      and_fontawesome: 'e Font Awesome',

      imprint: 'Note legali',
      privacy: 'Protezione dei dati'
    },


    /* ==================================================
       PFÄLZISCH — ERSTER ENTWURF
       ================================================== */

    pfl: {
      running_nav_label: 'Navigation Laafe',
      mobile_nav_label: 'Mobile Navigation Laafe',
      language_label: 'Sprooch auswehle',

      menu_home: 'STARTSEIT',
      menu_running: 'LAUFE',
      menu_results: 'ERGEBNISS EXTRAHIERE',
      menu_courses: 'LAUFSTRECKE',

      page_title: 'LAUFE',

      results_title: 'WETTKAMPFERGEBNISS EXTRAHIERE',

      results_intro:
        'Werkzeisch zum Suche un Extrahiere vun Wettkampfergebniss. Such der unne e Ergebnisdienst aus, um des passende Werkzeisch uffzumache.',

      raceresult_description:
        'Wettkampfergebniss vun my.raceresult-Veranstaltungsseite extrahiere.',

      brtiming_description:
        'Wettkampfergebniss vun BR-Timing-Veranstaltungsseite extrahiere.',

      parkrun_description:
        'parkrun-Ergebniss fer Läifer un Walker vun eme Verein extrahiere.',

      open_tool: 'Werkzeisch uffmache',

      raceresult_link_label:
        'my.raceresult-Werkzeisch uffmache',

      brtiming_link_label:
        'runtix- un BR-Timing-Werkzeisch uffmache',

      parkrun_link_label:
        'parkrun-Werkzeisch uffmache',

      courses_title: 'LAUFSTRECKE',

      courses_description:
        'Do kannschde e Sammlung vun Laufstrecke un Route entdecke.',

      view_courses: 'Laufstrecke angucke',

      coded_with:
        'Erstellt mit HTML 5, CSS 3, JavaScript,',

      and_fontawesome: 'un Font Awesome',

      imprint: 'Impressum',
      privacy: 'Datenschutz'
    },


    /* ==================================================
       LATIN — FIRST DRAFT
       ================================================== */

    la: {
      running_nav_label: 'Navigatio cursuum',
      mobile_nav_label: 'Navigatio mobilis cursuum',
      language_label: 'Linguae electio',

      menu_home: 'DOMUS',
      menu_running: 'CURSUS',
      menu_results: 'EXTRACTIO EVENTUUM',
      menu_courses: 'ITINERA',

      page_title: 'CURSUS',

      results_title: 'EXTRACTIO EVENTUUM CERTAMINUM',

      results_intro:
        'Instrumenta ad eventus certaminum quaerendos et extrahendos. Servitium infra elige ut instrumentum aperias.',

      raceresult_description:
        'Eventus ex paginis certaminum my.raceresult extrahe.',

      brtiming_description:
        'Eventus ex paginis certaminum BR-Timing extrahe.',

      parkrun_description:
        'Eventus parkrun cursorum et ambulatorum unius societatis extrahe.',

      open_tool: 'Instrumentum aperi',

      raceresult_link_label:
        'Instrumentum my.raceresult aperi',

      brtiming_link_label:
        'Instrumentum runtix / BR-Timing aperi',

      parkrun_link_label:
        'Instrumentum parkrun aperi',

      courses_title: 'ITINERA CURSUUM',

      courses_description:
        'Collectionem itinerum cursuum explora.',

      view_courses: 'Itinera cursuum vide',

      coded_with:
        'Factum cum HTML 5, CSS 3, JavaScript,',

      and_fontawesome: 'et Font Awesome',

      imprint: 'Notitia legalis',
      privacy: 'Tutela datorum'
    }
  };


  /* ==================================================
     LANGUAGE SELECTION
     ================================================== */

  /*
   * This key is also used on the homepage.
   */

  const storageKey = 'classueur-language';

  /*
   * Check whether translations for a language exist.
   */

  function supported(language) {
    return Object.prototype.hasOwnProperty.call(
      translations,
      language
    );
  }

  /*
   * Read the language previously selected by the visitor.
   */

  function readSaved() {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  }

  /*
   * Save a newly selected language.
   */

  function save(language) {
    try {
      localStorage.setItem(storageKey, language);
    } catch {
      // Browser storage is optional.
    }
  }

  /*
   * Apply the selected language to the page.
   */

  function applyLanguage(language, remember = false) {
    if (!supported(language)) {
      return;
    }

    const words = translations[language];

    /*
     * Set the language of the HTML document.
     */

    document.documentElement.lang = language;

    /*
     * Translate ordinary text elements.
     */

    document
      .querySelectorAll('[data-i18n]')
      .forEach(element => {
        const key = element.dataset.i18n;
        const value = words[key];

        if (value !== undefined) {
          element.textContent = value;
        }
      });

    /*
     * Translate accessibility labels.
     */

    document
      .querySelectorAll('[data-i18n-aria]')
      .forEach(element => {
        const key = element.dataset.i18nAria;
        const value = words[key];

        if (value !== undefined) {
          element.setAttribute('aria-label', value);
        }
      });

    /*
     * Highlight the currently selected language.
     */

    document
      .querySelectorAll('[data-language]')
      .forEach(button => {
        const isSelected =
          button.dataset.language === language;

        button.setAttribute(
          'aria-pressed',
          String(isSelected)
        );
      });

    /*
     * Remember the choice when the visitor clicks a button.
     */

    if (remember) {
      save(language);
    }
  }

  /*
   * Connect the language buttons to the switching function.
   */

  document
    .querySelectorAll('[data-language]')
    .forEach(button => {
      button.addEventListener('click', () => {
        applyLanguage(
          button.dataset.language,
          true
        );
      });
    });

  /*
   * Choose the initial language.
   *
   * Priority:
   *
   * 1. Language specified in the URL, e.g. ?lang=de
   * 2. Language previously saved in this browser
   * 3. English
   */

  const requested =
    new URLSearchParams(location.search).get('lang');

  const saved = readSaved();

  let initialLanguage = 'en';

  if (supported(requested)) {
    initialLanguage = requested;
  } else if (supported(saved)) {
    initialLanguage = saved;
  }

  applyLanguage(initialLanguage);

})();
