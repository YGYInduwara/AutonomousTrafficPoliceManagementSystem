'use client'

import { ReactNode, useState, useEffect } from 'react'
import { NextIntlClientProvider } from 'next-intl'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { usePathname } from 'next/navigation'

type LocaleLayoutClientProps = {
  children: ReactNode
  locale: string
  messages: Record<string, any>
}

function shouldHideChrome(path: string | null): boolean {
  if (!path) return false
  const segments = [
    '/signin', '/signup', '/login', '/register',
    '/dashboard', '/add-fine', '/calculator', '/verify',
    '/profile', '/records', '/marketplace', '/vault',
    '/payments', '/fines', '/locations', '/policemans',
    '/analytics', '/ai-chatbot', '/traffic', '/police-entry',
  ]
  return segments.some((s) => path.includes(s))
}

export default function LocaleLayoutClient({
  children,
  locale,
  messages,
}: LocaleLayoutClientProps) {
  const pathname = usePathname()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Until client mounts, hide header/footer to avoid hydration mismatch
  const isAuthPage = mounted ? shouldHideChrome(pathname) : true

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
