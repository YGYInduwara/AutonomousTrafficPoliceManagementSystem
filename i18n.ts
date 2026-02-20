import { notFound } from 'next/navigation';
import { getRequestConfig } from 'next-intl/server';

// Supported locales
export const locales = ['en', 'si', 'ta'] as const;
export const defaultLocale = 'en' as const;

export type Locale = (typeof locales)[number];

// Get messages for a locale
export const getMessages = async (locale: string) => {
  try {
    return (await import(`./messages/${locale}.json`)).default;
  } catch (error) {
    notFound();
  }
};

// next-intl server configuration (v4 API uses requestLocale)
export default getRequestConfig(async ({ requestLocale }) => {
  const locale = (await requestLocale) || defaultLocale;

  // Validate locale
  if (!locales.includes(locale as Locale)) {
    notFound();
  }

  return {
    locale,
    messages: await getMessages(locale),
    timeZone: 'Asia/Colombo',
  };
});
