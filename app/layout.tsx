import { Inter } from "next/font/google"
import "./globals.css"
import 'leaflet/dist/leaflet.css'
import { SessionProvider } from "next-auth/react"

const inter = Inter({ subsets: ["latin"] })

export const metadata = {
  title: "ATPMS - Autonomous Traffic Police Management System",
  description: "Comprehensive traffic management and case handling system",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html suppressHydrationWarning>
      <body className={inter.className}>
        <SessionProvider>
          {children}
        </SessionProvider>
      </body>
    </html>
  )
}
