import "./globals.css"
import 'leaflet/dist/leaflet.css'
import RootLayoutClient from './layout-client'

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
      <body className="antialiased" suppressHydrationWarning>
        <RootLayoutClient>
          {children}
        </RootLayoutClient>
      </body>
    </html>
  )
}
