"use client";

import React, { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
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
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>("");
  const [alertCount, setAlertCount] = useState(0);
  const [authChecked, setAuthChecked] = useState(false);

  // Auth guard — require admin login
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token || !userData) {
      router.push('/login');
      return;
    }
    try {
      const user = JSON.parse(userData);
      if (user.role !== 'admin') {
        router.push('/login');
        return;
      }
      setAuthChecked(true);
    } catch {
      router.push('/login');
    }
  }, [router]);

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
    { icon: LayoutDashboard, label: "Dashboard", href: "/traffic/dashboard" },
    { icon: Video, label: "Live Monitor", href: "/traffic/live-monitor" },
    { icon: ImagePlus, label: "Image Detection", href: "/traffic/image-detection" },
    { icon: Lightbulb, label: "Traffic Lights", href: "/traffic/traffic-lights" },
    { icon: GitBranch, label: "Junctions", href: "/traffic/junctions" },
    { icon: LinkIcon, label: "Connections", href: "/traffic/connections" },
    { icon: Gamepad2, label: "Simulation", href: "/traffic/simulation" },
    { icon: BarChart3, label: "Analytics", href: "/traffic/analytics" },
    { icon: BrainCircuit, label: "Predictions", href: "/traffic/predictions" },
    { icon: AlertTriangle, label: "Alerts", href: "/traffic/alerts" },
    { icon: Map, label: "Map", href: "/traffic/map" },
    { icon: Settings, label: "Settings", href: "/traffic/settings" },
  ];

  const isActive = (href: string) => pathname === href;

  if (!authChecked) {
    return (
      <div className="flex h-screen bg-[#0a1628] items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#0ea5e9]"></div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#0a1628]">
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
        {/* Logo / Brand */}
        <div className="h-16 flex items-center justify-center border-b border-[#1e3a5f]">
          {sidebarOpen ? (
            <div className="flex items-center gap-2 px-4">
              <Lightbulb className="w-6 h-6 text-[#0ea5e9]" />
              <span className="text-sm font-bold text-[#f0f4f8] whitespace-nowrap">
                Smart Traffic
              </span>
            </div>
          ) : (
            <Lightbulb className="w-5 h-5 text-[#0ea5e9]" />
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
                className={`flex items-center gap-4 px-4 py-3 mx-2 rounded-lg transition-all duration-200 group ${
                  active
                    ? "bg-[#0ea5e9]/10 border-l-4 border-[#0ea5e9]"
                    : "hover:bg-[#1a3a5c] border-l-4 border-transparent"
                }`}
                title={!sidebarOpen ? item.label : ""}
              >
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
        <header className="h-16 bg-gradient-to-r from-[#001f3f] to-[#0a2540] border-b border-[#1e3a5f] flex items-center justify-between px-6 sticky top-0 z-20">
          <div className="flex items-center gap-4">
            <button
              onClick={toggleSidebar}
              className="p-2 hover:bg-[#1e3a5f] rounded-lg transition-colors"
              title="Toggle sidebar"
            >
              <Menu className="w-5 h-5 text-[#94a3b8]" />
            </button>
            <h1 className="text-lg font-bold text-[#f0f4f8] flex items-center gap-2">
              <span>🚦 Smart Traffic Management System</span>
            </h1>
          </div>

          <div className="flex items-center gap-5">
            {/* Module Switcher */}
            <div className="flex items-center gap-1 border-r border-[#1e3a5f] pr-4">
              <Link
                href="/en/ai-chatbot"
                className="px-2.5 py-1.5 text-xs text-[#94a3b8] hover:text-white hover:bg-[#1e3a5f] rounded-lg transition-all"
                title="AI Chatbot"
              >
                🤖
              </Link>
              <Link
                href="/police-entry"
                className="px-2.5 py-1.5 text-xs text-[#94a3b8] hover:text-white hover:bg-[#1e3a5f] rounded-lg transition-all"
                title="Police Entry"
              >
                🎙️
              </Link>
            </div>

            {/* Clock */}
            <div className="flex items-center gap-2 text-[#94a3b8]">
              <Clock className="w-4 h-4" />
              <span className="text-sm font-mono">{currentTime}</span>
            </div>

            {/* Alert Badge */}
            <Link
              href="/traffic/alerts"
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
              href="/traffic/settings"
              className="p-2 hover:bg-[#1e3a5f] rounded-lg transition-colors"
            >
              <Settings className="w-5 h-5 text-[#94a3b8] hover:text-[#0ea5e9]" />
            </Link>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-6 bg-[#0a1628]">
          {children}
        </main>
      </div>
    </div>
  );
}
