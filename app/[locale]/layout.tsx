import { ReactNode } from 'react'
import { getMessages } from '@/i18n'
import LocaleLayoutClient from './layout-client'

type LocaleLayoutProps = {
  children: ReactNode
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: LocaleLayoutProps) {
  const { locale } = await params
  return {
    title: 'ATPMS - Traffic Management System',
    icons: {
      icon: '/logo.png',
    }
  }
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const { locale } = await params
  const messages = await getMessages(locale)

  return (
    <LocaleLayoutClient locale={locale} messages={messages}>
      {children}
    </LocaleLayoutClient>
  )
}
