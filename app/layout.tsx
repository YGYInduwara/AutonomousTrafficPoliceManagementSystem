import { Inter } from "next/font/google"
import "./globals.css"
import 'leaflet/dist/leaflet.css'
import Header from "@/components/Header"
import Footer from "@/components/Footer"
import Providers from "@/components/Providers"

const inter = Inter({ subsets: ["latin"] })

export const metadata = {
  title: "ATPMS - Autonomous Traffic Police Management System",
  description: "Traffic Police Evidence Management System",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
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
      </body>
    </html>
  )
}