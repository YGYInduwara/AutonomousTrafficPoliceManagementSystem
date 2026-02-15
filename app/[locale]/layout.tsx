import { ReactNode } from 'react'
import { getMessages } from '@/i18n'
import LocaleLayoutClient from './layout-client'

type LocaleLayoutProps = {
  children: ReactNode
  params: {
    locale: string
  }
}

export async function generateMetadata({ params }: LocaleLayoutProps) {
  return {
    title: 'ATPMS - Traffic Management System',
  }
}

export default async function LocaleLayout({
  children,
  params: { locale },
}: LocaleLayoutProps) {
  const messages = await getMessages(locale)

  return (
    <LocaleLayoutClient locale={locale} messages={messages}>
      {children}
    </LocaleLayoutClient>
  )
}
