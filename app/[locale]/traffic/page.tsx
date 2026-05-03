"use client";

import Link from "next/link";
import { useMemo } from "react";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  LayoutDashboard,
  Link as LinkIcon,
  BrainCircuit,
  Waves,
  PlayCircle,
  Radar,
  Sparkles,
} from "lucide-react";

export default function TrafficPage() {
  const pathname = usePathname();
  const locale = useMemo(() => pathname?.split("/")[1] || "en", [pathname]);

  const quickLinks = [
    {
      title: "Command Dashboard",
      href: `/${locale}/traffic/dashboard`,
      icon: <LayoutDashboard className="w-5 h-5 text-cyan-300" />,
    },
    {
      title: "Network Topology",
      href: `/${locale}/traffic/connections`,
      icon: <LinkIcon className="w-5 h-5 text-emerald-300" />,
    },
    {
      title: "AI Predictions",
      href: `/${locale}/traffic/predictions`,
      icon: <BrainCircuit className="w-5 h-5 text-orange-300" />,
    },
  ];

  const particles = Array.from({ length: 16 }, (_, i) => i);

  const usageSteps = [
    {
      title: "Start From Dashboard",
      detail: "Check live status, active alerts, and current network pressure.",
      icon: <PlayCircle className="w-4 h-4 text-cyan-300" />,
    },
    {
      title: "Inspect Network",
      detail: "Open topology view and identify saturated links and bottlenecks.",
      icon: <Radar className="w-4 h-4 text-emerald-300" />,
    },
    {
      title: "Apply AI Decisions",
      detail: "Use predictions and corridor timing to optimize junction behavior.",
      icon: <Sparkles className="w-4 h-4 text-orange-300" />,
    },
  ];

  return (
    <div className="space-y-6 traffic-home">
      <section className="relative overflow-hidden rounded-2xl border border-[#1e3a5f] bg-gradient-to-br from-[#0f2847]/90 via-[#12335c]/80 to-[#0a1628] p-7 md:p-9 hero-shell">
        <div className="pointer-events-none absolute inset-0">
          {particles.map((i) => (
            <span
              key={i}
              className="traffic-particle"
              style={{
                left: `${6 + (i * 6) % 88}%`,
                top: `${10 + ((i * 13) % 70)}%`,
                animationDelay: `${i * 0.35}s`,
                animationDuration: `${5 + (i % 4)}s`,
              }}
            />
          ))}
        </div>
        <div className="pointer-events-none absolute -top-24 -right-20 h-60 w-60 rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-blue-700/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-y-0 right-1/4 w-px bg-gradient-to-b from-transparent via-cyan-300/40 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-10 w-px bg-gradient-to-b from-transparent via-cyan-200/20 to-transparent" />

        <div className="pointer-events-none absolute right-8 top-8 hidden md:block">
          <div className="orbit-ring">
            <span className="orbit-dot" />
          </div>
        </div>

        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-200">
            <Waves className="h-3.5 w-3.5" />
            Smart Traffic Orchestration
          </div>

          <h1 className="mt-4 text-3xl md:text-5xl font-extrabold leading-tight text-[#f0f4f8]">
            Real-Time Network Control
            <span className="block bg-gradient-to-r from-cyan-300 to-blue-300 bg-clip-text text-transparent">
              with Predictive Intelligence
            </span>
          </h1>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/${locale}/traffic/dashboard`}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-cyan-400"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={`/${locale}/traffic/connections`}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-5 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-500/20"
            >
              Explore Network
              <LinkIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {quickLinks.map((item, index) => (
          <Link
            key={item.href}
            href={item.href}
            className="group rounded-xl border border-[#1e3a5f] bg-[#0f2847]/80 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400/50 hover:shadow-[0_12px_28px_rgba(14,165,233,0.18)] traffic-card"
            style={{ animationDelay: `${index * 110}ms` }}
          >
            <div className="mb-3 inline-flex rounded-lg border border-white/10 bg-white/5 p-2">
              {item.icon}
            </div>
            <h2 className="text-[#f0f4f8] font-bold text-lg flex items-center justify-between">
              {item.title}
              <ArrowRight className="h-4 w-4 text-cyan-300 opacity-0 transition group-hover:opacity-100" />
            </h2>
            <div className="mt-2 h-[2px] w-16 rounded-full bg-gradient-to-r from-cyan-400/70 to-blue-400/20" />
          </Link>
        ))}
      </section>

      <section className="rounded-2xl border border-[#1e3a5f] bg-gradient-to-br from-[#0f2847]/85 via-[#0d2340]/80 to-[#0a1628] p-5 md:p-6 traffic-card">
        <div className="flex items-center gap-2 text-[#f0f4f8] font-bold text-lg">
          <Sparkles className="w-4 h-4 text-cyan-300" />
          How To Use The System
        </div>
        <p className="mt-2 text-sm text-[#94a3b8]">
          Quick flow to operate the full traffic control suite effectively.
        </p>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          {usageSteps.map((step, i) => (
            <div key={step.title} className="rounded-xl border border-[#1e3a5f] bg-[#0f2847]/70 p-4 transition-all hover:-translate-y-0.5 hover:border-cyan-400/40">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-cyan-500/15 text-cyan-200 text-xs font-bold">
                  {i + 1}
                </span>
                {step.icon}
              </div>
              <h3 className="text-sm font-semibold text-[#f0f4f8]">{step.title}</h3>
              <p className="mt-1 text-xs leading-5 text-[#94a3b8]">{step.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <style jsx>{`
        .hero-shell {
          animation: heroIntro 620ms ease-out;
        }

        .traffic-card {
          animation: cardLiftIn 480ms ease both;
        }

        .traffic-particle {
          position: absolute;
          width: 6px;
          height: 6px;
          border-radius: 999px;
          background: rgba(103, 232, 249, 0.55);
          box-shadow: 0 0 12px rgba(56, 189, 248, 0.35);
          animation-name: floatParticle;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }

        .orbit-ring {
          position: relative;
          width: 160px;
          height: 160px;
          border: 1px solid rgba(103, 232, 249, 0.24);
          border-radius: 999px;
          animation: spinRing 12s linear infinite;
        }

        .orbit-ring::after {
          content: "";
          position: absolute;
          inset: 14px;
          border-radius: 999px;
          border: 1px dashed rgba(34, 211, 238, 0.28);
        }

        .orbit-dot {
          position: absolute;
          top: -4px;
          left: 50%;
          width: 8px;
          height: 8px;
          margin-left: -4px;
          border-radius: 999px;
          background: rgba(103, 232, 249, 0.95);
          box-shadow: 0 0 16px rgba(56, 189, 248, 0.75);
        }

        @keyframes heroIntro {
          0% {
            opacity: 0;
            transform: translateY(16px) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes cardLiftIn {
          0% {
            opacity: 0;
            transform: translateY(12px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes floatParticle {
          0%,
          100% {
            transform: translateY(0) scale(0.95);
            opacity: 0.45;
          }
          50% {
            transform: translateY(-16px) scale(1.15);
            opacity: 0.95;
          }
        }

        @keyframes spinRing {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-shell,
          .traffic-card,
          .traffic-particle,
          .orbit-ring {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}
