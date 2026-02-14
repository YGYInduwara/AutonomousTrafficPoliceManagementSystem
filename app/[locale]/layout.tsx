"use client"

import Header from "@/components/Header"
import Footer from "@/components/Footer"
import { usePathname } from "next/navigation"
import { NextIntlClientProvider } from "next-intl"
import { ReactNode } from "react"

type Props = {
  children: ReactNode
  params: {
    locale: string
  }
}

export default function LocaleLayout({
  children,
  params: { locale },
}: Props) {
  const pathname = usePathname()

  // Hide header and footer on auth pages
  const isAuthPage =
    pathname?.includes("/signin") ||
    pathname?.includes("/signup") ||
    pathname?.includes("/dashboard") ||
    pathname?.includes("/add-fine") ||
    pathname?.includes("/calculator") ||
    pathname?.includes("/verify") ||
    pathname?.includes("/profile") ||
    pathname?.includes("/records")

  return (
    <NextIntlClientProvider locale={locale}>
      <html lang={locale}>
        <body>
          <div className="min-h-screen flex flex-col">
            {!isAuthPage && <Header />}
            <main>
              {children}
            </main>
            {!isAuthPage && <Footer />}
          </div>
        </body>
      </html>
    </NextIntlClientProvider>
  )
}
