// resources/js/config/localization.js
import i18n, {
  SUPPORTED_LANGUAGES,
  setAppLocale,
  resetAppLocale,
} from "@/plugins/i18n.js";
import { CONSORTIUM_THEMES } from "@/plugins/vuetify.js";
import { buildFiscalYearOptions } from "@/composables/dataset/useDatasetSchema.js";

export { SUPPORTED_LANGUAGES, CONSORTIUM_THEMES, setAppLocale, resetAppLocale };

const VALID_THEME_IDS = new Set(CONSORTIUM_THEMES.map((t) => t.id));
const VALID_LANG_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

export const SUPPORTED_CURRENCIES = [
  { code: "USD", symbol: "$", label: "US Dollar (USD)" },
  { code: "EUR", symbol: "€", label: "Euro (EUR)" },
  { code: "GBP", symbol: "£", label: "British Pound (GBP)" },
  { code: "CAD", symbol: "CA$", label: "Canadian Dollar (CAD)" },
  { code: "AUD", symbol: "A$", label: "Australian Dollar (AUD)" },
  { code: "CHF", symbol: "CHF", label: "Swiss Franc (CHF)" },
  { code: "SEK", symbol: "kr", label: "Swedish Krona (SEK)" },
  { code: "HUF", symbol: "Ft", label: "Hungarian Forint (HUF)" },
];

export const DATE_FORMATS = [
  { id: "YYYY-MM-DD", label: "YYYY-MM-DD (2026-12-18)" },
  { id: "MM/DD/YYYY", label: "MM/DD/YYYY (12/18/2026)" },
  { id: "DD/MM/YYYY", label: "DD/MM/YYYY (18/12/2026)" },
  { id: "DD.MM.YYYY", label: "DD.MM.YYYY (18.12.2026)" },
];

export const TIME_FORMATS = [
  { id: "24h", label: "24-hour (14:30)" },
  { id: "12h", label: "12-hour (2:30 PM)" },
];

export const WEEK_STARTS = [
  { id: 0, label: "Sunday" },
  { id: 1, label: "Monday" },
];

const VALID_CURRENCY_CODES = new Set(SUPPORTED_CURRENCIES.map((c) => c.code));
const VALID_DATE_FORMATS = new Set(DATE_FORMATS.map((d) => d.id));
const VALID_TIME_FORMATS = new Set(TIME_FORMATS.map((t) => t.id));

export function getBootConfig() {
  if (typeof window === "undefined") return {};
  if (!window.ccplusConfig) {
    try {
      const el = document.getElementById("ccplus-config");
      window.ccplusConfig = el ? JSON.parse(el.textContent || "{}") : {};
    } catch {
      window.ccplusConfig = {};
    }
  }
  return window.ccplusConfig;
}

// ─── 1. UNIFIED DROPDOWN OPTIONS ───

export function getLanguageOptions() {
  return SUPPORTED_LANGUAGES.map((lang) => ({
    id: lang.code,
    value: lang.code,
    name: lang.label,
    title: lang.label,
  }));
}

export function getThemeOptions() {
  const t = i18n.global.t;
  return CONSORTIUM_THEMES.map((item) => {
    const label = t(`account.theme_${item.id}`);
    return {
      id: item.id,
      value: item.id,
      name: label,
      title: label,
      primary: item.primary,
      info: item.info,
    };
  });
}

export function getTimezoneOptions() {
  if (
    typeof Intl !== "undefined" &&
    typeof Intl.supportedValuesOf === "function"
  ) {
    return Intl.supportedValuesOf("timeZone").map((tz) => ({
      id: tz,
      value: tz,
      name: tz,
      title: tz,
    }));
  }
  return [
    "UTC",
    "America/New_York",
    "America/Chicago",
    "America/Denver",
    "America/Los_Angeles",
    "Europe/London",
    "Europe/Helsinki",
  ].map((tz) => ({
    id: tz,
    value: tz,
    name: tz,
    title: tz,
  }));
}

export function getFiscalYearOptions() {
  return buildFiscalYearOptions();
}

export function getCurrencyOptions() {
  return SUPPORTED_CURRENCIES.map((c) => ({
    id: c.code,
    value: c.code,
    name: c.label,
    title: c.label,
    symbol: c.symbol,
  }));
}

export function getDateFormatOptions() {
  return DATE_FORMATS.map((d) => ({
    id: d.id,
    value: d.id,
    name: d.label,
    title: d.label,
  }));
}

export function getTimeFormatOptions() {
  return TIME_FORMATS.map((t) => ({
    id: t.id,
    value: t.id,
    name: t.label,
    title: t.label,
  }));
}

export function getWeekStartOptions() {
  return WEEK_STARTS.map((w) => ({
    id: w.id,
    value: w.id,
    name: w.label,
    title: w.label,
  }));
}

