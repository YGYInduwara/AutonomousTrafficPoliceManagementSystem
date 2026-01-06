"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
<<<<<<< HEAD
import { usePathname } from "next/navigation"
=======
>>>>>>> origin/development
import Image from "next/image"
import { motion, AnimatePresence } from "framer-motion"
import { useSession, signOut } from "next-auth/react"
import {
  Menu,
  X,
  ChevronDown,
  Heart,
  LogIn,
  UserPlus,
  Phone,
  Mail,
  User,
  Settings,
  LogOut,
  Zap
} from "lucide-react"

export default function Header() {
  const { data: session, status } = useSession()
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
<<<<<<< HEAD
  const pathname = usePathname()


=======
>>>>>>> origin/development
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null)
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)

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

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element
      if (userDropdownOpen && !target.closest('.user-dropdown')) {
        setUserDropdownOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [userDropdownOpen])

  const navigation = [
    {
      name: "Features",
      href: "#",
      dropdown: [
        { name: "AI Health Analysis", href: "/features/ai-analysis", icon: "🧠" },
        { name: "Disease Identification", href: "/disease-identify", icon: "🔍" },
        { name: "Health Reports", href: "/report-master", icon: "📊" },
        { name: "Nutrition Planning", href: "/nutrition-buddy", icon: "🥗" },
      ]
    },
    {
      name: "Resources",
      href: "#",
      dropdown: [
        { name: "Common Diseases", href: "/common-diseases", icon: "📚" },
        { name: "Health Library", href: "/library", icon: "📖" },
        { name: "FAQs", href: "/faqs", icon: "❓" },
        { name: "Blog", href: "/blog", icon: "✍️" },
      ]
    },
    { name: "Pricing", href: "/pricing" },
    { name: "About Us", href: "/about" },
    { name: "Contact", href: "/contact" },
  ]

<<<<<<< HEAD
  // Hide header on dashboard routes
  if (pathname?.startsWith('/user') || pathname?.startsWith('/police') || pathname?.startsWith('/court')) {
    return null
  }

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${isScrolled
          ? "bg-white shadow-lg"
          : "bg-white shadow-md"
          }`}
=======
  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled 
            ? "bg-white shadow-lg" 
            : "bg-white shadow-md"
        }`}
