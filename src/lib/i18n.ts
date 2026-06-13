import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import en from "../locales/en.json";
import ar from "../locales/ar.json";

export const SUPPORTED_LANGS = ["en", "ar"] as const;
export type AppLang = (typeof SUPPORTED_LANGS)[number];

if (!i18n.isInitialized) {
  void i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
      resources: {
        en: { translation: en },
        ar: { translation: ar },
      },
      fallbackLng: "en",
      supportedLngs: SUPPORTED_LANGS as unknown as string[],
      interpolation: { escapeValue: false },
      detection: {
        order: ["localStorage", "navigator", "htmlTag"],
        lookupLocalStorage: "almungaf.lang",
        caches: ["localStorage"],
      },
      react: { useSuspense: false },
    });
}

export function syncDocumentDir(lang?: string) {
  if (typeof document === "undefined") return;
  const current = (lang ?? i18n.language ?? "en") as AppLang;
  const dir = current === "ar" ? "rtl" : "ltr";
  document.documentElement.lang = current;
  document.documentElement.dir = dir;
}

export function toggleLanguage() {
  const next: AppLang = (i18n.language ?? "en").startsWith("ar") ? "en" : "ar";
  void i18n.changeLanguage(next);
  syncDocumentDir(next);
}

export default i18n;
