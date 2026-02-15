'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'

export default function LocaleHomePage() {
  const t = useTranslations('common')

  return (
    <div className="min-h-screen bg-white overflow-hidden">
      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center bg-blue-950">
        <div className="absolute inset-0 bg-blue-950">
          <div className="absolute inset-0 opacity-10">
            <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.5"/>
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />
            </svg>
          </div>
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-8">
              <h1 className="text-white">
                <span className="block text-5xl sm:text-6xl md:text-7xl font-black">ATPMS</span>
                <span className="block text-2xl sm:text-3xl font-light text-blue-200 mt-4">Advanced Traffic Police Management System</span>
              </h1>
              <p className="text-lg text-blue-100/80 max-w-xl">
                Revolutionizing road safety with digital-first solutions
              </p>
              <div className="flex gap-4">
                <Link href="/signup" className="px-8 py-4 bg-white text-blue-950 font-bold rounded-xl hover:bg-blue-100">
                  {t('welcome')}
                </Link>
                <Link href="/login" className="px-8 py-4 border-2 border-white text-white font-bold rounded-xl hover:bg-white/10">
                  {t('cancel')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Links */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-blue-50 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-blue-950 mb-4">Police Officers</h3>
              <p className="text-blue-800 mb-6">Manage fines and violations</p>
              <Link href="/login" className="text-blue-950 font-semibold hover:underline">Access Portal →</Link>
            </div>
            <div className="bg-blue-50 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-blue-950 mb-4">Citizens</h3>
              <p className="text-blue-800 mb-6">Pay fines and access services</p>
              <Link href="/login" className="text-blue-950 font-semibold hover:underline">Access Portal →</Link>
            </div>
            <div className="bg-blue-50 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-blue-950 mb-4">Court</h3>
              <p className="text-blue-800 mb-6">Manage cases and verdicts</p>
              <Link href="/login" className="text-blue-950 font-semibold hover:underline">Access Portal →</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
