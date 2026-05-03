"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Facebook,
  Twitter,
  Instagram,
  Linkedin,
  Mail,
  Phone,
  MapPin,
  ChevronRight,
  Globe,
  Shield,
  Activity,
  ArrowRight,
  Send
} from "lucide-react"
import { useState } from "react"

export default function Footer() {
  const pathname = usePathname()
  const locale = pathname?.split("/")[1] || "en"
  const [email, setEmail] = useState("")

  const footerLinks = {
    Portals: [
      { name: "Citizen Portal", href: `/${locale}/citizen/dashboard` },
      { name: "Police Portal", href: `/${locale}/police/dashboard` },
      { name: "Court Portal", href: `/${locale}/court/dashboard` },
      { name: "Lawyer Portal", href: `/${locale}/lawyer/marketplace` },
      { name: "Admin Portal", href: `/${locale}/admin/dashboard` },
    ],
    Services: [
      { name: "AI Traffic Control", href: `/${locale}/traffic` },
      { name: "AI Assistant", href: `/${locale}/ai-chatbot` },
      { name: "Case Vault", href: `/${locale}/citizen/vault/all` },
      { name: "Payment Gateway", href: `/${locale}/citizen/payments` },
    ],
    Company: [
      { name: "About Us", href: `/${locale}/about` },
      { name: "Contact", href: `/${locale}/contact` },
      { name: "Terms of Service", href: "#" },
      { name: "Privacy Policy", href: "#" },
    ],
  }

  return (
    <footer className="relative bg-[#001529] text-white pt-20 pb-10 overflow-hidden">
      {/* Decorative Elements */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent opacity-50" />
      <div className="absolute -top-24 -left-24 w-64 h-64 bg-blue-600/10 rounded-full blur-3xl" />
      <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-cyan-600/10 rounded-full blur-3xl" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
          {/* Brand Section */}
          <div className="space-y-6">
            <Link href={`/${locale}`} className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-xl">
                <img src="/logo.png" alt="ATPMS" className="w-9 h-9 object-contain" />
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-black text-white leading-none tracking-tight">ATPMS</span>
                <span className="text-[10px] text-blue-300 uppercase font-black tracking-widest mt-1">Autonomous Police System</span>
              </div>
            </Link>
            <p className="text-blue-100/60 text-sm leading-relaxed max-w-xs">
              Revolutionizing traffic management and law enforcement through AI-driven intelligence and decentralized governance.
            </p>
            <div className="flex items-center gap-4">
              {[Facebook, Twitter, Instagram, Linkedin].map((Icon, i) => (
                <a
                  key={i}
                  href="#"
                  className="w-10 h-10 bg-white/5 hover:bg-blue-600 rounded-xl flex items-center justify-center transition-all group"
                >
                  <Icon className="w-5 h-5 text-blue-100 group-hover:text-white" />
                </a>
              ))}
            </div>
          </div>

          {/* Link Columns */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <h3 className="text-white font-black uppercase tracking-widest text-xs mb-8 flex items-center gap-2">
                <span className="w-1 h-4 bg-blue-500 rounded-full" />
                {title}
              </h3>
              <ul className="space-y-4">
                {links.map((link) => (
                  <li key={link.name}>
                    <Link
                      href={link.href}
                      className="text-blue-100/60 hover:text-white text-sm transition-colors flex items-center gap-2 group"
                    >
                      <ChevronRight className="w-3 h-3 opacity-0 -ml-5 group-hover:opacity-100 group-hover:ml-0 transition-all text-blue-400" />
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Contact Section */}
          <div>
            <h3 className="text-white font-black uppercase tracking-widest text-xs mb-8 flex items-center gap-2">
              <span className="w-1 h-4 bg-blue-500 rounded-full" />
              Emergency Help
            </h3>
            <div className="space-y-6">
              <div className="flex items-center gap-4 bg-white/5 p-4 rounded-2xl border border-white/5 hover:border-white/10 transition-colors">
                <div className="w-10 h-10 bg-blue-600/20 rounded-xl flex items-center justify-center">
                  <Phone className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <p className="text-[10px] text-blue-300/60 uppercase font-bold">Police Hotline</p>
                  <p className="text-lg font-black text-white">119</p>
                </div>
              </div>
              <div className="flex items-center gap-4 bg-white/5 p-4 rounded-2xl border border-white/5 hover:border-white/10 transition-colors">
                <div className="w-10 h-10 bg-cyan-600/20 rounded-xl flex items-center justify-center">
                  <Mail className="w-5 h-5 text-cyan-400" />
                </div>
                <div>
                  <p className="text-[10px] text-cyan-300/60 uppercase font-bold">Support Email</p>
                  <p className="text-sm font-bold text-white">help@atpms.gov.lk</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-10 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-6">
          <p className="text-blue-100/40 text-xs font-medium">
            &copy; {new Date().getFullYear()} ATPMS - Autonomous Traffic Police Management System. All Rights Reserved.
          </p>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 text-blue-100/40 text-xs font-bold">
              <Globe className="w-4 h-4" />
              <span>Sri Lanka (English)</span>
            </div>
            <div className="h-4 w-px bg-white/10" />
            <p className="text-blue-100/40 text-xs font-medium">
              Developed for Law Enforcement Modernization
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
