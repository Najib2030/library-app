// ==========================================================
// i18n — single setup file
// Locales live in src/locales/{ar,fr}.json
// ==========================================================

import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./locales/ar.json";
import fr from "./locales/fr.json";

const STORAGE_KEY = "library-app-lang";
const SUPPORTED = ["ar", "fr"];

function getSavedLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return SUPPORTED.includes(saved) ? saved : "ar";
  } catch {
    return "ar";
  }
}

const initialLang = getSavedLang();

i18n.use(initReactI18next).init({
  resources: {
    ar: { translation: ar },
    fr: { translation: fr },
  },
  lng: initialLang,
  fallbackLng: "ar",
  supportedLngs: SUPPORTED,
  interpolation: { escapeValue: false },
  returnNull: false,
});

function applyDocumentLang(lng) {
  const dir = lng === "ar" ? "rtl" : "ltr";
  document.documentElement.lang = lng;
  document.documentElement.dir = dir;
}

// Apply on boot
applyDocumentLang(initialLang);

// React to changes (from LangContext or i18n.changeLanguage)
i18n.on("languageChanged", (lng) => {
  applyDocumentLang(lng);
  try {
    localStorage.setItem(STORAGE_KEY, lng);
  } catch {
    /* ignore private-mode errors */
  }
});

export default i18n;