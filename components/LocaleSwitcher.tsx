'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter, usePathname } from 'next/navigation'
import { useTransition } from 'react'

type Locale = 'en' | 'si' | 'ta'

const LOCALES: { code: Locale; name: string; flag: string }[] = [
  { code: 'en', name: 'English', flag: '🇬🇧' },
  { code: 'si', name: 'සිංහල', flag: '🇱🇰' },
  { code: 'ta', name: 'தமிழ்', flag: '🇮🇳' },
]

export default function LocaleSwitcher() {
  const router = useRouter()
  const pathname = usePathname()
  const locale = useLocale() as Locale
  const [isPending, startTransition] = useTransition()

  const handleLocaleChange = (newLocale: Locale) => {
    if (newLocale === locale) return

    startTransition(() => {
      // Remove current locale from pathname
      const pathWithoutLocale = pathname.replace(`/${locale}`, '')

      // Redirect to new locale path
      router.push(`/${newLocale}${pathWithoutLocale || '/'}`)

      // Save language preference to localStorage
      localStorage.setItem('preferred-language', newLocale)

      // Save to user database if authenticated
      const token = localStorage.getItem('token')
      if (token) {
        fetch('/api/user/language', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({ language_preference: newLocale }),
        }).catch((err) => console.error('Failed to save language preference:', err))
      }
    })
  }

  return (
    <div className="flex items-center space-x-2 bg-white rounded-lg shadow-sm p-2 border border-blue-200">
      {LOCALES.map((loc) => (
        <button
          key={loc.code}
          onClick={() => handleLocaleChange(loc.code)}
          disabled={isPending}
          className={`px-3 py-1 rounded-md font-medium transition-colors ${
            locale === loc.code
              ? 'bg-blue-950 text-white'
              : 'bg-transparent text-blue-950 hover:bg-blue-50'
          } disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1`}
          title={loc.name}
        >
          <span>{loc.flag}</span>
          <span className="hidden sm:inline">{loc.code.toUpperCase()}</span>
        </button>
      ))}
    </div>
  )
}
