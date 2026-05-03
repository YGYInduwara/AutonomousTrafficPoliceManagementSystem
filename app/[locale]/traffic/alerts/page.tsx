"use client";

import { useState, useEffect } from "react";
import { LoadingSpinner } from "../components/LoadingSpinner";
import { AlertBanner } from "../components/AlertBanner";
import { PoliceNotificationModal } from "../components/PoliceNotificationModal";
import { StatsCard } from "../components/StatsCard";
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  Bell,
  BellOff,
  Filter,
  Search,
  MoreVertical,
  MapPin,
  User,
  Calendar
} from "lucide-react";

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [filteredAlerts, setFilteredAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedAlert, setSelectedAlert] = useState<any>(null);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [realTimeStats, setRealTimeStats] = useState<any>({});

  useEffect(() => {
    const fetchAlerts = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/traffic/alerts");
        if (res.ok) {
          const data = await res.json();
          setAlerts(data.data || []);
          setFilteredAlerts(data.data || []);
        }
      } catch (err) {
        console.error("Failed to fetch alerts:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAlerts();
  }, []);

  // Real-time updates
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch("/api/traffic/alerts?status=ACTIVE");
        if (res.ok) {
          const data = await res.json();
          const newAlerts = data.data || [];
          setAlerts(prev => {
            const existingIds = new Set(prev.map(a => a._id));
            const trulyNew = newAlerts.filter((a: any) => !existingIds.has(a._id));
            return [...trulyNew, ...prev];
          });
        }

        // Update stats
        const statsRes = await fetch("/api/traffic/alerts/stats");
        if (statsRes.ok) {
          const statsData = await statsRes.json();
          setRealTimeStats(statsData.data || {});
        }
      } catch (err) {
        console.error("Failed to fetch real-time alerts:", err);
      }
    }, 10000); // Update every 10 seconds

    return () => clearInterval(interval);
  }, []);

  // Filter and search
  useEffect(() => {
    let filtered = alerts;

    // Status filter
    if (filter !== "all") {
      filtered = filtered.filter(alert => alert.status?.toLowerCase() === filter.toLowerCase());
    }

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(alert =>
        alert.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        alert.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        alert.junctionName?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Sort by priority and timestamp
    filtered.sort((a, b) => {
      const priorityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
      const aPriority = priorityOrder[a.priority as keyof typeof priorityOrder] ?? 3;
      const bPriority = priorityOrder[b.priority as keyof typeof priorityOrder] ?? 3;

      if (aPriority !== bPriority) return aPriority - bPriority;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    setFilteredAlerts(filtered);
  }, [alerts, filter, searchTerm]);

  const handleAcknowledgeAlert = async (alertId: string) => {
    try {
      const res = await fetch(`/api/traffic/alerts/${alertId}/acknowledge`, {
        method: "POST",
      });
      if (res.ok) {
        setAlerts(prev => prev.map(alert =>
          alert._id === alertId
            ? { ...alert, status: "ACKNOWLEDGED", acknowledgedAt: new Date(), acknowledgedBy: "Current User" }
            : alert
        ));
      }
    } catch (err) {
      console.error("Failed to acknowledge alert:", err);
    }
  };

  const handleResolveAlert = async (alertId: string) => {
    try {
      const res = await fetch(`/api/traffic/alerts/${alertId}/resolve`, {
        method: "POST",
      });
      if (res.ok) {
        setAlerts(prev => prev.map(alert =>
          alert._id === alertId
            ? { ...alert, status: "RESOLVED", resolvedAt: new Date(), resolvedBy: "Current User" }
            : alert
        ));
      }
    } catch (err) {
      console.error("Failed to resolve alert:", err);
    }
  };

  const handleBulkAction = async (action: "acknowledge" | "resolve") => {
    const selectedIds = filteredAlerts.filter(a => a.selected).map(a => a._id);
    if (selectedIds.length === 0) return;

    try {
      const promises = selectedIds.map(id =>
        action === "acknowledge"
          ? handleAcknowledgeAlert(id)
          : handleResolveAlert(id)
      );
      await Promise.all(promises);
    } catch (err) {
      console.error(`Failed to bulk ${action} alerts:`, err);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority?.toUpperCase()) {
      case "CRITICAL": return "text-red-400 border-red-400";
      case "HIGH": return "text-orange-400 border-orange-400";
      case "MEDIUM": return "text-yellow-400 border-yellow-400";
      case "LOW": return "text-green-400 border-green-400";
      default: return "text-gray-400 border-gray-400";
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner text="Loading alerts..." />
      </div>
    );
  }

  const selectedCount = filteredAlerts.filter(a => a.selected).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[#f0f4f8]">Alerts & Notifications</h1>
          <p className="text-[#94a3b8] mt-2">Monitor and manage system alerts and emergency notifications</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowNotificationModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition-colors"
          >
            <Bell className="w-4 h-4" />
            Send Alert
          </button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Active Alerts"
          value={realTimeStats.active || 0}
          icon={<AlertTriangle className="w-6 h-6" />}
          color="red"
        />
        <StatsCard
          title="Critical Alerts"
          value={realTimeStats.critical || 0}
          icon={<AlertTriangle className="w-6 h-6" />}
          color="red"
        />
        <StatsCard
          title="Resolved Today"
          value={realTimeStats.resolvedToday || 0}
          icon={<CheckCircle className="w-6 h-6" />}
          color="green"
        />
        <StatsCard
          title="Avg Response Time"
          value={`${realTimeStats.avgResponseTime || 0}m`}
          icon={<Clock className="w-6 h-6" />}
          color="blue"
        />
      </div>

      {/* Filters and Search */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="flex gap-2 flex-wrap">
            {["all", "active", "acknowledged", "resolved"].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                  filter === f
                    ? "bg-[#0ea5e9] text-white"
                    : "bg-[#1a3a5c] text-[#94a3b8] hover:bg-[#1e3a5c]"
                }`}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
                {f !== "all" && realTimeStats[f] ? ` (${realTimeStats[f]})` : ""}
              </button>
            ))}
          </div>

          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-3 w-4 h-4 text-[#94a3b8]" />
            <input
              type="text"
              placeholder="Search alerts..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] placeholder-[#64748b] focus:outline-none focus:border-[#0ea5e9]"
            />
          </div>
        </div>

        {/* Bulk Actions */}
        {selectedCount > 0 && (
          <div className="flex gap-2 mt-4 pt-4 border-t border-[#1e3a5f]">
            <span className="text-[#94a3b8] text-sm">{selectedCount} selected</span>
            <button
              onClick={() => handleBulkAction("acknowledge")}
              className="px-3 py-1 bg-yellow-600 hover:bg-yellow-700 text-white rounded text-sm font-semibold"
            >
              Acknowledge
            </button>
            <button
              onClick={() => handleBulkAction("resolve")}
              className="px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-sm font-semibold"
            >
              Resolve
            </button>
          </div>
        )}
      </div>

      {/* Alerts List */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
        {filteredAlerts.length === 0 ? (
          <div className="p-12 text-center">
            <BellOff className="w-12 h-12 text-[#94a3b8] mx-auto mb-4" />
            <p className="text-[#94a3b8] text-lg">No alerts found</p>
            <p className="text-[#94a3b8] text-sm">All systems operating normally</p>
          </div>
        ) : (
          <div className="max-h-[600px] overflow-y-auto">
            {filteredAlerts.map((alert) => (
              <div
                key={alert._id}
                className={`border-b border-[#1e3a5f] p-4 hover:bg-[#1a3a5c] transition-colors ${
                  alert.priority === 'CRITICAL' ? 'bg-red-900/20' : ''
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3 flex-1">
                    <input
                      type="checkbox"
                      checked={alert.selected || false}
                      onChange={(e) => {
                        setFilteredAlerts(prev => prev.map(a =>
                          a._id === alert._id ? { ...a, selected: e.target.checked } : a
                        ));
                      }}
                      className="mt-1"
                    />

                    <div className={`w-3 h-3 rounded-full mt-1 border-2 ${getPriorityColor(alert.priority)}`} />

                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-[#f0f4f8] font-semibold">{alert.title}</h3>
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${
                          alert.status === 'ACTIVE' ? 'bg-red-600' :
                          alert.status === 'ACKNOWLEDGED' ? 'bg-yellow-600' : 'bg-green-600'
                        } text-white`}>
                          {alert.status}
                        </span>
                      </div>

                      <p className="text-[#94a3b8] text-sm mb-2">{alert.description}</p>

                      <div className="flex items-center gap-4 text-xs text-[#94a3b8]">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {alert.junctionName || 'Unknown Junction'}
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(alert.createdAt).toLocaleString()}
                        </div>
                        {alert.acknowledgedBy && (
                          <div className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            Ack: {alert.acknowledgedBy}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {alert.status === 'ACTIVE' && (
                      <>
                        <button
                          onClick={() => handleAcknowledgeAlert(alert._id)}
                          className="px-3 py-1 bg-yellow-600 hover:bg-yellow-700 text-white rounded text-sm font-semibold"
                        >
                          Acknowledge
                        </button>
                        <button
                          onClick={() => handleResolveAlert(alert._id)}
                          className="px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-sm font-semibold"
                        >
                          Resolve
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => setSelectedAlert(alert)}
                      className="p-1 text-[#94a3b8] hover:text-[#f0f4f8]"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Police Notification Modal */}
      {showNotificationModal && (
        <PoliceNotificationModal
          isOpen={showNotificationModal}
          onClose={() => setShowNotificationModal(false)}
          alert={selectedAlert}
        />
      )}

      {/* Alert Detail Modal */}
      {selectedAlert && !showNotificationModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-[#f0f4f8]">Alert Details</h2>
              <button
                onClick={() => setSelectedAlert(null)}
                className="text-[#94a3b8] hover:text-[#f0f4f8]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[#94a3b8] text-sm mb-1">Title</label>
                <p className="text-[#f0f4f8] font-semibold">{selectedAlert.title}</p>
              </div>

              <div>
                <label className="block text-[#94a3b8] text-sm mb-1">Description</label>
                <p className="text-[#94a3b8]">{selectedAlert.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-1">Priority</label>
                  <span className={`px-2 py-1 rounded text-sm font-semibold ${getPriorityColor(selectedAlert.priority)}`}>
                    {selectedAlert.priority}
                  </span>
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-1">Status</label>
                  <span className={`px-2 py-1 rounded text-sm font-semibold ${
                    selectedAlert.status === 'ACTIVE' ? 'bg-red-600' :
                    selectedAlert.status === 'ACKNOWLEDGED' ? 'bg-yellow-600' : 'bg-green-600'
                  } text-white`}>
                    {selectedAlert.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-1">Created</label>
                  <p className="text-[#f0f4f8]">{new Date(selectedAlert.createdAt).toLocaleString()}</p>
                </div>
                {selectedAlert.acknowledgedAt && (
                  <div>
                    <label className="block text-[#94a3b8] text-sm mb-1">Acknowledged</label>
                    <p className="text-[#f0f4f8]">{new Date(selectedAlert.acknowledgedAt).toLocaleString()}</p>
                  </div>
                )}
              </div>

              {selectedAlert.metadata && (
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-1">Additional Data</label>
                  <pre className="bg-[#1a3a5c] p-3 rounded text-[#94a3b8] text-sm overflow-x-auto">
                    {JSON.stringify(selectedAlert.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
