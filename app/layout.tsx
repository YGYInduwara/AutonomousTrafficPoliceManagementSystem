import { Inter } from "next/font/google"
import "./globals.css"
import 'leaflet/dist/leaflet.css'
import RootLayoutClient from './layout-client'

const inter = Inter({ subsets: ["latin"] })

export const metadata = {
  title: "ATPMS - Autonomous Traffic Police Management System",
  description: "Comprehensive traffic management and case handling system",
  icons: {
    icon: '/logo.png',
  }
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html suppressHydrationWarning>
      <body className={inter.className} suppressHydrationWarning>
        <RootLayoutClient>
          {children}
        </RootLayoutClient>
      </body>
    </html>
  )
}
