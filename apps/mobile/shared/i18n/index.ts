import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import { SUPPORTED_LANGUAGES, type Language } from '../config/constants';
import en from './locales/en.json';
import si from './locales/si.json';
import ta from './locales/ta.json';

// Every user-facing string lives in locales/, in all three languages.
function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(code) ? (code as Language) : 'en';
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, si: { translation: si }, ta: { translation: ta } },
    lng: deviceLanguage(),
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });
}

export { i18n, useTranslation };
