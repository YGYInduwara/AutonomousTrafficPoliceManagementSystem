import createMiddleware from 'next-intl/middleware';
import { locales, defaultLocale } from './i18n';
import { NextRequest, NextResponse } from 'next/server';

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'always',
  localeDetection: true,
});

export default function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip next-intl middleware for app-specific routes that don't use localization
  // These routes exist at the root level without locale prefix
  const appRoutes = [
    '/login',
    '/signin',
    '/signup',
    '/register',
    '/police',
    '/police-entry',
    '/admin',
    '/court',
    '/citizen',
    '/lawyer',
    '/user',
  ];

  const isAppRoute = appRoutes.some((route) => pathname.startsWith(route));

  if (isAppRoute) {
    return NextResponse.next();
  }

  // Apply next-intl middleware only for locale-aware routes (home page, etc.)
  return intlMiddleware(request);
}

export const config = {
  // Match all pathnames except for:
  // - api (API routes)
  // - _next/static (static files)
  // - _next/image (image optimization files)
  // - favicon.ico (favicon file)
  // - public static files (images, icons, etc.)
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.png|.*\\.jpg|.*\\.jpeg|.*\\.gif|.*\\.svg|.*\\.ico|.*\\.webp).*)'],
};
