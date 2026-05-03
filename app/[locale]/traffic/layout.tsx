"use client";

import React, { useState, useEffect, useMemo } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Menu,
  LayoutDashboard,
  Video,
  ImagePlus,
  Lightbulb,
  GitBranch,
  Link as LinkIcon,
  Gamepad2,
  BarChart3,
  BrainCircuit,
  AlertTriangle,
  Map,
  Settings,
  Clock,
  Bell,
} from "lucide-react";

export default function TrafficLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const locale = pathname?.split("/")[1] || "en";
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>("");
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    // Load sidebar state from localStorage
    const stored = localStorage.getItem("trafficSidebarOpen");
    if (stored !== null) {
      setSidebarOpen(JSON.parse(stored));
    }

    // Check if mobile
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    handleResize();
    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    // Clock update
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("en-US", { hour12: true, hour: "2-digit", minute: "2-digit" })
      );
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    // Fetch active alerts count
    const fetchAlerts = async () => {
      try {
        const res = await fetch("/api/traffic/alerts?status=ACTIVE");
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setAlertCount(data.data.length);
        }
      } catch (error) {
        console.error("Failed to fetch alerts:", error);
      }
    };

    fetchAlerts();
    const interval = setInterval(fetchAlerts, 30000); // Every 30 seconds

    return () => clearInterval(interval);
  }, []);

  const toggleSidebar = () => {
    const newState = !sidebarOpen;
    setSidebarOpen(newState);
    localStorage.setItem("trafficSidebarOpen", JSON.stringify(newState));
  };

  const menuItems = [
    { icon: LayoutDashboard, label: "Dashboard", href: `/${locale}/traffic/dashboard` },
    { icon: Video, label: "Live Monitor", href: `/${locale}/traffic/live-monitor` },
    { icon: ImagePlus, label: "Image Detection", href: `/${locale}/traffic/image-detection` },
    { icon: Lightbulb, label: "Traffic Lights", href: `/${locale}/traffic/traffic-lights` },
    { icon: GitBranch, label: "Junctions", href: `/${locale}/traffic/junctions` },
    { icon: LinkIcon, label: "Connections", href: `/${locale}/traffic/connections` },
    { icon: Gamepad2, label: "Simulation", href: `/${locale}/traffic/simulation` },
    { icon: BarChart3, label: "Analytics", href: `/${locale}/traffic/analytics` },
    { icon: BrainCircuit, label: "Predictions", href: `/${locale}/traffic/predictions` },
    { icon: AlertTriangle, label: "Alerts", href: `/${locale}/traffic/alerts` },
    { icon: Map, label: "Map", href: `/${locale}/traffic/map` },
    { icon: Settings, label: "Settings", href: `/${locale}/traffic/settings` },
  ];

  const normalizedPath = pathname || "";

  const isActive = (href: string) => normalizedPath === href || normalizedPath.startsWith(`${href}/`);

  const activeItem = menuItems.find((item) => isActive(item.href));

  return (
    <div className="traffic-theme flex h-screen bg-[#0a1628] relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 opacity-50">
        <div className="absolute -top-40 -right-24 w-[28rem] h-[28rem] rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="absolute -bottom-52 -left-20 w-[30rem] h-[30rem] rounded-full bg-blue-700/20 blur-3xl" />
      </div>

      {/* Overlay for mobile */}
      {isMobile && sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:relative z-40 h-screen bg-gradient-to-b from-[#001f3f] to-[#0a1628] border-r border-[#1e3a5f] transition-all duration-300 ${
          sidebarOpen ? "w-64" : "w-16"
        } ${isMobile && !sidebarOpen ? "-translate-x-full" : ""}`}
      >
        <div className="h-16 flex items-center justify-center border-b border-[#1e3a5f]">
          {sidebarOpen ? (
            <div className="flex items-center gap-3 px-4">
              <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center overflow-hidden">
                <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
              </div>
              <span className="text-sm font-bold text-[#f0f4f8] whitespace-nowrap">
                Smart Traffic
              </span>
            </div>
          ) : (
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center overflow-hidden">
              <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
            </div>
          )}
        </div>

        {/* Menu Items */}
        <nav className="flex-1 overflow-y-auto py-4">
          {menuItems.map((item) => {
            const IconComponent = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-4 px-4 py-3 mx-2 rounded-lg transition-all duration-200 group ${
                  active
                    ? "bg-gradient-to-r from-[#0ea5e9]/20 to-[#0ea5e9]/5 border-l-4 border-[#22d3ee] shadow-[0_0_25px_rgba(14,165,233,0.18)]"
                    : "hover:bg-[#1a3a5c] border-l-4 border-transparent"
                }`}
                title={!sidebarOpen ? item.label : ""}
              >
                {active && <span className="absolute right-3 w-2 h-2 rounded-full bg-[#22d3ee] animate-pulse" />}
                <IconComponent
                  className={`w-5 h-5 flex-shrink-0 transition-colors ${
                    active ? "text-[#0ea5e9]" : "text-[#94a3b8] group-hover:text-[#0ea5e9]"
                  }`}
                />
                {sidebarOpen && (
                  <span
                    className={`text-sm font-medium transition-colors ${
                      active ? "text-[#0ea5e9]" : "text-[#94a3b8]"
                    }`}
                  >
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Top Header — Same color as sidebar */}
        <header className="h-16 bg-gradient-to-r from-[#001f3f] to-[#0a2540] border-b border-[#1e3a5f] flex items-center justify-between px-4 md:px-6 sticky top-0 z-50 shadow-lg shadow-black/30">
          <div className="flex items-center gap-2 md:gap-4 min-w-0 flex-1">
            <button
              onClick={toggleSidebar}
              className="p-2 hover:bg-[#1e3a5f] rounded-lg transition-colors flex-shrink-0"
              title="Toggle sidebar"
            >
              <Menu className="w-5 h-5 text-[#94a3b8]" />
            </button>
            <h1 className="text-sm md:text-lg font-bold text-[#f0f4f8] flex items-center gap-2 truncate">
              <span className="hidden sm:inline">🚦 Smart Traffic Management System</span>
              <span className="sm:hidden">🚦 Traffic</span>
            </h1>
            {activeItem && (
              <span className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-400/30 bg-cyan-500/10 text-cyan-200 text-xs font-semibold flex-shrink-0">
                <span className="w-2 h-2 rounded-full bg-cyan-300 animate-pulse" />
                {activeItem.label}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 md:gap-5 flex-shrink-0">
            {/* Module Switcher */}
            

            {/* Clock */}
            <div className="hidden sm:flex items-center gap-2 text-[#94a3b8]">
              <Clock className="w-4 h-4" />
              <span className="text-sm font-mono">{currentTime}</span>
            </div>

            {/* Alert Badge */}
            <Link
              href={`/${locale}/traffic/alerts`}
              className="relative p-2 hover:bg-[#1e3a5f] rounded-lg transition-colors"
            >
              <Bell className="w-5 h-5 text-[#94a3b8] hover:text-[#0ea5e9]" />
              {alertCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
                  {alertCount}
                </span>
              )}
            </Link>

            {/* Settings */}
            <Link
              href={`/${locale}/traffic/settings`}
              className="p-2 hover:bg-[#1e3a5f] rounded-lg transition-colors"
            >
              <Settings className="w-5 h-5 text-[#94a3b8] hover:text-[#0ea5e9]" />
            </Link>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto bg-transparent">
          <div className="traffic-fade-in traffic-stagger min-h-full p-4 md:p-6 lg:p-8 max-w-full">
            {children}
          </div>
        </main>
      </div>

      <style jsx global>{`
        @keyframes trafficFadeUp {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .traffic-fade-in {
          animation: trafficFadeUp 360ms ease-out;
        }

        .traffic-stagger > * {
          animation: trafficFadeUp 420ms ease-out;
        }

        @keyframes trafficSoftPulse {
          0%,
          100% {
            opacity: 0.45;
          }
          50% {
            opacity: 0.85;
          }
        }

        @keyframes trafficCardIn {
          from {
            opacity: 0;
            transform: translateY(10px) scale(0.995);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .traffic-theme main {
          background-image:
            radial-gradient(circle at 10% 5%, rgba(14, 165, 233, 0.08), transparent 42%),
            radial-gradient(circle at 85% 90%, rgba(56, 189, 248, 0.06), transparent 40%);
        }

        .traffic-theme main::before {
          content: "";
          position: fixed;
          inset: 0;
          pointer-events: none;
          background:
            linear-gradient(90deg, transparent 0%, rgba(34, 211, 238, 0.04) 45%, transparent 100%);
          animation: trafficSoftPulse 7s ease-in-out infinite;
          z-index: 0;
        }

        .traffic-theme main > * {
          position: relative;
          z-index: 1;
        }

        .traffic-theme main .rounded-xl,
        .traffic-theme main .rounded-2xl {
          animation: trafficCardIn 360ms ease-out;
        }

        .traffic-theme a,
        .traffic-theme button {
          transition: transform 220ms ease, box-shadow 220ms ease, border-color 220ms ease;
        }

        .traffic-theme .rounded-xl.border:hover,
        .traffic-theme .rounded-2xl.border:hover {
          border-color: rgba(34, 211, 238, 0.45);
        }

        .traffic-theme .overflow-y-auto::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }

        .traffic-theme .overflow-y-auto::-webkit-scrollbar-track {
          background: rgba(15, 40, 71, 0.45);
        }

        .traffic-theme .overflow-y-auto::-webkit-scrollbar-thumb {
          background: rgba(14, 165, 233, 0.45);
          border-radius: 9999px;
        }

        @media (prefers-reduced-motion: reduce) {
          .traffic-fade-in,
          .traffic-stagger > *,
          .traffic-theme main::before,
          .traffic-theme main .rounded-xl,
          .traffic-theme main .rounded-2xl {
            animation: none;
          }

          .traffic-theme a,
          .traffic-theme button {
            transition: none;
          }
        }
      `}</style>
    </div>
  );
}
