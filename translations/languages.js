/*
 * Language switch for the homepage
 *
 * Available in this first test:
 *   EN – English
 *   DE – German
 *
 * The translations are kept in this file for now.
 */

(() => {
  const translations = {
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
      running_description: 'Competition courses',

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
      failed: 'Failed to send message:',
    },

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
      photos_description: 'Verschiedene Fotos',

      running_title: 'LAUFEN',
      running_description: 'Wettkampfstrecken',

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
      failed: 'Die Nachricht konnte nicht gesendet werden:',
    },
  };

  /*
   * The selected language is stored in the visitor's browser.
   * The same key can later be used by the other pages.
   */

  const storageKey = 'classueur-language';

  /*
   * Check whether translations for a language exist.
   */

  function supported(language) {
    return Object.prototype.hasOwnProperty.call(translations, language);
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
   *
   * The page still works if browser storage is unavailable;
   * the choice simply will not be remembered.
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
     *
     * Example:
     * <h1 data-i18n="maths_title">MATHEMATICS</h1>
     */

    document.querySelectorAll('[data-i18n]').forEach((element) => {
      const key = element.dataset.i18n;
      const value = words[key];

      if (value !== undefined) {
        element.textContent = value;
      }
    });

    /*
     * Translate placeholders in the contact form.
     *
     * Example:
     * <input data-i18n-placeholder="subject">
     */

    document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
      const key = element.dataset.i18nPlaceholder;
      const value = words[key];

      if (value !== undefined) {
        element.placeholder = value;
      }
    });

    /*
     * Translate accessibility labels.
     */

    document.querySelectorAll('[data-i18n-aria]').forEach((element) => {
      const key = element.dataset.i18nAria;
      const value = words[key];

      if (value !== undefined) {
        element.setAttribute('aria-label', value);
      }
    });

    /*
     * Highlight the currently selected language.
     */

    document.querySelectorAll('[data-language]').forEach((button) => {
      const isSelected = button.dataset.language === language;

      button.setAttribute('aria-pressed', String(isSelected));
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

  document.querySelectorAll('[data-language]').forEach((button) => {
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
