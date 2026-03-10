"use client";

import { useState, useEffect } from "react";
import { LoadingSpinner } from "../components/LoadingSpinner";
import { StatsCard } from "../components/StatsCard";
import {
  Save,
  Camera,
  Brain,
  Bell,
  Settings as SettingsIcon,
  Shield,
  Database,
  Wifi,
  RefreshCw,
  TestTube
} from "lucide-react";

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, any>>({
    // Traffic Timing
    minPhaseDuration: 30,
    maxPhaseDuration: 180,
    yellowDuration: 3,
    allRedDuration: 2,

    // Traffic Thresholds
    highTrafficThreshold: 100,
    criticalTrafficThreshold: 150,
    congestionThreshold: 80,

    // Camera Settings
    cameraResolution: "640x480",
    cameraFrameRate: 30,
    cameraAutoSave: true,
    cameraRetentionDays: 30,

    // AI/ML Settings
    detectionConfidence: 0.7,
    maxDetections: 50,
    modelUpdateInterval: 24,
    enableRealTimeLearning: true,

    // Notification Settings
    emailNotifications: true,
    smsNotifications: false,
    pushNotifications: true,
    alertThreshold: "high",

    // System Settings
    dataRetentionDays: 90,
    backupFrequency: "daily",
    maintenanceMode: false,
    debugMode: false,

    // Security Settings
    sessionTimeout: 30,
    passwordMinLength: 8,
    twoFactorAuth: false,
    auditLogging: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("traffic");
  const [testResults, setTestResults] = useState<any>({});

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch("/api/traffic/settings");
        if (res.ok) {
          const data = await res.json();
          const settingsMap: Record<string, any> = {};
          data.data?.forEach((s: any) => {
            settingsMap[s.key] = s.value;
          });
          setSettings((prev) => ({ ...prev, ...settingsMap }));
        }
      } catch (err) {
        console.error("Failed to fetch settings:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const promises = Object.entries(settings).map(async ([key, value]) => {
        const res = await fetch("/api/traffic/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, value }),
        });
        if (!res.ok) throw new Error(`Failed to save ${key}`);
      });

      await Promise.all(promises);
      // Show success message
      setTestResults({ ...testResults, save: { status: "success", message: "Settings saved successfully!" } });
    } catch (error) {
      setTestResults({ ...testResults, save: { status: "error", message: "Failed to save settings" } });
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async (service: string) => {
    setTestResults({ ...testResults, [service]: { status: "testing", message: "Testing..." } });

    try {
      let endpoint = "";
      switch (service) {
        case "camera":
          endpoint = "/api/traffic/camera/test";
          break;
        case "detection":
          endpoint = "/api/traffic/detection/test";
          break;
        case "database":
          endpoint = "/api/traffic/database/test";
          break;
        case "notifications":
          endpoint = "/api/traffic/notifications/test";
          break;
        default:
          throw new Error("Unknown service");
      }

      const res = await fetch(endpoint);
      if (res.ok) {
        setTestResults({ ...testResults, [service]: { status: "success", message: "Connection successful" } });
      } else {
        throw new Error("Connection failed");
      }
    } catch (error) {
      setTestResults({ ...testResults, [service]: { status: "error", message: "Connection failed" } });
    }
  };

  const tabs = [
    { id: "traffic", label: "Traffic Control", icon: SettingsIcon },
    { id: "camera", label: "Camera", icon: Camera },
    { id: "ai", label: "AI & Detection", icon: Brain },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "system", label: "System", icon: Database },
    { id: "security", label: "Security", icon: Shield },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case "traffic":
        return (
          <div className="space-y-6">
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h3 className="text-[#f0f4f8] font-bold mb-4">Traffic Light Timing</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Minimum Phase Duration (seconds)</label>
                  <input
                    type="number"
                    value={settings.minPhaseDuration}
                    onChange={(e) => setSettings(prev => ({ ...prev, minPhaseDuration: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Maximum Phase Duration (seconds)</label>
                  <input
                    type="number"
                    value={settings.maxPhaseDuration}
                    onChange={(e) => setSettings(prev => ({ ...prev, maxPhaseDuration: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Yellow Light Duration (seconds)</label>
                  <input
                    type="number"
                    value={settings.yellowDuration}
                    onChange={(e) => setSettings(prev => ({ ...prev, yellowDuration: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">All Red Duration (seconds)</label>
                  <input
                    type="number"
                    value={settings.allRedDuration}
                    onChange={(e) => setSettings(prev => ({ ...prev, allRedDuration: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
              </div>
            </div>

            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h3 className="text-[#f0f4f8] font-bold mb-4">Traffic Thresholds</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">High Traffic Threshold</label>
                  <input
                    type="number"
                    value={settings.highTrafficThreshold}
                    onChange={(e) => setSettings(prev => ({ ...prev, highTrafficThreshold: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Critical Traffic Threshold</label>
                  <input
                    type="number"
                    value={settings.criticalTrafficThreshold}
                    onChange={(e) => setSettings(prev => ({ ...prev, criticalTrafficThreshold: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Congestion Threshold (%)</label>
                  <input
                    type="number"
                    value={settings.congestionThreshold}
                    onChange={(e) => setSettings(prev => ({ ...prev, congestionThreshold: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
              </div>
            </div>
          </div>
        );

      case "camera":
        return (
          <div className="space-y-6">
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h3 className="text-[#f0f4f8] font-bold mb-4">Camera Configuration</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Resolution</label>
                  <select
                    value={settings.cameraResolution}
                    onChange={(e) => setSettings(prev => ({ ...prev, cameraResolution: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  >
                    <option value="320x240">320x240 (Low)</option>
                    <option value="640x480">640x480 (Medium)</option>
                    <option value="1280x720">1280x720 (High)</option>
                    <option value="1920x1080">1920x1080 (Ultra)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Frame Rate (FPS)</label>
                  <input
                    type="number"
                    value={settings.cameraFrameRate}
                    onChange={(e) => setSettings(prev => ({ ...prev, cameraFrameRate: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Data Retention (days)</label>
                  <input
                    type="number"
                    value={settings.cameraRetentionDays}
                    onChange={(e) => setSettings(prev => ({ ...prev, cameraRetentionDays: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="autoSave"
                    checked={settings.cameraAutoSave}
                    onChange={(e) => setSettings(prev => ({ ...prev, cameraAutoSave: e.target.checked }))}
                    className="rounded"
                  />
                  <label htmlFor="autoSave" className="text-[#94a3b8] text-sm">Auto-save frames</label>
                </div>
              </div>
            </div>

            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[#f0f4f8] font-bold">Camera Test</h3>
                <button
                  onClick={() => handleTestConnection("camera")}
                  className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors"
                >
                  <TestTube className="w-4 h-4" />
                  Test Connection
                </button>
              </div>
              {testResults.camera && (
                <div className={`p-3 rounded-lg ${
                  testResults.camera.status === "success" ? "bg-green-600/20 text-green-400" :
                  testResults.camera.status === "error" ? "bg-red-600/20 text-red-400" :
                  "bg-yellow-600/20 text-yellow-400"
                }`}>
                  {testResults.camera.message}
                </div>
              )}
            </div>
          </div>
        );

      case "ai":
        return (
          <div className="space-y-6">
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h3 className="text-[#f0f4f8] font-bold mb-4">AI Detection Settings</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Detection Confidence Threshold</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="1"
                    value={settings.detectionConfidence}
                    onChange={(e) => setSettings(prev => ({ ...prev, detectionConfidence: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Maximum Detections per Frame</label>
                  <input
                    type="number"
                    value={settings.maxDetections}
                    onChange={(e) => setSettings(prev => ({ ...prev, maxDetections: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Model Update Interval (hours)</label>
                  <input
                    type="number"
                    value={settings.modelUpdateInterval}
                    onChange={(e) => setSettings(prev => ({ ...prev, modelUpdateInterval: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="realTimeLearning"
                    checked={settings.enableRealTimeLearning}
                    onChange={(e) => setSettings(prev => ({ ...prev, enableRealTimeLearning: e.target.checked }))}
                    className="rounded"
                  />
                  <label htmlFor="realTimeLearning" className="text-[#94a3b8] text-sm">Enable Real-time Learning</label>
                </div>
              </div>
            </div>

            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[#f0f4f8] font-bold">AI Detection Test</h3>
                <button
                  onClick={() => handleTestConnection("detection")}
                  className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors"
                >
                  <TestTube className="w-4 h-4" />
                  Test Detection
                </button>
              </div>
              {testResults.detection && (
                <div className={`p-3 rounded-lg ${
                  testResults.detection.status === "success" ? "bg-green-600/20 text-green-400" :
                  testResults.detection.status === "error" ? "bg-red-600/20 text-red-400" :
                  "bg-yellow-600/20 text-yellow-400"
                }`}>
                  {testResults.detection.message}
                </div>
              )}
            </div>
          </div>
        );

      case "notifications":
        return (
          <div className="space-y-6">
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h3 className="text-[#f0f4f8] font-bold mb-4">Notification Preferences</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-[#f0f4f8] font-semibold">Email Notifications</label>
                    <p className="text-[#94a3b8] text-sm">Receive alerts via email</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.emailNotifications}
                    onChange={(e) => setSettings(prev => ({ ...prev, emailNotifications: e.target.checked }))}
                    className="rounded"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-[#f0f4f8] font-semibold">SMS Notifications</label>
                    <p className="text-[#94a3b8] text-sm">Receive alerts via SMS</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.smsNotifications}
                    onChange={(e) => setSettings(prev => ({ ...prev, smsNotifications: e.target.checked }))}
                    className="rounded"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-[#f0f4f8] font-semibold">Push Notifications</label>
                    <p className="text-[#94a3b8] text-sm">Receive push notifications in browser</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.pushNotifications}
                    onChange={(e) => setSettings(prev => ({ ...prev, pushNotifications: e.target.checked }))}
                    className="rounded"
                  />
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Alert Threshold</label>
                  <select
                    value={settings.alertThreshold}
                    onChange={(e) => setSettings(prev => ({ ...prev, alertThreshold: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                    <option value="critical">Critical Only</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[#f0f4f8] font-bold">Notification Test</h3>
                <button
                  onClick={() => handleTestConnection("notifications")}
                  className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors"
                >
                  <TestTube className="w-4 h-4" />
                  Test Notifications
                </button>
              </div>
              {testResults.notifications && (
                <div className={`p-3 rounded-lg ${
                  testResults.notifications.status === "success" ? "bg-green-600/20 text-green-400" :
                  testResults.notifications.status === "error" ? "bg-red-600/20 text-red-400" :
                  "bg-yellow-600/20 text-yellow-400"
                }`}>
                  {testResults.notifications.message}
                </div>
              )}
            </div>
          </div>
        );

      case "system":
        return (
          <div className="space-y-6">
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h3 className="text-[#f0f4f8] font-bold mb-4">System Configuration</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Data Retention (days)</label>
                  <input
                    type="number"
                    value={settings.dataRetentionDays}
                    onChange={(e) => setSettings(prev => ({ ...prev, dataRetentionDays: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Backup Frequency</label>
                  <select
                    value={settings.backupFrequency}
                    onChange={(e) => setSettings(prev => ({ ...prev, backupFrequency: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  >
                    <option value="hourly">Hourly</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="maintenanceMode"
                    checked={settings.maintenanceMode}
                    onChange={(e) => setSettings(prev => ({ ...prev, maintenanceMode: e.target.checked }))}
                    className="rounded"
                  />
                  <label htmlFor="maintenanceMode" className="text-[#94a3b8] text-sm">Maintenance Mode</label>
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="debugMode"
                    checked={settings.debugMode}
                    onChange={(e) => setSettings(prev => ({ ...prev, debugMode: e.target.checked }))}
                    className="rounded"
                  />
                  <label htmlFor="debugMode" className="text-[#94a3b8] text-sm">Debug Mode</label>
                </div>
              </div>
            </div>

            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[#f0f4f8] font-bold">Database Test</h3>
                <button
                  onClick={() => handleTestConnection("database")}
                  className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors"
                >
                  <TestTube className="w-4 h-4" />
                  Test Database
                </button>
              </div>
              {testResults.database && (
                <div className={`p-3 rounded-lg ${
                  testResults.database.status === "success" ? "bg-green-600/20 text-green-400" :
                  testResults.database.status === "error" ? "bg-red-600/20 text-red-400" :
                  "bg-yellow-600/20 text-yellow-400"
                }`}>
                  {testResults.database.message}
                </div>
              )}
            </div>
          </div>
        );

      case "security":
        return (
          <div className="space-y-6">
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h3 className="text-[#f0f4f8] font-bold mb-4">Security Settings</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Session Timeout (minutes)</label>
                  <input
                    type="number"
                    value={settings.sessionTimeout}
                    onChange={(e) => setSettings(prev => ({ ...prev, sessionTimeout: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-2">Minimum Password Length</label>
                  <input
                    type="number"
                    value={settings.passwordMinLength}
                    onChange={(e) => setSettings(prev => ({ ...prev, passwordMinLength: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="twoFactor"
                    checked={settings.twoFactorAuth}
                    onChange={(e) => setSettings(prev => ({ ...prev, twoFactorAuth: e.target.checked }))}
                    className="rounded"
                  />
                  <label htmlFor="twoFactor" className="text-[#94a3b8] text-sm">Two-Factor Authentication</label>
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="auditLogging"
                    checked={settings.auditLogging}
                    onChange={(e) => setSettings(prev => ({ ...prev, auditLogging: e.target.checked }))}
                    className="rounded"
                  />
                  <label htmlFor="auditLogging" className="text-[#94a3b8] text-sm">Audit Logging</label>
                </div>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner text="Loading settings..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[#f0f4f8]">System Settings</h1>
          <p className="text-[#94a3b8] mt-2">Configure all system parameters and preferences</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-6 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors disabled:opacity-50"
        >
          <Save className="w-5 h-5" />
          {saving ? "Saving..." : "Save All Settings"}
        </button>
      </div>

      {/* Settings Tabs */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
        <div className="flex border-b border-[#1e3a5f]">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-6 py-3 font-semibold transition-colors ${
                activeTab === tab.id
                  ? "bg-[#0ea5e9] text-white border-b-2 border-[#0ea5e9]"
                  : "text-[#94a3b8] hover:bg-[#1a3a5c]"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6">
          {renderTabContent()}
        </div>
      </div>

      {/* Save Status */}
      {testResults.save && (
        <div className={`p-4 rounded-lg ${
          testResults.save.status === "success" ? "bg-green-600/20 text-green-400" : "bg-red-600/20 text-red-400"
        }`}>
          {testResults.save.message}
        </div>
      )}
    </div>
  );
}
