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

  // Hide header and footer on portal and auth pages
  const isAuthPage = pathname?.split('/').some(segment => 
    ['admin', 'police', 'court', 'lawyer', 'citizen', 'traffic', 'ai-chatbot', 'police-entry', 'login', 'signin', 'signup', 'register', 'reset-password', 'dashboard'].includes(segment)
  );

  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Colombo">
      <div className="min-h-screen flex flex-col">
        {!isAuthPage && <Header locale={locale} />}
        <main className="flex-1">
          {children}
        </main>
        {!isAuthPage && <Footer />}
      </div>
    </NextIntlClientProvider>
  )
}
