/*
 * Homepage language switch
 *
 * Available languages:
 *   EN  – English
 *   DE  – Deutsch
 *   FR  – Français
 *   IT  – Italiano
 *   PFL – Pfälzisch
 *   LAT – Latein
 *
 * The Pfälzisch and Latin translations are first drafts.
 */
 
(() => {
  const translations = {

    /* ==================================================
       ENGLISH
       ================================================== */

    en: {
      nav_label: 'Main navigation',
      language_label: 'Language selection',

      menu_maths: 'MATHS',
      menu_photos: 'PHOTOS',
      menu_running: 'RUNNING',
      menu_contact: 'CONTACT',

      what_to_see: 'What do you want to see?',

      maths_title: 'MATHEMATICS',
      maths_description: 'Research and Teaching Activities',

      photos_title: 'PHOTOS',
      photos_description: 'random photos',

      running_title: 'RUNNING',
      running_description:
        'Race result extraction and competition courses',

      go: 'Go',

      contact_title: 'Contact Me',
      contact_description:
        'Want to get in touch with me? Then, send me a message using the following form!',

      name: 'Name',
      email: 'Email',
      subject: 'Subject',
      message: 'Message',

      send: 'SEND MESSAGE',

      coded_with: 'Coded with HTML 5, CSS 3, JavaScript,',
      and_fontawesome: 'and Font Awesome',

      imprint: 'Imprint',
      privacy: 'Data protection',

      sent: 'Message sent successfully!',
      failed: 'Failed to send message:'
    },


    /* ==================================================
       DEUTSCH
       ================================================== */

    de: {
      nav_label: 'Hauptnavigation',
      language_label: 'Sprachauswahl',

      menu_maths: 'MATHEMATIK',
      menu_photos: 'FOTOS',
      menu_running: 'LAUFEN',
      menu_contact: 'KONTAKT',

      what_to_see: 'Was möchten Sie sehen?',

      maths_title: 'MATHEMATIK',
      maths_description: 'Forschung und Lehre',

      photos_title: 'FOTOS',
      photos_description: 'Zufällige Fotos',

      running_title: 'LAUFEN',
      running_description:
        'Wettkampfergebnisse extrahieren und Wettkampfstrecken',

      go: 'Ansehen',

      contact_title: 'Kontakt',
      contact_description:
        'Sie möchten Kontakt mit mir aufnehmen? Dann schreiben Sie mir über das folgende Formular!',

      name: 'Name',
      email: 'E-Mail',
      subject: 'Betreff',
      message: 'Nachricht',

      send: 'NACHRICHT SENDEN',

      coded_with: 'Erstellt mit HTML 5, CSS 3, JavaScript,',
      and_fontawesome: 'und Font Awesome',

      imprint: 'Impressum',
      privacy: 'Datenschutz',

      sent: 'Nachricht erfolgreich gesendet!',
      failed: 'Die Nachricht konnte nicht gesendet werden:'
    },


    /* ==================================================
       FRANÇAIS
       ================================================== */

    fr: {
      nav_label: 'Navigation principale',
      language_label: 'Choix de la langue',

      menu_maths: 'MATHS',
      menu_photos: 'PHOTOS',
      menu_running: 'COURSE À PIED',
      menu_contact: 'CONTACT',

      what_to_see: 'Que souhaitez-vous voir ?',

      maths_title: 'MATHÉMATIQUES',
      maths_description: 'Recherche et enseignement',

      photos_title: 'PHOTOS',
      photos_description: 'Photos diverses',

      running_title: 'COURSE À PIED',
      running_description:
        'Extraction de résultats et parcours de compétition',

      go: 'Voir',

      contact_title: 'Me contacter',
      contact_description:
        'Vous souhaitez me contacter ? Envoyez-moi un message à l’aide du formulaire ci-dessous !',

      name: 'Nom',
      email: 'E-mail',
      subject: 'Objet',
      message: 'Message',

      send: 'ENVOYER LE MESSAGE',

      coded_with: 'Créé avec HTML 5, CSS 3, JavaScript,',
      and_fontawesome: 'et Font Awesome',

      imprint: 'Mentions légales',
      privacy: 'Protection des données',

      sent: 'Message envoyé avec succès !',
      failed: 'Le message n’a pas pu être envoyé :'
    },


    /* ==================================================
       ITALIANO
       ================================================== */

    it: {
      nav_label: 'Navigazione principale',
      language_label: 'Selezione della lingua',

      menu_maths: 'MATEMATICA',
      menu_photos: 'FOTO',
      menu_running: 'CORSA',
      menu_contact: 'CONTATTI',

      what_to_see: 'Che cosa desideri vedere?',

      maths_title: 'MATEMATICA',
      maths_description: 'Ricerca e insegnamento',

      photos_title: 'FOTO',
      photos_description: 'Foto varie',

      running_title: 'CORSA',
      running_description:
        'Estrazione di risultati e percorsi di gara',

      go: 'Vai',

      contact_title: 'Contattami',
      contact_description:
        'Vuoi contattarmi? Inviami un messaggio tramite il modulo seguente!',

      name: 'Nome',
      email: 'E-mail',
      subject: 'Oggetto',
      message: 'Messaggio',

      send: 'INVIA MESSAGGIO',

      coded_with: 'Realizzato con HTML 5, CSS 3, JavaScript,',
      and_fontawesome: 'e Font Awesome',

      imprint: 'Note legali',
      privacy: 'Protezione dei dati',

      sent: 'Messaggio inviato con successo!',
      failed: 'Impossibile inviare il messaggio:'
    },


    /* ==================================================
       PFÄLZISCH — ERSTER ENTWURF
       ================================================== */

    pfl: {
      nav_label: 'Hauptmenü',
      language_label: 'Sprooch auswehle',

      menu_maths: 'MATHEMATIK',
      menu_photos: 'BILDER',
      menu_running: 'LAUFE',
      menu_contact: 'KONTAKT',

      what_to_see: 'Was willschde sehn?',

      maths_title: 'MATHEMATIK',
      maths_description: 'Forschung un Lehre',

      photos_title: 'BILDER',
      photos_description: 'Bilder kreiz un quer',

      running_title: 'LAUFE',
      running_description:
        'Wettkampfergebniss extrahiere un Wettkampfstrecke',

      go: 'Angucke',

      contact_title: 'Kontakt',
      contact_description:
        'Willschde mir schreibe? Dann schick mir e Nachricht mit dem Formular!',

      name: 'Name',
      email: 'E-Mail',
      subject: 'Betreff',
      message: 'Nachricht',

      send: 'NACHRICHT SCHICKE',

      coded_with: 'Erstellt mit HTML 5, CSS 3, JavaScript,',
      and_fontawesome: 'un Font Awesome',

      imprint: 'Impressum',
      privacy: 'Datenschutz',

      sent: 'Die Nachricht is verschickt!',
      failed: 'Die Nachricht konnt net verschickt werre:'
    },


    /* ==================================================
       LATIN — FIRST DRAFT
       ================================================== */

    la: {
      nav_label: 'Navigatio principalis',
      language_label: 'Linguae electio',

      menu_maths: 'MATH.',
      menu_photos: 'PHOT.',
      menu_running: 'CURSUS',
      menu_contact: 'CONTACTUS',

      what_to_see: 'Quid videre vis?',

      maths_title: 'MATHEMATICA',
      maths_description: 'Investigatio et doctrina',

      photos_title: 'PHOTOGRAPHIAE',
      photos_description: 'Photographiae variae',

      running_title: 'CURSUS',
      running_description:
        'Extractio eventuum certaminum et itinera cursuum',

      go: 'Vide',

      contact_title: 'Mihi scribe',
      contact_description:
        'Visne mihi scribere? Nuntium per formulam infra mitte!',

      name: 'Nomen',
      email: 'Inscriptio electronica',
      subject: 'Argumentum',
      message: 'Nuntius',

      send: 'NUNTIUM MITTE',

      coded_with: 'Factum cum HTML 5, CSS 3, JavaScript,',
      and_fontawesome: 'et Font Awesome',

      imprint: 'Notitia legalis',
      privacy: 'Tutela datorum',

      sent: 'Nuntius missus est!',
      failed: 'Nuntius mitti non potuit:'
    }
  };


  /* ==================================================
     LANGUAGE SELECTION
     ================================================== */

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
   * English is the default language for the homepage.
   */

  let selected = 'en';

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

    selected = language;

    const words = translations[language];

    /*
     * Set the language of the HTML document.
     */

    document.documentElement.lang = language;

    /*
     * Translate ordinary text elements.
     */

    document.querySelectorAll('[data-i18n]').forEach(element => {
      const key = element.dataset.i18n;
      const value = words[key];

      if (value !== undefined) {
        element.textContent = value;
      }
    });

    /*
     * Translate placeholders in the contact form.
     */

    document
      .querySelectorAll('[data-i18n-placeholder]')
      .forEach(element => {
        const key = element.dataset.i18nPlaceholder;
        const value = words[key];

        if (value !== undefined) {
          element.placeholder = value;
        }
      });

    /*
     * Translate accessibility labels.
     */

    document.querySelectorAll('[data-i18n-aria]').forEach(element => {
      const key = element.dataset.i18nAria;
      const value = words[key];

      if (value !== undefined) {
        element.setAttribute('aria-label', value);
      }
    });

    /*
     * Highlight the currently selected language.
     */

    document.querySelectorAll('[data-language]').forEach(button => {
      const isSelected = button.dataset.language === language;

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

  document.querySelectorAll('[data-language]').forEach(button => {
    button.addEventListener('click', () => {
      applyLanguage(button.dataset.language, true);
    });
  });

  /*
   * Choose the initial language.
   *
   * Priority:
   * 1. Language specified in the URL, e.g. ?lang=de
   * 2. Language previously saved in this browser
   * 3. English
   */

  const requested = new URLSearchParams(location.search).get('lang');
  const saved = readSaved();

  let initialLanguage = 'en';

  if (supported(requested)) {
    initialLanguage = requested;
  } else if (supported(saved)) {
    initialLanguage = saved;
  }

  applyLanguage(initialLanguage);

  /*
   * Allow the contact-form script to obtain the appropriate
   * confirmation and error messages.
   */

  window.homeLanguageMessage = function (key) {
    return translations[selected][key] || key;
  };
})();