>>>>>>> origin/development
      >
        <nav className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-950 to-blue-900 rounded-xl flex items-center justify-center shadow-lg">
                <Heart className="w-6 h-6 text-white fill-white" />
              </div>
              <span className="text-2xl font-bold text-blue-950">
                ATPMS
              </span>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden lg:flex items-center gap-8">
              {navigation.map((item) => (
                <div
                  key={item.name}
                  className="relative"
                  onMouseEnter={() => item.dropdown && setActiveDropdown(item.name)}
                  onMouseLeave={() => setActiveDropdown(null)}
                >
                  <Link
                    href={item.href}
                    className="flex items-center gap-1 text-blue-950 hover:text-blue-600 font-semibold transition-colors"
                  >
                    {item.name}
                    {item.dropdown && (
<<<<<<< HEAD
                      <ChevronDown className={`w-4 h-4 transition-transform ${activeDropdown === item.name ? 'rotate-180' : ''
                        }`} />
=======
                      <ChevronDown className={`w-4 h-4 transition-transform ${
                        activeDropdown === item.name ? 'rotate-180' : ''
                      }`} />
>>>>>>> origin/development
                    )}
                  </Link>

                  {/* Dropdown Menu */}
                  {item.dropdown && (
                    <AnimatePresence>
                      {activeDropdown === item.name && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 10 }}
                          transition={{ duration: 0.2 }}
                          className="absolute top-full left-0 mt-2 w-64 bg-white rounded-xl shadow-2xl border border-blue-100 overflow-hidden"
                        >
                          {item.dropdown.map((subItem) => (
                            <Link
                              key={subItem.name}
                              href={subItem.href}
                              className="flex items-center gap-3 px-4 py-3 hover:bg-blue-50 transition-colors border-b border-blue-50 last:border-b-0"
                            >
                              <span className="text-2xl">{subItem.icon}</span>
                              <span className="text-blue-950 font-medium">{subItem.name}</span>
                            </Link>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  )}
                </div>
              ))}
            </div>

            {/* CTA Buttons */}
            <div className="hidden lg:flex items-center gap-4">
              {session ? (
                <div className="relative user-dropdown">
                  <button
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-2 px-4 py-2 text-blue-950 hover:text-blue-600 font-semibold transition-colors"
                  >
                    <div className="w-8 h-8 bg-blue-950 rounded-full flex items-center justify-center">
                      <User className="w-4 h-4 text-white" />
                    </div>
                    {session.user?.name || session.user?.email}
                    <ChevronDown className={`w-4 h-4 transition-transform ${userDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {userDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-xl border border-blue-100 overflow-hidden z-50"
                    >
                      <Link
                        href="/dashboard"
                        className="flex items-center gap-3 px-4 py-3 bg-blue-50 text-blue-950 transition-colors border-b border-blue-100 font-semibold"
                        onClick={() => setUserDropdownOpen(false)}
                      >
                        <User className="w-4 h-4" />
                        <span>Dashboard</span>
                      </Link>
                      <button
                        onClick={() => {
                          signOut({ callbackUrl: "/" })
                          setUserDropdownOpen(false)
                        }}
                        className="flex items-center gap-3 px-4 py-3 bg-red-50 text-red-600 w-full text-left transition-colors font-semibold hover:bg-red-100"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Logout</span>
                      </button>
                    </motion.div>
                  )}
                </div>
              ) : (
                <>
                  <Link
                    href="/signin"
                    className="px-6 py-2 text-blue-950 font-semibold hover:text-blue-600 transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/signup"
                    className="px-6 py-3 bg-gradient-to-r from-blue-950 to-blue-900 text-white font-semibold rounded-lg hover:shadow-lg transition-all transform hover:scale-105"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 text-blue-950 hover:text-blue-600 transition-colors"
            >
              {isMobileMenuOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/50 z-40 lg:hidden mt-16"
            />

            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 20 }}
              className="fixed top-16 right-0 bottom-0 w-full max-w-sm bg-white z-50 lg:hidden overflow-y-auto shadow-2xl"
            >
              <div className="p-6">
                <div className="space-y-2">
                  {navigation.map((item) => (
                    <div key={item.name}>
                      {item.dropdown ? (
                        <>
                          <button
                            onClick={() => setActiveDropdown(
                              activeDropdown === item.name ? null : item.name
                            )}
                            className="w-full flex items-center justify-between px-4 py-3 text-blue-950 hover:bg-blue-50 rounded-lg transition-colors font-semibold"
                          >
                            <span>{item.name}</span>
<<<<<<< HEAD
                            <ChevronDown className={`w-5 h-5 transition-transform ${activeDropdown === item.name ? 'rotate-180' : ''
                              }`} />
=======
                            <ChevronDown className={`w-5 h-5 transition-transform ${
                              activeDropdown === item.name ? 'rotate-180' : ''
                            }`} />
>>>>>>> origin/development
                          </button>
                          <AnimatePresence>
                            {activeDropdown === item.name && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                {item.dropdown.map((subItem) => (
                                  <Link
                                    key={subItem.name}
                                    href={subItem.href}
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="flex items-center gap-3 px-4 py-3 ml-4 text-blue-900/70 hover:text-blue-950 hover:bg-blue-50 rounded-lg transition-colors"
                                  >
                                    <span className="text-xl">{subItem.icon}</span>
                                    <span className="font-medium">{subItem.name}</span>
                                  </Link>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </>
                      ) : (
                        <Link
                          href={item.href}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className="block px-4 py-3 text-blue-950 hover:bg-blue-50 rounded-lg transition-colors font-semibold"
                        >
                          {item.name}
                        </Link>
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-8 space-y-3 border-t border-blue-100 pt-6">
                  {session ? (
                    <>
                      <Link
                        href="/dashboard"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-50 text-blue-950 rounded-lg font-semibold transition-colors w-full"
                      >
                        <User className="w-5 h-5" />
                        Dashboard
                      </Link>
                      <button
                        onClick={() => {
                          signOut({ callbackUrl: "/" })
                          setIsMobileMenuOpen(false)
                        }}
                        className="flex items-center justify-center gap-2 px-6 py-3 bg-red-50 text-red-600 rounded-lg font-semibold transition-colors w-full"
                      >
                        <LogOut className="w-5 h-5" />
                        Logout
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        href="/signin"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center justify-center gap-2 px-6 py-3 border-2 border-blue-950 text-blue-950 rounded-lg hover:bg-blue-50 font-semibold transition-colors w-full"
                      >
                        <LogIn className="w-5 h-5" />
                        Sign In
                      </Link>
                      <Link
                        href="/signup"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-950 text-white rounded-lg hover:shadow-lg font-semibold transition-all w-full"
                      >
                        <UserPlus className="w-5 h-5" />
                        Get Started
                      </Link>
                    </>
                  )}
                </div>

                <div className="mt-8 pt-8 border-t border-blue-100 space-y-3">
                  <a href="tel:+1234567890" className="flex items-center gap-3 text-blue-900/70 hover:text-blue-950 transition-colors font-medium">
                    <Phone className="w-5 h-5" />
                    <span>+1 (234) 567-890</span>
                  </a>
                  <a href="mailto:support@ATPMS.com" className="flex items-center gap-3 text-blue-900/70 hover:text-blue-950 transition-colors font-medium">
                    <Mail className="w-5 h-5" />
                    <span>support@atpms.com</span>
                  </a>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
