
/* German and English for the runtix / BR-timing extractor. */ 
(() => {
  const de = {
    nav_home: "STARTSEITE",
    nav_running: "LAUFEN",
    nav_results: "ERGEBNISSE EXTRAHIEREN",
    nav_courses: "LAUFSTRECKEN",
    heading: "WETTKAMPFERGEBNISSE EXTRAHIEREN",
    import_title: "ERGEBNISSE IMPORTIEREN",
    runners_title: "VEREINE UND LÄUFER*INNEN",
    event_title: "VERANSTALTUNGSDATEN",
    edit_title: "ERGEBNISSE BEARBEITEN",
    preview_title: "VORSCHAU",
    html_title: "HTML-CODE",
    pdf_label: "HTML- oder PDF-Ergebnislisten",
    import_button: "Dateien importieren",
    reset_button: "Zurücksetzen",
    save_button: "Listen speichern",
    supplement_button: "Fehlende Angaben ergänzen",
    add_button: "Zeile hinzufügen",
    copy_button: "HTML kopieren",
    import_info:
      "Bitte geben Sie vor dem Import im nebenstehenden bzw. nachfolgenden Abschnitt mindestens einen Vereinsnamen oder einen Namen ein. Wählen Sie auf runtix.com den gewünschten Wettbewerb und möglichst den Listentyp „Gesamt“ aus. Speichern Sie anschließend die vollständige Ergebnisliste als HTML- oder PDF-Datei. Die Verarbeitung erfolgt lokal im Browser.",
    clubs_label: "Vereinsnamen (eine Variante pro Zeile)",
    names_label: "Läufer*innen (optional, ein Name pro Zeile)",
    clubs_placeholder: "Vereinsnamen eingeben",
    names_placeholder: "Vorname Nachname",
    storage_info:
      "Die Listen werden lokal in Ihrem Browser gespeichert und stehen beim nächsten Besuch dieser Webseite wieder zur Verfügung.",
    title_label: "Datum – Laufveranstaltung, Ort",
    title_placeholder: "z. B. Datum – Kalmit-Berglauf",
    distance_label: "Wettkampf / Distanz (Standardwert)",
    distance_placeholder: "z. B. 8,3 km",
    elevation_label: "Höhenmeter (optional)",
    elevation_placeholder: "z. B. 505",
    tags_label: "Tags (durch Komma getrennt)",
    tags_placeholder: "z. B. Volkslauf, Berglauf, Trail",
    links_label: "Ergebnislink",
    links_placeholder: "z. B. https://runtix.com/…",
    podium_label: "AK-Podium fett markieren",
    supplement_info:
      "Fehlende Distanzen und Höhenmeter werden ergänzt. Höhenmeter werden nur bei passender Standarddistanz übernommen. Vorhandene Angaben bleiben erhalten.",
    edit_info:
      "Namensübereinstimmungen ohne Vereinsnachweis bitte prüfen. Fehlende Platzierungen werden mit einem Gedankenstrich angezeigt. Distanz und Höhenmeter können je Zeile bearbeitet werden. Insbesondere aus PDF-Dateien importierte Ergebnisse bitte sorgfältig überprüfen.",
    coded_with: "Erstellt mit HTML 5, CSS 3, JavaScript,",
    and_fa: " und Font Awesome",
    imprint: "Impressum",
    privacy: "Datenschutz",
    ready: "Bereit.",
    who: "Wer",
    what: "Was",
    time: "Zeit",
    age: "AK",
    age_place: "Pl. AK",
    mf: "M-F",
    overall: "GES",
    match: "Treffer",
    club: "Verein",
    name_check: "Name – prüfen",
    manual: "Manuell",
    remove: "Zeile entfernen",
    distance_hint: "Distanz, HM",
    results: "Ergebnisse",
    place_heading: "Platz: AK/M-F/GES",
    copied: "HTML kopiert",
  };
  const en = {
    nav_home: "HOME",
    nav_running: "RUNNING",
    nav_results: "RESULT EXTRACTION",
    nav_courses: "RUNNING COURSES",
    heading: "RESULT EXTRACTION",
    import_title: "IMPORT RESULTS",
    runners_title: "CLUBS AND RUNNERS",
    event_title: "EVENT DETAILS",
    edit_title: "EDIT RESULTS",
    preview_title: "PREVIEW",
    html_title: "HTML CODE",
    pdf_label: "HTML or PDF result lists",
    import_button: "Import files",
    reset_button: "Reset",
    save_button: "Save lists",
    supplement_button: "Fill in missing details",
    add_button: "Add row",
    copy_button: "Copy HTML",
    import_info:
      "Before importing, enter at least one club name or one person’s name in the adjacent or following section. On runtix.com, select the desired race and, if possible, the “Gesamt” (overall) list. Then save the complete result list as an HTML or PDF file. Processing takes place locally in your browser.",
    clubs_label: "Club names (one variation per line)",
    names_label: "Runners (optional, one name per line)",
    clubs_placeholder: "Enter club names",
    names_placeholder: "First name Last name",
    storage_info:
      "The lists are saved locally in your browser and will be available the next time you visit this website.",
    title_label: "Date – event, location",
    title_placeholder: "e.g. Date – Kalmit-Berglauf",
    distance_label: "Race / distance (default)",
    distance_placeholder: "e.g. 8.3 km",
    elevation_label: "Elevation gain (optional)",
    elevation_placeholder: "e.g. 505",
    tags_label: "Tags (separated by commas)",
    tags_placeholder: "e.g. road race, hill race, trail",
    links_label: "Results link",
    links_placeholder: "e.g. https://runtix.com/…",
    podium_label: "Show age-category podium places in bold",
    supplement_info:
      "Missing distances and elevation gains are added. Elevation gain is added only when the distance matches the default distance. Existing details are retained.",
    edit_info:
      "Please check name matches without a confirmed club. Missing placings are shown as a dash. Distance and elevation gain can be edited in each row. Please check results imported from PDF files particularly carefully.",
    coded_with: "Coded with HTML 5, CSS 3, JavaScript,",
    and_fa: " and Font Awesome",
    imprint: "Imprint",
    privacy: "Data protection",
    ready: "Ready.",
    who: "Who",
    what: "What",
    time: "Time",
    age: "Age group",
    age_place: "Age rank",
    mf: "M-F",
    overall: "Overall",
    match: "Match",
    club: "Club",
    name_check: "Name – check",
    manual: "Manual",
    remove: "Remove row",
    distance_hint: "Distance, elevation gain",
    results: "Results",
    place_heading: "Place: age group/M-F/overall",
    copied: "HTML copied",
  };
  const translations = { de, en };
  const storageKey = "classueur-language";
  const requested = new URLSearchParams(location.search).get("lang");
  let saved = null;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {}
  let current = ["en", "de"].includes(requested)
    ? requested
    : ["en", "de"].includes(saved)
      ? saved
      : "en";
  function t(key) {
    return translations[current][key] ?? de[key] ?? key;
  }
  function apply(language, remember = false) {
    if (!translations[language]) return;
    current = language;
    document.documentElement.lang = current;
    document.title =
      current === "de"
        ? "runtix / BR-timing – Wettkampfergebnisse extrahieren"
        : "runtix / BR-timing – Result extraction";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.placeholder = t(el.dataset.i18nPlaceholder);
    });
    document.querySelectorAll("[data-language]").forEach((el) => {
      el.setAttribute("aria-pressed", String(el.dataset.language === current));
    });
    document
      .querySelector(".extractor-navigation")
      ?.setAttribute(
        "aria-label",
        current === "de" ? "Navigation Laufen" : "Running navigation",
      );
    document
      .querySelector(".extractor-languages")
      ?.setAttribute(
        "aria-label",
        current === "de" ? "Sprachauswahl" : "Language selection",
      );
    if (remember) {
      try {
        localStorage.setItem(storageKey, current);
      } catch {}
    }
    window.dispatchEvent(new CustomEvent("race-language-change"));
  }
  window.RaceLang = {
    t,
    get language() {
      return current;
    },
  };
  document.querySelectorAll("[data-language]").forEach((button) => {
    button.addEventListener("click", () =>
      apply(button.dataset.language, true),
    );
  });
  apply(current);
})();
