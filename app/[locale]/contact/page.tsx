'use client';

import Link from 'next/link';
import { useState } from 'react';

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', category: '', subject: '', message: '' });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await new Promise((r) => setTimeout(r, 1200));
    setLoading(false);
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-white overflow-hidden">

      {/* ── NAV ──────────────────────────────────────────────────────────────── */}
      <nav className="fixed top-0 inset-x-0 z-50 bg-blue-950/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center space-x-3">
              <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center overflow-hidden">
                <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
              </div>
              <div>
                <span className="text-white font-black text-lg leading-none">ATPMS</span>
                <p className="text-blue-300/60 text-[10px] leading-none mt-0.5 hidden sm:block">Sri Lanka Traffic Police</p>
              </div>
            </Link>
            <div className="hidden lg:flex items-center space-x-8">
              {[{ label: 'Home', href: '/' }, { label: 'AI Chatbot', href: '/en/ai-chatbot' }, { label: 'About', href: '/about' }, { label: 'Contact', href: '/contact' }].map((item) => (
                <Link key={item.label} href={item.href} className={`text-sm font-medium transition-colors ${item.href === '/contact' ? 'text-white' : 'text-blue-200/70 hover:text-white'}`}>
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="flex items-center space-x-3">
              <Link href="/login" className="hidden sm:inline-flex items-center px-4 py-2 text-blue-200 text-sm font-semibold hover:text-white transition-colors">Sign In</Link>
              <Link href="/signup" className="inline-flex items-center px-5 py-2 bg-white text-blue-950 text-sm font-bold rounded-lg hover:bg-blue-100 transition-colors">Register</Link>
            </div>
          </div>
        </div>
      </nav>

      {/* ── HERO ─────────────────────────────────────────────────────────────── */}
      <section className="relative pt-16 pb-20 bg-blue-950 overflow-hidden">
        <div className="absolute inset-0 opacity-[0.06]">
          <svg className="w-full h-full"><defs><pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.5"/></pattern></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>
        </div>
        <div className="absolute top-20 right-20 w-[400px] h-[400px] bg-blue-600/15 rounded-full blur-[100px]"></div>
        <div className="absolute bottom-0 left-20 w-[300px] h-[300px] bg-blue-400/10 rounded-full blur-[80px]"></div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20">
          <div className="max-w-3xl">
            <span className="inline-block text-blue-300 text-xs font-bold uppercase tracking-widest mb-4">Get in Touch</span>
            <h1 className="text-5xl sm:text-6xl font-black text-white leading-tight mb-5">
              Contact
              <span className="block text-blue-300">ATPMS Support</span>
            </h1>
            <p className="text-blue-100/60 text-lg leading-relaxed max-w-xl">
              Reach the Sri Lanka Traffic Police digital services team. We&apos;re available to assist citizens, officers, lawyers, and court staff with platform related enquiries.
            </p>
          </div>
        </div>

        {/* wave */}
        <div className="absolute bottom-0 inset-x-0">
          <svg viewBox="0 0 1440 50" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
            <path d="M0 50L1440 50L1440 25C1200 50 960 0 720 25C480 50 240 0 0 25L0 50Z" fill="white"/>
          </svg>
        </div>
      </section>

      {/* ── EMERGENCY BANNER ─────────────────────────────────────────────────── */}
      <section className="py-5 px-4 sm:px-6 lg:px-8 bg-red-600">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <p className="text-white font-semibold text-sm">
              <span className="font-black">Emergency?</span> For road accidents, hit and run, or immediate police assistance call immediately.
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <a href="tel:119" className="flex items-center space-x-2 bg-white text-red-600 font-black text-lg px-5 py-2 rounded-xl hover:bg-red-50 transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
              <span>119</span>
            </a>
            <a href="tel:011-2691111" className="text-white/80 text-sm font-medium hover:text-white transition-colors">
              Police HQ: 011-269-1111
            </a>
          </div>
        </div>
      </section>

      {/* ── QUICK CONTACT CHANNELS ───────────────────────────────────────────── */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                ),
                label: 'Hotline',
                value: '1955',
                sub: 'Traffic Police Hotline',
                detail: 'Mon – Fri · 8:00 AM – 8:00 PM',
                bg: 'bg-blue-950',
                text: 'text-white',
                sub2: 'text-blue-200/60',
                href: 'tel:1955',
              },
              {
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                ),
                label: 'Email',
                value: 'support@atpms.gov.lk',
                sub: 'General & Platform Enquiries',
                detail: 'Response within 2 working days',
                bg: 'bg-blue-100',
                text: 'text-blue-950',
                sub2: 'text-blue-800/55',
                href: 'mailto:support@atpms.gov.lk',
              },
              {
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                ),
                label: 'Headquarters',
                value: 'No. 400, Deans Rd',
                sub: 'Colombo 10, Sri Lanka',
                detail: 'Traffic Police Headquarters',
                bg: 'bg-blue-950',
                text: 'text-white',
                sub2: 'text-blue-200/60',
                href: 'https://maps.google.com/?q=Sri+Lanka+Police+Headquarters',
              },
              {
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                ),
                label: 'Live Chat',
                value: 'Chat Now',
                sub: 'Platform Support Chat',
                detail: 'Available during office hours',
                bg: 'bg-blue-200/50',
                text: 'text-blue-950',
                sub2: 'text-blue-800/55',
                href: '#contact-form',
              },
            ].map((ch) => (
              <a key={ch.label} href={ch.href} className={`${ch.bg} rounded-3xl p-6 flex flex-col justify-between group hover:-translate-y-1 transition-all duration-300`}>
                <div className="w-11 h-11 bg-white/15 rounded-2xl flex items-center justify-center mb-4">
                  <svg className={`w-5 h-5 ${ch.text}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {ch.icon}
                  </svg>
                </div>
                <div>
                  <p className={`text-[10px] font-bold uppercase tracking-widest ${ch.sub2} mb-1`}>{ch.label}</p>
                  <p className={`font-black text-lg ${ch.text} leading-tight`}>{ch.value}</p>
                  <p className={`text-sm ${ch.sub2} mt-1`}>{ch.sub}</p>
                  <p className={`text-xs ${ch.sub2} mt-0.5`}>{ch.detail}</p>
                </div>
                <div className={`mt-5 flex items-center space-x-1.5 text-xs font-semibold ${ch.text} opacity-70 group-hover:opacity-100 transition-opacity`}>
                  <span>Get in touch</span>
                  <svg className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ── CONTACT FORM + SIDEBAR ────────────────────────────────────────────── */}
      <section id="contact-form" className="py-20 px-4 sm:px-6 lg:px-8 bg-blue-50">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-5 gap-12">

            {/* ── Form ── */}
            <div className="lg:col-span-3">
              <div className="bg-white rounded-3xl p-8 shadow-sm">
                <h2 className="text-2xl font-black text-blue-950 mb-2">Send us a message</h2>
                <p className="text-blue-800/50 text-sm mb-8">Our digital services team will respond within 2 working days</p>

                {submitted ? (
                  <div className="py-16 flex flex-col items-center text-center">
                    <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-5">
                      <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <h3 className="text-2xl font-black text-blue-950 mb-3">Message Received</h3>
                    <p className="text-blue-800/60 mb-2 max-w-sm">
                      Thank you, <strong>{form.name}</strong>. Your enquiry has been submitted to the ATPMS Support team.
                    </p>
                    <p className="text-blue-800/50 text-sm mb-8">A confirmation has been sent to <strong>{form.email}</strong>. We will respond within 2 working days.</p>
                    <div className="flex gap-4">
                      <button onClick={() => { setSubmitted(false); setForm({ name: '', email: '', phone: '', category: '', subject: '', message: '' }); }}
                        className="px-6 py-3 bg-blue-100 text-blue-950 font-bold rounded-xl hover:bg-blue-200 transition-colors text-sm">
                        Send Another
                      </button>
                      <Link href="/" className="px-6 py-3 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors text-sm">
                        Back to Home
                      </Link>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-blue-950 mb-2 uppercase tracking-wide">Full Name <span className="text-red-500">*</span></label>
                        <input type="text" name="name" required value={form.name} onChange={handleChange} placeholder="Kamal Perera"
                          className="w-full px-4 py-3.5 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/30 focus:border-blue-950 focus:bg-white transition-all outline-none text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-blue-950 mb-2 uppercase tracking-wide">Email Address <span className="text-red-500">*</span></label>
                        <input type="email" name="email" required value={form.email} onChange={handleChange} placeholder="your@email.com"
                          className="w-full px-4 py-3.5 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/30 focus:border-blue-950 focus:bg-white transition-all outline-none text-sm" />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-blue-950 mb-2 uppercase tracking-wide">Phone Number</label>
                        <div className="flex">
                          <span className="inline-flex items-center px-3 bg-blue-100 border-2 border-r-0 border-transparent rounded-l-xl text-blue-950 font-semibold text-xs whitespace-nowrap">+94</span>
                          <input type="tel" name="phone" value={form.phone} onChange={handleChange} placeholder="7X XXX XXXX"
                            className="w-full px-4 py-3.5 bg-blue-50 border-2 border-transparent rounded-r-xl text-blue-950 placeholder-blue-800/30 focus:border-blue-950 focus:bg-white transition-all outline-none text-sm" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-blue-950 mb-2 uppercase tracking-wide">I am a <span className="text-red-500">*</span></label>
                        <select name="category" required value={form.category} onChange={handleChange}
                          className="w-full px-4 py-3.5 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:bg-white transition-all outline-none text-sm">
                          <option value="">Select your role…</option>
                          <option value="citizen">Citizen</option>
                          <option value="police">Police Officer</option>
                          <option value="lawyer">Lawyer</option>
                          <option value="court">Court / Judge Staff</option>
                          <option value="admin">Administrator</option>
                          <option value="media">Media / Press</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-blue-950 mb-2 uppercase tracking-wide">Subject <span className="text-red-500">*</span></label>
                      <select name="subject" required value={form.subject} onChange={handleChange}
                        className="w-full px-4 py-3.5 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:bg-white transition-all outline-none text-sm">
                        <option value="">Select enquiry type…</option>
                        <optgroup label="Citizen Services">
                          <option value="fine-dispute">Fine Dispute / Appeal</option>
                          <option value="payment-issue">Payment Issue</option>
                          <option value="account-access">Account Access Problem</option>
                          <option value="nic-verification">NIC Verification Help</option>
                          <option value="vault-access">Case Vault Access</option>
                        </optgroup>
                        <optgroup label="Professional">
                          <option value="officer-onboarding">Officer Onboarding</option>
                          <option value="lawyer-listing">Lawyer Marketplace Registration</option>
                          <option value="court-integration">Court Module Support</option>
                        </optgroup>
                        <optgroup label="General">
                          <option value="technical">Technical / Platform Issue</option>
                          <option value="privacy">Privacy / Data Request</option>
                          <option value="media-inquiry">Media / Press Inquiry</option>
                          <option value="feedback">General Feedback</option>
                          <option value="other">Other</option>
                        </optgroup>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-blue-950 mb-2 uppercase tracking-wide">Message <span className="text-red-500">*</span></label>
                      <textarea name="message" required value={form.message} onChange={handleChange} rows={5}
                        placeholder="Please describe your enquiry in detail. Include your NIC, fine reference number, or case ID if applicable…"
                        className="w-full px-4 py-3.5 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/30 focus:border-blue-950 focus:bg-white transition-all outline-none text-sm resize-none" />
                      <p className="text-xs text-blue-800/40 mt-1.5">Do not include passwords or sensitive banking details in your message.</p>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800">
                      <strong>Privacy Notice:</strong> Information submitted via this form is processed by the Sri Lanka Traffic Police digital services team and handled in accordance with the Personal Data Protection Act No. 9 of 2022.
                    </div>

                    <button type="submit" disabled={loading}
                      className="w-full py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2">
                      {loading ? (
                        <>
                          <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                          </svg>
                          <span>Submitting…</span>
                        </>
                      ) : (
                        <>
                          <span>Submit Enquiry</span>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                          </svg>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* ── Right sidebar ── */}
            <div className="lg:col-span-2 space-y-5">
              <div className="bg-blue-950 rounded-3xl p-6">
                <div className="flex items-center space-x-3 mb-5">
                  <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center">
                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h3 className="font-bold text-white">Office Hours</h3>
                </div>
                <div className="space-y-3">
                  {[
                    { day: 'Monday – Friday', hours: '8:00 AM – 5:00 PM' },
                    { day: 'Saturday',        hours: '8:00 AM – 1:00 PM' },
                    { day: 'Sunday & Public Holidays', hours: 'Closed' },
                  ].map((h) => (
                    <div key={h.day} className="flex justify-between text-sm">
                      <span className="text-blue-300/60">{h.day}</span>
                      <span className={`font-semibold ${h.hours === 'Closed' ? 'text-red-400' : 'text-white'}`}>{h.hours}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-5 pt-5 border-t border-white/10 flex items-center space-x-2">
                  <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                  <span className="text-green-400 text-xs font-semibold">Platform available 24/7</span>
                </div>
              </div>

              <div className="bg-white rounded-3xl p-6 shadow-sm">
                <h3 className="font-bold text-blue-950 mb-5">Department Contacts</h3>
                <div className="space-y-4">
                  {[
                    { dept: 'Citizen Services',     email: 'citizen@atpms.gov.lk',   phone: '011-269-2000' },
                    { dept: 'Fine Disputes',         email: 'disputes@atpms.gov.lk',  phone: '011-269-2100' },
                    { dept: 'Technical Support',     email: 'tech@atpms.gov.lk',      phone: '011-269-2200' },
                    { dept: 'Legal & Court Module',  email: 'legal@atpms.gov.lk',     phone: '011-269-2300' },
                    { dept: 'Media & Press',         email: 'media@atpms.gov.lk',     phone: '011-269-2400' },
                  ].map((d) => (
                    <div key={d.dept} className="border-b border-blue-100 last:border-0 pb-4 last:pb-0">
                      <p className="font-bold text-blue-950 text-xs mb-1.5">{d.dept}</p>
                      <a href={`mailto:${d.email}`} className="text-blue-700 text-xs hover:underline block">{d.email}</a>
                      <a href={`tel:${d.phone.replace(/-/g, '')}`} className="text-blue-800/50 text-xs hover:text-blue-950 transition-colors">{d.phone}</a>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-blue-100 rounded-3xl p-6">
                <h3 className="font-bold text-blue-950 mb-4">Response Time</h3>
                <div className="space-y-3">
                  {[
                    { type: 'Critical / Emergency', sla: '2 hours',        color: 'bg-red-500' },
                    { type: 'Fine Disputes',         sla: '3 working days', color: 'bg-amber-500' },
                    { type: 'General Enquiries',     sla: '2 working days', color: 'bg-blue-500' },
                    { type: 'Media / Press',         sla: '5 working days', color: 'bg-blue-300' },
                  ].map((s) => (
                    <div key={s.type} className="flex items-center justify-between">
                      <div className="flex items-center space-x-2.5">
                        <div className={`w-2 h-2 ${s.color} rounded-full flex-shrink-0`}></div>
                        <span className="text-blue-950 text-xs">{s.type}</span>
                      </div>
                      <span className="font-bold text-blue-950 text-xs">{s.sla}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── REGIONAL OFFICES ─────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <span className="inline-block text-blue-950 font-bold text-xs uppercase tracking-widest mb-3">Across Sri Lanka</span>
            <h2 className="text-4xl font-black text-blue-950">Regional offices</h2>
            <p className="text-blue-800/50 mt-3 text-sm">Walk in support and in person assistance at ATPMS centres island wide</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { city: 'Colombo', type: 'National Headquarters', address: 'No. 400, Deans Road, Colombo 10', phone: '011-269-1111', email: 'colombo@atpms.gov.lk', hours: 'Mon–Fri 8AM–5PM', badge: 'HQ', bg: 'bg-blue-950' },
              { city: 'Kandy',   type: 'Central Province Hub',  address: 'No. 72, Peradeniya Road, Kandy',  phone: '081-222-3456', email: 'kandy@atpms.gov.lk',   hours: 'Mon–Fri 8AM–5PM', badge: 'CP', bg: 'bg-blue-100' },
              { city: 'Galle',   type: 'Southern Province Hub', address: 'No. 15, Wakwella Road, Galle',   phone: '091-222-7890', email: 'galle@atpms.gov.lk',   hours: 'Mon–Fri 8AM–5PM', badge: 'SP', bg: 'bg-blue-100' },
              { city: 'Jaffna',  type: 'Northern Province Hub', address: 'No. 34, Nallur Road, Jaffna',    phone: '021-222-5678', email: 'jaffna@atpms.gov.lk',  hours: 'Mon–Fri 8AM–5PM', badge: 'NP', bg: 'bg-blue-100' },
              { city: 'Kurunegala', type: 'North-Western Hub',  address: 'No. 57, Colombo Road, Kurunegala', phone: '037-222-3344', email: 'kurunegala@atpms.gov.lk', hours: 'Mon–Fri 8AM–5PM', badge: 'NW', bg: 'bg-blue-100' },
              { city: 'Batticaloa', type: 'Eastern Province Hub', address: 'No. 10, Bar Road, Batticaloa', phone: '065-222-1122', email: 'batticaloa@atpms.gov.lk', hours: 'Mon–Fri 8AM–5PM', badge: 'EP', bg: 'bg-blue-100' },
            ].map((office) => (
              <div key={office.city} className={`${office.bg} rounded-2xl p-6 hover:-translate-y-1 transition-all duration-300`}>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className={`font-bold text-lg ${office.bg === 'bg-blue-950' ? 'text-white' : 'text-blue-950'}`}>{office.city}</h3>
                    <p className={`text-xs mt-0.5 ${office.bg === 'bg-blue-950' ? 'text-blue-300/60' : 'text-blue-800/50'}`}>{office.type}</p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${office.bg === 'bg-blue-950' ? 'bg-white/15 text-white' : 'bg-blue-950 text-white'}`}>{office.badge}</span>
                </div>
                <div className={`space-y-2 text-xs ${office.bg === 'bg-blue-950' ? 'text-blue-200/60' : 'text-blue-800/60'}`}>
                  <div className="flex items-start space-x-2">
                    <svg className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    <span>{office.address}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                    <a href={`tel:${office.phone}`} className="hover:underline">{office.phone}</a>
                  </div>
                  <div className="flex items-center space-x-2">
                    <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                    <a href={`mailto:${office.email}`} className="hover:underline">{office.email}</a>
                  </div>
                  <div className="flex items-center space-x-2">
                    <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    <span>{office.hours}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────────────── */}
      <section id="faq" className="py-20 px-4 sm:px-6 lg:px-8 bg-blue-950 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-blue-700/15 rounded-full blur-[100px]"></div>
          <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-blue-500/10 rounded-full blur-[80px]"></div>
        </div>
        <div className="max-w-4xl mx-auto relative z-10">
          <div className="text-center mb-14">
            <span className="inline-block text-blue-300 font-bold text-xs uppercase tracking-widest mb-3">FAQ</span>
            <h2 className="text-4xl font-black text-white">Frequently asked questions</h2>
            <p className="text-blue-200/50 mt-3 text-sm">Before submitting an enquiry, check if your question is answered below</p>
          </div>

          <div className="space-y-4">
            {[
              {
                q: 'How do I dispute a traffic fine issued to me?',
                a: 'Log in to your citizen dashboard, open the relevant case vault, and submit a dispute request with your supporting evidence. Alternatively, contact our Fine Disputes department at disputes@atpms.gov.lk or visit your nearest regional office with your NIC and fine reference number.',
              },
              {
                q: 'My NIC verification failed during registration. What do I do?',
                a: 'Ensure your NIC card is well lit, flat, and the number is clearly in focus. The camera must capture the entire front side of the card. If problems persist, contact citizen@atpms.gov.lk with your full name and the NIC number you are attempting to register.',
              },
              {
                q: 'I am a lawyer. how do I get listed on the Marketplace?',
                a: 'Lawyer registrations are approved by an ATPMS administrator. Email legal@atpms.gov.lk with your Bar Council registration number, specialisation, and contact details. An admin will verify and create your account within 5 working days.',
              },
              {
                q: 'How do I pay a fine if I cannot access the portal?',
                a: 'You can pay in person at any regional ATPMS office, Integrated Payment Gateway or at designated Bank of Ceylon/Peoples Bank counters island wide using your fine reference number and NIC. Bring a printed or digital copy of your fine notice.',
              },
              {
                q: 'I am an officer and cannot log in to the Police portal. Who do I contact?',
                a: 'Contact your station OIC or the ATPMS Technical Support team at tech@atpms.gov.lk or 011-269-2200. Do not share your login credentials with anyone, including support staff.we will never ask for your password.',
              },
              {
                q: 'How do I request my personal data held by ATPMS?',
                a: 'Under the Personal Data Protection Act No. 9 of 2022, you may submit a Subject Access Request by emailing privacy@atpms.gov.lk with a copy of your NIC and a written request. We will respond within 30 days.',
              },
            ].map((faq, i) => (
              <details key={i} className="group bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                <summary className="flex items-center justify-between p-5 cursor-pointer list-none hover:bg-white/5 transition-colors">
                  <span className="font-semibold text-white text-sm pr-4">{faq.q}</span>
                  <div className="w-7 h-7 bg-white/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-white transition-transform group-open:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </summary>
                <div className="px-5 pb-5 border-t border-white/8">
                  <p className="text-blue-200/60 text-sm leading-relaxed pt-4">{faq.a}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── BOTTOM CTA ───────────────────────────────────────────────────────── */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-black text-blue-950 mb-4">Still need help?</h2>
          <p className="text-blue-800/60 mb-8 max-w-lg mx-auto">
            Our support team is here to assist. Use the form above or call our hotline during office hours.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <a href="#contact-form" className="inline-flex items-center justify-center px-8 py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
              Submit Enquiry Form
            </a>
            <a href="tel:1955" className="inline-flex items-center justify-center px-8 py-4 border-2 border-blue-950 text-blue-950 font-bold rounded-xl hover:bg-blue-950 hover:text-white transition-colors">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
              Call Hotline: 1955
            </a>
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────────────── */}
      <footer className="bg-blue-950 border-t border-white/8 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center overflow-hidden">
              <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
            </div>
            <span className="text-white font-bold">ATPMS</span>
          </div>
          <div className="flex flex-wrap justify-center gap-6">
            {[{ l: 'Home', h: '/' }, { l: 'About', h: '/about' }, { l: 'Contact', h: '/contact' }, { l: 'Login', h: '/login' }, { l: 'Register', h: '/signup' }].map((item) => (
              <Link key={item.l} href={item.h} className="text-blue-300/50 hover:text-white text-xs transition-colors">{item.l}</Link>
            ))}
          </div>
          <p className="text-blue-300/30 text-xs">© 2026 ATPMS · Sri Lanka Traffic Police</p>
        </div>
      </footer>

    </div>
  );
}
