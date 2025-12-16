"use client"

import Link from "next/link"
import Image from "next/image"
import { motion } from "framer-motion"
import { 
  Heart,
  Mail,
  Phone,
  MapPin,
  Facebook,
  Twitter,
  Instagram,
  Linkedin,
  Youtube,
  Send,
  ArrowRight,
  Shield,
  Award,
  Clock
} from "lucide-react"
import { useState } from "react"

export default function Footer() {
  const [email, setEmail] = useState("")
  const [isSubscribed, setIsSubscribed] = useState(false)

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubscribed(true)
    setTimeout(() => {
      setEmail("")
      setIsSubscribed(false)
    }, 3000)
  }

  const footerLinks = {
    product: [
      { name: "Features", href: "/features" },
      { name: "Disease Identification", href: "/disease-identify" },
      { name: "Health Reports", href: "/report-master" },
      { name: "Nutrition Planning", href: "/nutrition-buddy" },
      { name: "Pricing", href: "/pricing" },
      { name: "Mobile App", href: "/app" },
    ],
    resources: [
      { name: "Common Diseases", href: "/common-diseases" },
      { name: "Health Library", href: "/library" },
      { name: "Blog", href: "/blog" },
      { name: "Case Studies", href: "/case-studies" },
      { name: "FAQs", href: "/faqs" },
      { name: "Help Center", href: "/help" },
    ],
    company: [
      { name: "About Us", href: "/about" },
      { name: "Careers", href: "/careers" },
      { name: "Press Kit", href: "/press" },
      { name: "Partners", href: "/partners" },
      { name: "Contact", href: "/contact" },
      { name: "Veterinarians", href: "/vets" },
    ],
    legal: [
      { name: "Privacy Policy", href: "/privacy" },
      { name: "Terms of Service", href: "/terms" },
      { name: "Cookie Policy", href: "/cookies" },
      { name: "GDPR", href: "/gdpr" },
      { name: "Disclaimer", href: "/disclaimer" },
      { name: "Refund Policy", href: "/refund" },
    ]
  }

  const socialLinks = [
    { name: "Facebook", icon: Facebook, href: "https://facebook.com", color: "hover:text-blue-600" },
    { name: "Twitter", icon: Twitter, href: "https://twitter.com", color: "hover:text-blue-400" },
    { name: "Instagram", icon: Instagram, href: "https://instagram.com", color: "hover:text-pink-600" },
    { name: "LinkedIn", icon: Linkedin, href: "https://linkedin.com", color: "hover:text-blue-700" },
    { name: "YouTube", icon: Youtube, href: "https://youtube.com", color: "hover:text-red-600" },
  ]

  const trustBadges = [
    { icon: Shield, text: "HIPAA Compliant" },
    { icon: Award, text: "Vet Approved" },
    { icon: Clock, text: "24/7 Support" },
  ]

  return (
    <footer className="bg-gradient-to-b from-blue-950 to-blue-950 text-white">

      {/* Main Footer Content */}
      <div className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-8 lg:gap-12">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-3 lg:col-span-2">
            <Link href="/" className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-lg">
                <Heart className="w-6 h-6 text-blue-950 fill-blue-950" />
              </div>
              <span className="text-2xl font-bold text-white">
                WOOFY
              </span>
            </Link>
            <p className="text-blue-100 mb-6 leading-relaxed max-w-sm">
              Your trusted partner in canine health. Powered by AI to help you keep your furry friend healthy, happy, and thriving.
            </p>

            {/* Social Links */}
            <div className="flex items-center gap-3">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-10 h-10 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center text-blue-100 ${social.color} transition-all hover:scale-110`}
                  aria-label={social.name}
                >
                  <social.icon className="w-5 h-5" />
                </a>
              ))}
            </div>
          </div>

          {/* Product Links */}
          <div className="col-span-1">
            <h4 className="text-lg font-bold text-white mb-4">Product</h4>
            <ul className="space-y-3">
              {footerLinks.product.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-blue-100 hover:text-white transition-colors inline-flex items-center gap-1 group font-medium"
                  >
                    <span>{link.name}</span>
                    <ArrowRight className="w-3 h-3 opacity-0 -ml-2 group-hover:opacity-100 group-hover:ml-0 transition-all" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Resources Links */}
          <div className="col-span-1">
            <h4 className="text-lg font-bold text-white mb-4">Resources</h4>
            <ul className="space-y-3">
              {footerLinks.resources.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-blue-100 hover:text-white transition-colors inline-flex items-center gap-1 group font-medium"
                  >
                    <span>{link.name}</span>
                    <ArrowRight className="w-3 h-3 opacity-0 -ml-2 group-hover:opacity-100 group-hover:ml-0 transition-all" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company Links */}
          <div className="col-span-1">
            <h4 className="text-lg font-bold text-white mb-4">Company</h4>
            <ul className="space-y-3">
              {footerLinks.company.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-blue-100 hover:text-white transition-colors inline-flex items-center gap-1 group font-medium"
                  >
                    <span>{link.name}</span>
                    <ArrowRight className="w-3 h-3 opacity-0 -ml-2 group-hover:opacity-100 group-hover:ml-0 transition-all" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal Links */}
          <div className="col-span-1">
            <h4 className="text-lg font-bold text-white mb-4">Legal</h4>
            <ul className="space-y-3">
              {footerLinks.legal.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-blue-100 hover:text-white transition-colors inline-flex items-center gap-1 group font-medium"
                  >
                    <span>{link.name}</span>
                    <ArrowRight className="w-3 h-3 opacity-0 -ml-2 group-hover:opacity-100 group-hover:ml-0 transition-all" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Newsletter Subscription */}
        <div className="mt-16 pt-12 border-t border-blue-800">
          <div className="max-w-md">
            <h3 className="text-2xl font-bold text-white mb-4">Stay Updated</h3>
            <p className="text-blue-100 mb-6">Get the latest tips for your dog's health and wellness.</p>
            <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="flex-1 px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder:text-blue-200 focus:outline-none focus:border-white/50 transition-colors"
                required
              />
              <button
                type="submit"
                className="px-6 py-3 bg-white text-blue-950 font-bold rounded-lg hover:bg-blue-100 transition-colors transform hover:scale-105"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>
            {isSubscribed && (
              <p className="text-green-300 mt-3 text-sm">Thanks for subscribing!</p>
            )}
          </div>
        </div>

        {/* Contact Information */}
        <div className="mt-12 pt-12 border-t border-blue-800">
          <div className="grid md:grid-cols-3 gap-8">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 bg-white/10 rounded-lg flex items-center justify-center flex-shrink-0">
                <Phone className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-sm text-blue-200 mb-1 font-semibold">Call Us</p>
                <a href="tel:+1234567890" className="text-white font-semibold hover:text-blue-200 transition-colors">
                  +1 (234) 567-890
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-12 h-12 bg-white/10 rounded-lg flex items-center justify-center flex-shrink-0">
                <Mail className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-sm text-blue-200 mb-1 font-semibold">Email Us</p>
                <a href="mailto:support@woofy.com" className="text-white font-semibold hover:text-blue-200 transition-colors">
                  support@woofy.com
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-12 h-12 bg-white/10 rounded-lg flex items-center justify-center flex-shrink-0">
                <MapPin className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-sm text-blue-200 mb-1 font-semibold">Visit Us</p>
                <p className="text-white font-semibold">
                  123 Pet Care St, San Francisco, CA 94102
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Trust Badges */}
        <div className="mt-12 pt-12 border-t border-blue-800">
          <div className="grid md:grid-cols-3 gap-6">
            {trustBadges.map((badge, index) => (
              <div key={index} className="flex items-center gap-3 text-blue-100">
                <badge.icon className="w-8 h-8 text-white flex-shrink-0" />
                <span className="font-semibold">{badge.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="bg-blue-900 border-t border-blue-800">
        <div className="container mx-auto px-4 py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-blue-100 text-sm text-center md:text-left">
              © {new Date().getFullYear()} WOOFY. All rights reserved. Made with{" "}
              <Heart className="w-4 h-4 inline text-red-400 fill-red-400" /> for dogs everywhere.
            </p>
            <div className="flex items-center gap-6">
              <Link href="/sitemap" className="text-blue-100 hover:text-white text-sm transition-colors font-medium">
                Sitemap
              </Link>
              <Link href="/accessibility" className="text-blue-100 hover:text-white text-sm transition-colors font-medium">
                Accessibility
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
