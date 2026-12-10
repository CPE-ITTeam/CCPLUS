// resources/js/utils/fiscalMonths.js
export const FISCAL_MONTHS = [
  { num: 1, pad: '01', short: 'Jan', full: 'January' },
  { num: 2, pad: '02', short: 'Feb', full: 'February' },
  { num: 3, pad: '03', short: 'Mar', full: 'March' },
  { num: 4, pad: '04', short: 'Apr', full: 'April' },
  { num: 5, pad: '05', short: 'May', full: 'May' },
  { num: 6, pad: '06', short: 'Jun', full: 'June' },
  { num: 7, pad: '07', short: 'Jul', full: 'July' },
  { num: 8, pad: '08', short: 'Aug', full: 'August' },
  { num: 9, pad: '09', short: 'Sep', full: 'September' },
  { num: 10, pad: '10', short: 'Oct', full: 'October' },
  { num: 11, pad: '11', short: 'Nov', full: 'November' },
  { num: 12, pad: '12', short: 'Dec', full: 'December' },
];

export function formatFiscalMonth(num, locale = 'en', width = 'short') {
  const month = Number(num);
  if (!Number.isInteger(month) || month < 1 || month > 12) return '';
  const formatted = new Intl.DateTimeFormat(locale || 'en', {
    month: width,
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2024, month - 1, 1)));

  return formatted.charAt(0).toUpperCase() + formatted.slice(1).replace(/\.$/, '');
}

export function buildLocalizedFyMonths(locale = 'en', values = null, width = 'short') {
  return FISCAL_MONTHS.map((month, idx) => {
    const raw = values ? values[idx] : month.num;
    const value = typeof raw === 'object' && raw !== null ? raw.value : raw;
    return {
      label: formatFiscalMonth(month.num, locale, width),
      value,
    };
  });
}

export function parseFiscalMonth(rawVal) {
  if (Array.isArray(rawVal)) return parseFiscalMonth(rawVal.at(0));
  if (rawVal === undefined || rawVal === null || rawVal === '') return null;
  const asNum = Number(rawVal);
  if (Number.isInteger(asNum) && asNum >= 1 && asNum <= 12) {
    return asNum;
  }
  const normalized = String(rawVal).trim().toLowerCase();
  const match = FISCAL_MONTHS.find(
    (m) =>
      m.short.toLowerCase() === normalized ||
      m.full.toLowerCase() === normalized ||
      m.pad === normalized,
  );
  return match ? match.num : null;
}
