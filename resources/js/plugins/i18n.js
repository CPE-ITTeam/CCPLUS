// resources/js/plugins/i18n.js
import { createI18n } from 'vue-i18n';
import en from '@/locales/en.js';
import fi from '@/locales/fi.js';
import es from '@/locales/es.js';
import fr from '@/locales/fr.js';
import de from '@/locales/de.js';
import hu from '@/locales/hu.js';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'fi', label: 'Suomi' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'hu', label: 'Magyar' },
];

const supportedLocales = SUPPORTED_LANGUAGES.map((l) => l.code);

function getServerDefaultLocale() {
  if (typeof window === 'undefined') return 'en';
  if (!window.ccplusConfig) {
    try {
      const el = document.getElementById('ccplus-config');
      window.ccplusConfig = el ? JSON.parse(el.textContent || '{}') : {};
    } catch {
      window.ccplusConfig = {};
    }
  }
  const serverDefault = window.ccplusConfig?.default_locale;
  return serverDefault && supportedLocales.includes(serverDefault)
    ? serverDefault
    : 'en';
}

function detectLocale() {
  const saved = localStorage.getItem('ccplus_locale');
  if (saved && supportedLocales.includes(saved)) {
    return saved;
  }
  return getServerDefaultLocale();
}

const initialLocale = detectLocale();
document.documentElement.setAttribute('lang', initialLocale);

const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: 'en',
  messages: {
    en,
    fi,
    es,
    fr,
    de,
    hu,
  },
});

export function setAppLocale(locale, persist = true) {
  if (!supportedLocales.includes(locale)) return;
  i18n.global.locale.value = locale;
  if (persist) {
    localStorage.setItem('ccplus_locale', locale);
  }
  document.documentElement.setAttribute('lang', locale);
}

export function resetAppLocale() {
  localStorage.removeItem('ccplus_locale');
  const target = getServerDefaultLocale();
  i18n.global.locale.value = target;
  document.documentElement.setAttribute('lang', target);
}

export default i18n;
