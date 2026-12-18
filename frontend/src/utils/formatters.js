import i18n from '../i18n';

const LOCALE_MAP = {
  en: 'en-IN',
  kn: 'kn-IN',
  hi: 'hi-IN',
  te: 'te-IN',
};

function getIntlLocale() {
  const lang = i18n.language?.split('-')[0] || 'en';
  return LOCALE_MAP[lang] || 'en-IN';
}

export function formatNumber(val, decimals = 0) {
  const num = Number(val || 0);
  return num.toLocaleString(getIntlLocale(), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatWeight(kg) {
  return `${formatNumber(kg, 2)} ${i18n.t('common.kg')}`;
}

export function formatCo2(kg) {
  return `${formatNumber(kg, 2)} ${i18n.t('common.co2Unit')}`;
}

export function formatDate(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(getIntlLocale(), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(getIntlLocale(), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function extractErrorMessage(err, fallback) {
  const resolvedFallback = fallback || i18n.t('common.errorFallback');
  return (
    err?.response?.data?.message ||
    err?.response?.data?.errors?.[0]?.message ||
    err?.message ||
    resolvedFallback
  );
}
