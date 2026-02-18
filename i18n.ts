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

// next-intl server configuration
export default getRequestConfig(async ({ locale }) => {
  // Validate locale
  if (!locale || !locales.includes(locale as Locale)) {
    notFound();
  }

  const validLocale = locale as string;

  return {
    locale: validLocale,
    messages: await getMessages(validLocale),
    timeZone: 'Asia/Colombo',
  };
});
