"use client";

import Link from "next/link";
import {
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
} from "lucide-react";

const modules = [
  { icon: LayoutDashboard, label: "Dashboard",       href: "/traffic/dashboard",       desc: "Overview of junctions, alerts and vehicle counts" },
  { icon: Video,           label: "Live Monitor",     href: "/traffic/live-monitor",     desc: "Real-time camera feeds and traffic flow" },
  { icon: ImagePlus,       label: "Image Detection",  href: "/traffic/image-detection",  desc: "AI-powered vehicle and violation detection" },
  { icon: Lightbulb,       label: "Traffic Lights",   href: "/traffic/traffic-lights",   desc: "Manage signal phases and timing" },
  { icon: GitBranch,       label: "Junctions",        href: "/traffic/junctions",        desc: "Configure and monitor road junctions" },
  { icon: LinkIcon,        label: "Connections",      href: "/traffic/connections",       desc: "Junction-to-junction connectivity" },
  { icon: Gamepad2,        label: "Simulation",       href: "/traffic/simulation",       desc: "Simulate traffic scenarios and test changes" },
  { icon: BarChart3,       label: "Analytics",        href: "/traffic/analytics",        desc: "Historical data, trends and reports" },
  { icon: BrainCircuit,    label: "Predictions",      href: "/traffic/predictions",      desc: "AI-driven traffic flow predictions" },
  { icon: AlertTriangle,   label: "Alerts",           href: "/traffic/alerts",           desc: "Active alerts and incident management" },
  { icon: Map,             label: "Map",              href: "/traffic/map",              desc: "Geographic view of all junctions" },
  { icon: Settings,        label: "Settings",         href: "/traffic/settings",         desc: "System configuration and preferences" },
];

export default function TrafficPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#f0f4f8]">Smart Traffic Management</h1>
        <p className="text-[#94a3b8] text-sm mt-1">Select a module to get started</p>
      </div>

      {/* Module Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {modules.map((m) => {
          const Icon = m.icon;
          return (
            <Link
              key={m.href}
              href={m.href}
              className="group bg-[#0f1d32] border border-[#1e3a5f] rounded-xl p-5 hover:border-[#0ea5e9]/50 hover:bg-[#132743] transition-all duration-200"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-[#0ea5e9]/10 flex items-center justify-center group-hover:bg-[#0ea5e9]/20 transition-colors">
                  <Icon className="w-5 h-5 text-[#0ea5e9]" />
                </div>
                <h3 className="text-sm font-semibold text-[#f0f4f8] group-hover:text-[#0ea5e9] transition-colors">
                  {m.label}
                </h3>
              </div>
              <p className="text-xs text-[#94a3b8] leading-relaxed">{m.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
