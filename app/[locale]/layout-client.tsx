'use client'

import { ReactNode } from 'react'
import { NextIntlClientProvider } from 'next-intl'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { usePathname } from 'next/navigation'

type LocaleLayoutClientProps = {
  children: ReactNode
  locale: string
  messages: Record<string, any>
}

export default function LocaleLayoutClient({
  children,
  locale,
  messages,
}: LocaleLayoutClientProps) {
  const pathname = usePathname()

  // Hide header and footer on auth/dashboard pages
  const isAuthPage =
    pathname?.includes('/signin') ||
    pathname?.includes('/signup') ||
    pathname?.includes('/login') ||
    pathname?.includes('/register') ||
    pathname?.includes('/dashboard') ||
    pathname?.includes('/add-fine') ||
    pathname?.includes('/calculator') ||
    pathname?.includes('/verify') ||
    pathname?.includes('/profile') ||
    pathname?.includes('/records') ||
    pathname?.includes('/marketplace') ||
    pathname?.includes('/vault') ||
    pathname?.includes('/payments') ||
    pathname?.includes('/fines') ||
    pathname?.includes('/locations') ||
    pathname?.includes('/policemans') ||
    pathname?.includes('/analytics')

  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Colombo">
      <div className="min-h-screen flex flex-col">
        {!isAuthPage && <Header />}
        <main className="flex-1">
          {children}
        </main>
        {!isAuthPage && <Footer />}
      </div>
    </NextIntlClientProvider>
  )
}
