<<<<<<< HEAD
=======
"use client"

>>>>>>> origin/development
import { Inter } from "next/font/google"
import "./globals.css"
import 'leaflet/dist/leaflet.css'
import Header from "@/components/Header"
import Footer from "@/components/Footer"
<<<<<<< HEAD
import Providers from "@/components/Providers"

const inter = Inter({ subsets: ["latin"] })

export const metadata = {
  title: "ATPMS - Autonomous Traffic Police Management System",
  description: "Traffic Police Evidence Management System",
};

=======
import { usePathname } from "next/navigation"
import { SessionProvider } from "next-auth/react"

const inter = Inter({ subsets: ["latin"] })

>>>>>>> origin/development
export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
<<<<<<< HEAD
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>
          <div className="min-h-screen flex flex-col">
            <Header />
            <main>
              {children}
            </main>
            <Footer />
          </div>
        </Providers>
=======
  const pathname = usePathname()
  
  // Hide header and footer on auth pages
  const isAuthPage = pathname === "/signin" || pathname === "/signup" || pathname === "/police/dashboard" || pathname === "/police/add-fine" || pathname === "/police/calculator"  || pathname === "/police/verify" || pathname === "/police/locations" || pathname === "/police/profile" || pathname === "/police/records" || pathname === "/admin/dashboard" || pathname === "/admin/policemans"  || pathname === "/admin/license-access" || pathname === "/admin/license-locations" || pathname === "/admin/fines" || pathname === "/user/dashboard" || pathname === "/user/fines" ;

  return (
    <html lang="en">
      <body className={inter.className}>
        <SessionProvider>
          <div className="min-h-screen flex flex-col">
            {!isAuthPage && <Header />}
            <main >
              {children}
            </main>
            {!isAuthPage && <Footer />}
          </div>
        </SessionProvider>
>>>>>>> origin/development
      </body>
    </html>
  )
}