// ─── 2. UNIFIED DISPLAY & VALUE FORMATTERS ───

export function formatLanguageLabel(code) {
  if (!code) return "";
  return (
    SUPPORTED_LANGUAGES.find((l) => l.code === code)?.label ||
    String(code).toUpperCase()
  );
}

export function formatThemeLabel(id) {
  const valid = VALID_THEME_IDS.has(id) ? id : "light";
  return i18n.global.t(`account.theme_${valid}`);
}

export function formatCurrencyLabel(code) {
  if (!code) return "";
  return (
    SUPPORTED_CURRENCIES.find((c) => c.code === code)?.label ||
    String(code).toUpperCase()
  );
}

export function formatNumber(
  value,
  locale = i18n.global.locale.value || "en",
  options = {},
) {
  if (value === null || value === undefined || value === "") return "";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return new Intl.NumberFormat(locale, options).format(num);
}

export function formatCurrency(
  value,
  currency = "USD",
  locale = i18n.global.locale.value || "en",
) {
  if (value === null || value === undefined || value === "") return "";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  const code = VALID_CURRENCY_CODES.has(currency) ? currency : "USD";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: code,
  }).format(num);
}

export function formatPhone(raw, locale = i18n.global.locale.value || 'en') {
  if (!raw) return '';
  const str = String(raw).trim();
  if (str.startsWith('+')) return str;

  const digits = str.replace(/\D/g, '');
  const lang = String(locale || 'en').toLowerCase().split('-')[0];

  // Finnish domestic format (e.g., 040 123 4567 or 09 1234 5678)
  if (lang === 'fi') {
    if (digits.length === 10) {
      return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
    }
    if (digits.length === 9) {
      return `${digits.slice(0, 2)} ${digits.slice(2, 6)} ${digits.slice(6)}`;
    }
    return str;
  }

  // Other European locales (spaced pairs/groups instead of US parentheses)
  if (['de', 'es', 'fr', 'hu'].includes(lang)) {
    if (digits.length >= 8 && digits.length <= 11) {
      return digits.replace(/(\d{2,3})(?=\d)/g, '$1 ').trim();
    }
    return str;
  }

  // Default / English (North American format)
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }

  return str;
}

// ─── 3. UNIFIED CASCADE RESOLVER (User -> Consortium -> Server -> Fallback) ───

export function getServerDefaults() {
  const cfg = getBootConfig();
  return {
    language: VALID_LANG_CODES.has(cfg.default_locale)
      ? cfg.default_locale
      : "en",
    theme: VALID_THEME_IDS.has(cfg.theme) ? cfg.theme : "light",
    timezone:
      cfg.time_zone ||
      (typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : "UTC"),
    fiscalYr: cfg.fiscalYr || "January",
    currency: VALID_CURRENCY_CODES.has(cfg.currency) ? cfg.currency : "USD",
    date_format: VALID_DATE_FORMATS.has(cfg.date_format)
      ? cfg.date_format
      : "YYYY-MM-DD",
    time_format: VALID_TIME_FORMATS.has(cfg.time_format)
      ? cfg.time_format
      : "24h",
    week_start:
      cfg.week_start === 0 || cfg.week_start === 1 ? Number(cfg.week_start) : 0,
  };
}

export function resolveLocalization({
  user = {},
  consortium = {},
  server = getServerDefaults(),
} = {}) {
  const rawLang = user?.language || consortium?.language || server.language;
  const rawTheme = user?.theme || consortium?.theme || server.theme;
  const rawTz =
    user?.timezone ||
    user?.time_zone ||
    consortium?.timezone ||
    consortium?.time_zone ||
    server.timezone;
  const rawFy = user?.fiscalYr || consortium?.fiscalYr || server.fiscalYr;
  const rawCurrency = user?.currency || consortium?.currency || server.currency;
  const rawDateFmt =
    user?.date_format || consortium?.date_format || server.date_format;
  const rawTimeFmt =
    user?.time_format || consortium?.time_format || server.time_format;
  const rawWeekStart =
    user?.week_start ?? consortium?.week_start ?? server.week_start;

  return {
    language: VALID_LANG_CODES.has(rawLang) ? rawLang : server.language,
    theme: VALID_THEME_IDS.has(rawTheme) ? rawTheme : server.theme,
    timezone: rawTz || server.timezone,
    fiscalYr: rawFy || server.fiscalYr,
    currency: VALID_CURRENCY_CODES.has(rawCurrency)
      ? rawCurrency
      : server.currency,
    date_format: VALID_DATE_FORMATS.has(rawDateFmt)
      ? rawDateFmt
      : server.date_format,
    time_format: VALID_TIME_FORMATS.has(rawTimeFmt)
      ? rawTimeFmt
      : server.time_format,
    week_start:
      rawWeekStart === 0 || rawWeekStart === 1
        ? Number(rawWeekStart)
        : server.week_start,
  };
}
