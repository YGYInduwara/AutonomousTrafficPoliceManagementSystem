import { format, formatDistance, formatRelative } from 'date-fns'
import { enGB } from 'date-fns/locale'

type Locale = 'en' | 'si' | 'ta'

// Map next-intl locales to date-fns locales
const dateLocales = {
  en: enGB,
  si: enGB, // fallback to English for Sinhala
  ta: enGB, // fallback to English for Tamil
}

/**
 * Format date according to locale
 * @param date Date to format
 * @param locale Language locale
 * @param formatStr Format string (default: 'PPP' for pretty date)
 * @returns Formatted date string
 */
export function formatDateLocale(
  date: Date | string,
  locale: Locale = 'en',
  formatStr: string = 'PPP'
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return format(dateObj, formatStr, { locale: dateLocales[locale] })
}

/**
 * Format date in short format (e.g., "Jan 1, 2026")
 */
export function formatDateShort(
  date: Date | string,
  locale: Locale = 'en'
): string {
  return formatDateLocale(date, locale, 'PPP')
}

/**
 * Format date with time (e.g., "Jan 1, 2026 10:30 AM")
 */
export function formatDateTime(
  date: Date | string,
  locale: Locale = 'en'
): string {
  return formatDateLocale(date, locale, 'PPP p')
}

/**
 * Format date as relative time (e.g., "2 days ago")
 */
export function formatRelativeDate(
  date: Date | string,
  locale: Locale = 'en'
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return formatDistance(dateObj, new Date(), {
    addSuffix: true,
    locale: dateLocales[locale],
  })
}

/**
 * Format currency with locale
 */
export function formatCurrency(
  amount: number,
  locale: Locale = 'en',
  currency: string = 'LKR'
): string {
  const formatter = new Intl.NumberFormat(
    {
      en: 'en-LK',
      si: 'si-LK',
      ta: 'ta-IN',
    }[locale],
    {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  )
  return formatter.format(amount)
}

/**
 * Format number with locale
 */
export function formatNumber(
  num: number,
  locale: Locale = 'en',
  decimals: number = 0
): string {
  const formatter = new Intl.NumberFormat(
    {
      en: 'en-LK',
      si: 'si-LK',
      ta: 'ta-IN',
    }[locale],
    {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }
  )
  return formatter.format(num)
}

/**
 * Format percentage with locale
 */
export function formatPercentage(
  num: number,
  locale: Locale = 'en',
  decimals: number = 1
): string {
  return formatNumber(num, locale, decimals) + '%'
}

/**
 * Get formatted current date in locale
 */
export function getCurrentDateFormatted(locale: Locale = 'en'): string {
  return formatDateLocale(new Date(), locale, 'PPP')
}

/**
 * Get formatted current date and time in locale
 */
export function getCurrentDateTimeFormatted(locale: Locale = 'en'): string {
  return formatDateTime(new Date(), locale)
}

/**
 * Format time only (e.g., "10:30 AM")
 */
export function formatTimeOnly(
  date: Date | string,
  locale: Locale = 'en'
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return format(dateObj, 'p', { locale: dateLocales[locale] })
}
