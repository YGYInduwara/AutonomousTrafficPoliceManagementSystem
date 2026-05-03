"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter, usePathname } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import {
  Menu,
  X,
  ChevronDown,
  LogIn,
  UserPlus,
  Phone,
  Mail,
  User,
  LogOut,
  LayoutDashboard,
  Shield,
  Search,
  MessageSquare,
  Activity
} from "lucide-react"

interface HeaderProps {
  locale?: string;
}

export default function Header({ locale = 'en' }: HeaderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = useState<any>(null)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)

  useEffect(() => {
    // Check localStorage for user session
    try {
      const userData = localStorage.getItem('user')
      const token = localStorage.getItem('token')
      if (userData && token) {
        setUser(JSON.parse(userData))
      }
    } catch {
      // Ignore parse errors
    }
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20)
    }
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
  }, [isMobileMenuOpen])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    setUserDropdownOpen(false)
    router.push(`/${locale}`)
  }

  const getDashboardUrl = () => {
    if (!user) return `/${locale}/login`
    switch (user.role) {
      case 'police': return `/${locale}/police/dashboard`
      case 'admin': return `/${locale}/admin/dashboard`
      case 'judge':
      case 'court_staff': return `/${locale}/court/dashboard`
      case 'citizen':
      case 'user': return `/${locale}/citizen/dashboard`
      case 'lawyer': return `/${locale}/lawyer/marketplace`
      default: return `/${locale}/user/dashboard`
    }
  }

  const navigation = [
    { name: "Home", href: `/${locale}` },
    { name: "About", href: `/${locale}/about` },
    { name: "Contact", href: `/${locale}/contact` },
    { name: "AI Assistant", href: `/${locale}/ai-chatbot` },
  ]

  // Add Traffic Management link for admins
  if (user?.role === 'admin') {
    navigation.push({ name: "Traffic Management", href: `/${locale}/traffic` })
  }

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-[60] transition-all duration-300 ${
          isScrolled
            ? "bg-blue-950/95 backdrop-blur-md shadow-lg border-b border-white/10 py-2"
            : "bg-blue-950/90 backdrop-blur-sm border-b border-white/5 py-4"
        }`}
      >
        <nav className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link href={`/${locale}`} className="flex items-center gap-3 group">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-lg overflow-hidden transition-transform group-hover:scale-105">
                <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-1" />
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-black text-white leading-none tracking-tight">ATPMS</span>
                <span className="text-[10px] text-blue-300/60 font-medium leading-none mt-1 hidden sm:block">Sri Lanka Traffic Police</span>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden lg:flex items-center gap-1">
              {navigation.map((item) => {
                const isActive = pathname === item.href || (item.href !== `/${locale}` && pathname?.startsWith(item.href))
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 ${
                      isActive 
                        ? "text-white bg-white/10" 
                        : "text-blue-100/70 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    {item.name}
                  </Link>
                )
              })}
            </div>

            {/* CTA / User Section */}
            <div className="hidden lg:flex items-center gap-4">
              {user ? (
                <div className="relative">
                  <button
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-3 px-4 py-2 bg-white/10 hover:bg-white/15 rounded-xl transition-all border border-white/10 group"
                  >
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white shadow-inner">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col items-start">
                      <span className="text-xs font-bold text-white leading-none">{user.name || 'User'}</span>
                      <span className="text-[10px] text-blue-300 uppercase font-black tracking-tighter mt-1">{user.role}</span>
                    </div>
                    <ChevronDown className={`w-3.5 h-3.5 text-blue-300 transition-transform duration-300 ${userDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  <AnimatePresence>
                    {userDropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute right-0 mt-3 w-56 bg-blue-950 border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[70] backdrop-blur-xl"
                      >
                        <div className="p-2 space-y-1">
                          <Link
                            href={getDashboardUrl()}
                            className="flex items-center gap-3 px-4 py-3 text-blue-100 hover:bg-white/10 rounded-xl transition-colors group"
                            onClick={() => setUserDropdownOpen(false)}
                          >
                            <LayoutDashboard className="w-4 h-4 text-blue-400 group-hover:scale-110 transition-transform" />
                            <span className="text-sm font-bold">Portal Dashboard</span>
                          </Link>
                          {user.role === 'admin' && (
                            <Link
                              href={`/${locale}/traffic`}
                              className="flex items-center gap-3 px-4 py-3 text-blue-100 hover:bg-white/10 rounded-xl transition-colors group"
                              onClick={() => setUserDropdownOpen(false)}
                            >
                              <Activity className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                              <span className="text-sm font-bold">Traffic Control</span>
                            </Link>
                          )}
                          <div className="h-px bg-white/5 my-1 mx-2" />
                          <button
                            onClick={handleLogout}
                            className="flex items-center gap-3 px-4 py-3 text-red-400 hover:bg-red-500/10 w-full text-left rounded-xl transition-colors group"
                          >
                            <LogOut className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                            <span className="text-sm font-bold">Sign Out</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    href={`/${locale}/login`}
                    className="px-6 py-2.5 text-sm font-bold text-blue-100 hover:text-white transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    href={`/${locale}/signup`}
                    className="px-6 py-2.5 bg-white text-blue-950 text-sm font-black rounded-xl hover:bg-blue-50 transition-all transform hover:scale-105 shadow-xl shadow-white/5"
                  >
                    Get Started
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-blue-950/80 backdrop-blur-md z-[55] lg:hidden"
            />

            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 bottom-0 w-full max-w-sm bg-blue-950 z-[65] lg:hidden overflow-y-auto border-l border-white/10 shadow-2xl"
            >
              <div className="flex flex-col h-full p-8">
                <div className="flex items-center justify-between mb-12">
                  <div className="flex items-center gap-3">
                    <img src="/logo.png" alt="ATPMS" className="w-10 h-10 object-contain" />
                    <span className="text-2xl font-black text-white">ATPMS</span>
                  </div>
                  <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 text-blue-300">
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="flex-1 space-y-2">
                  {navigation.map((item) => {
                    const isActive = pathname === item.href
                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`flex items-center justify-between p-4 rounded-2xl text-lg font-bold transition-all ${
                          isActive 
                            ? "bg-white/10 text-white shadow-xl" 
                            : "text-blue-100/60 hover:text-white hover:bg-white/5"
                        }`}
                      >
                        {item.name}
                        <ChevronDown className="-rotate-90 w-5 h-5 opacity-50" />
                      </Link>
                    )
                  })}
                </div>

                <div className="mt-auto pt-8 space-y-4 border-t border-white/10">
                  {user ? (
                    <>
                      <Link
                        href={getDashboardUrl()}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center justify-center gap-3 w-full py-4 bg-white/10 text-white rounded-2xl font-bold shadow-lg"
                      >
                        <LayoutDashboard className="w-5 h-5" />
                        Portal Dashboard
                      </Link>
                      <button
                        onClick={() => { handleLogout(); setIsMobileMenuOpen(false); }}
                        className="flex items-center justify-center gap-3 w-full py-4 bg-red-500/10 text-red-400 rounded-2xl font-bold"
                      >
                        <LogOut className="w-5 h-5" />
                        Sign Out
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        href={`/${locale}/login`}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center justify-center w-full py-4 text-white font-bold"
                      >
                        Sign In
                      </Link>
                      <Link
                        href={`/${locale}/signup`}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center justify-center w-full py-4 bg-white text-blue-950 rounded-2xl font-black shadow-xl"
                      >
                        Get Started
                      </Link>
                    </>
                  )}
                  
                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <a href="tel:119" className="flex flex-col items-center p-4 bg-white/5 rounded-2xl">
                      <Phone className="w-5 h-5 text-green-400 mb-2" />
                      <span className="text-[10px] text-gray-500 uppercase font-black">Emergency</span>
                      <span className="text-sm font-bold text-white">119</span>
                    </a>
                    <a href="mailto:support@atpms.com" className="flex flex-col items-center p-4 bg-white/5 rounded-2xl">
                      <Mail className="w-5 h-5 text-blue-400 mb-2" />
                      <span className="text-[10px] text-gray-500 uppercase font-black">Email</span>
                      <span className="text-sm font-bold text-white">Support</span>
                    </a>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
