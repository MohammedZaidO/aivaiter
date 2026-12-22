"use client";

import { useState } from "react";
import { Save, Bell, Lock, Globe, Palette, Building2, Phone, Mail, MapPin, Clock, UtensilsCrossed, CreditCard, User, Shield } from "lucide-react";
import { motion } from "framer-motion";
import DemoBadge from "@/components/shared/DemoBadge";

export default function DashboardSettings() {
  const [settings, setSettings] = useState({
    restaurantName: "AIVaiter Demo Restaurant",
    address: "Demo Street, Business Bay, Dubai",
    city: "Dubai",
    phone: "+971 4 123 4567",
    email: "demo@restaurant.ae",
    timings: "12 PM to 11 PM",
    cuisine: "Arabic, Indian, Mediterranean",
    currency: "AED",
    timezone: "Asia/Dubai",
    language: "en",
    notifications: {
      email: true,
      sms: true,
      push: false
    },
    ai: {
      enabled: true,
      voiceMode: true,
      autoReply: true
    },
    branding: {
      primaryColor: "#6366F1",
      accentColor: "#14B8A6",
      logo: "",
      customDomain: ""
    }
  });

  const [activeSection, setActiveSection] = useState("general");

  const sections = [
    { id: "general", label: "General", icon: Building2 },
    { id: "contact", label: "Contact Info", icon: Phone },
    { id: "ai", label: "AI Settings", icon: UtensilsCrossed },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "branding", label: "Branding", icon: Palette },
    { id: "security", label: "Security", icon: Shield },
  ];

  const handleSave = () => {
    // Save settings logic here
    alert("Settings saved successfully!");
  };

  const handleResetDemo = async () => {
    if (confirm("Are you sure you want to reset all demo data to the initial seed state? This cannot be undone.")) {
      try {
        const response = await fetch('/api/demo/reset', { method: 'POST' });
        const data = await response.json();
        if (data.success) {
          alert("Demo data has been reset successfully!");
          window.location.reload();
        } else {
          alert("Failed to reset demo data");
        }
      } catch (error) {
        alert("Error resetting demo data");
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--foreground)]">Settings</h1>
            <p className="text-[var(--foreground-secondary)]">Configure your restaurant and AI preferences</p>
          </div>
          <DemoBadge size="sm" />
        </div>
        <button onClick={handleSave} className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-dark)] transition-colors font-medium flex items-center gap-2">
          <Save className="w-4 h-4" />
          Save Changes
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar */}
        <div className="lg:col-span-1">
          <div className="bg-[var(--surface)] rounded-xl border border-[var(--border)] p-4 space-y-1">
            {sections.map((section) => {
              const Icon = section.icon;
              return (
                <button
                  key={section.id}
                  onClick={() => setActiveSection(section.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                    activeSection === section.id
                      ? "bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20"
                      : "text-[var(--foreground-secondary)] hover:bg-[var(--surface-low)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="font-medium">{section.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div className="lg:col-span-3">
          <div className="bg-[var(--surface)] rounded-xl border border-[var(--border)] p-6">
            {activeSection === "general" && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">General Settings</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Restaurant Name</label>
                    <input
                      type="text"
                      value={settings.restaurantName}
                      onChange={(e) => setSettings({ ...settings, restaurantName: e.target.value })}
                      className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">City</label>
                    <input
                      type="text"
                      value={settings.city}
                      onChange={(e) => setSettings({ ...settings, city: e.target.value })}
                      className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Address</label>
                  <input
                    type="text"
                    value={settings.address}
                    onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                    className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Cuisine Type</label>
                    <input
                      type="text"
                      value={settings.cuisine}
                      onChange={(e) => setSettings({ ...settings, cuisine: e.target.value })}
                      className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Currency</label>
                    <select
                      value={settings.currency}
                      onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                      className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                    >
                      <option value="AED">AED (UAE Dirham)</option>
                      <option value="USD">USD (US Dollar)</option>
                      <option value="EUR">EUR (Euro)</option>
                      <option value="GBP">GBP (British Pound)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Timezone</label>
                    <select
                      value={settings.timezone}
                      onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                      className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                    >
                      <option value="Asia/Dubai">Asia/Dubai (GMT+4)</option>
                      <option value="Asia/Kolkata">Asia/Kolkata (GMT+5:30)</option>
                      <option value="Europe/London">Europe/London (GMT+0)</option>
                      <option value="America/New_York">America/New_York (GMT-5)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Default Language</label>
                    <select
                      value={settings.language}
                      onChange={(e) => setSettings({ ...settings, language: e.target.value })}
                      className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                    >
                      <option value="en">English</option>
                      <option value="ar">Arabic</option>
                      <option value="hi">Hindi</option>
                      <option value="ur">Urdu</option>
                    </select>
                  </div>
                </div>
              </motion.div>
            )}

            {activeSection === "contact" && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Contact Information</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Phone Number</label>
                    <input
                      type="text"
                      value={settings.phone}
                      onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                      className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Email</label>
                    <input
                      type="email"
                      value={settings.email}
                      onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                      className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Operating Hours</label>
                  <input
                    type="text"
                    value={settings.timings}
                    onChange={(e) => setSettings({ ...settings, timings: e.target.value })}
                    className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
              </motion.div>
            )}

            {activeSection === "ai" && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">AI Concierge Settings</h2>
                
                <div className="space-y-4">
                  <label className="flex items-center justify-between p-4 bg-[var(--surface-low)] rounded-lg cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--foreground)]">Enable AI Concierge</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Allow AI to handle customer inquiries</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.ai.enabled}
                      onChange={(e) => setSettings({ ...settings, ai: { ...settings.ai, enabled: e.target.checked } })}
                      className="w-5 h-5 rounded border-[var(--border)]"
                    />
                  </label>

                  <label className="flex items-center justify-between p-4 bg-[var(--surface-low)] rounded-lg cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--foreground)]">Voice Mode</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Enable voice input and output</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.ai.voiceMode}
                      onChange={(e) => setSettings({ ...settings, ai: { ...settings.ai, voiceMode: e.target.checked } })}
                      className="w-5 h-5 rounded border-[var(--border)]"
                    />
                  </label>

                  <label className="flex items-center justify-between p-4 bg-[var(--surface-low)] rounded-lg cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--foreground)]">Auto-Reply</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Automatically respond to common queries</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.ai.autoReply}
                      onChange={(e) => setSettings({ ...settings, ai: { ...settings.ai, autoReply: e.target.checked } })}
                      className="w-5 h-5 rounded border-[var(--border)]"
                    />
                  </label>
                </div>
              </motion.div>
            )}

            {activeSection === "notifications" && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Notification Preferences</h2>
                
                <div className="space-y-4">
                  <label className="flex items-center justify-between p-4 bg-[var(--surface-low)] rounded-lg cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--foreground)]">Email Notifications</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Receive booking confirmations via email</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.notifications.email}
                      onChange={(e) => setSettings({ ...settings, notifications: { ...settings.notifications, email: e.target.checked } })}
                      className="w-5 h-5 rounded border-[var(--border)]"
                    />
                  </label>

                  <label className="flex items-center justify-between p-4 bg-[var(--surface-low)] rounded-lg cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--foreground)]">SMS Notifications</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Receive SMS alerts for urgent bookings</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.notifications.sms}
                      onChange={(e) => setSettings({ ...settings, notifications: { ...settings.notifications, sms: e.target.checked } })}
                      className="w-5 h-5 rounded border-[var(--border)]"
                    />
                  </label>

                  <label className="flex items-center justify-between p-4 bg-[var(--surface-low)] rounded-lg cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--foreground)]">Push Notifications</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Receive browser push notifications</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.notifications.push}
                      onChange={(e) => setSettings({ ...settings, notifications: { ...settings.notifications, push: e.target.checked } })}
                      className="w-5 h-5 rounded border-[var(--border)]"
                    />
                  </label>
                </div>
              </motion.div>
            )}

            {activeSection === "branding" && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Branding</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Primary Color</label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={settings.branding.primaryColor}
                        onChange={(e) => setSettings({ ...settings, branding: { ...settings.branding, primaryColor: e.target.value } })}
                        className="w-12 h-10 rounded border border-[var(--border)]"
                      />
                      <input
                        type="text"
                        value={settings.branding.primaryColor}
                        onChange={(e) => setSettings({ ...settings, branding: { ...settings.branding, primaryColor: e.target.value } })}
                        className="flex-1 px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Accent Color</label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={settings.branding.accentColor}
                        onChange={(e) => setSettings({ ...settings, branding: { ...settings.branding, accentColor: e.target.value } })}
                        className="w-12 h-10 rounded border border-[var(--border)]"
                      />
                      <input
                        type="text"
                        value={settings.branding.accentColor}
                        onChange={(e) => setSettings({ ...settings, branding: { ...settings.branding, accentColor: e.target.value } })}
                        className="flex-1 px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Custom Domain (Optional)</label>
                  <input
                    type="text"
                    value={settings.branding.customDomain}
                    onChange={(e) => setSettings({ ...settings, branding: { ...settings.branding, customDomain: e.target.value } })}
                    placeholder="yourrestaurant.com"
                    className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
              </motion.div>
            )}

            {activeSection === "security" && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Security</h2>
                
                <div className="p-4 bg-[var(--surface-low)] rounded-lg">
                  <h3 className="font-medium text-[var(--foreground)] mb-2">Change Password</h3>
                  <div className="space-y-3">
                    <input
                      type="password"
                      placeholder="Current password"
                      className="w-full px-4 py-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                    />
                    <input
                      type="password"
                      placeholder="New password"
                      className="w-full px-4 py-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                    />
                    <input
                      type="password"
                      placeholder="Confirm new password"
                      className="w-full px-4 py-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                    />
                    <button className="w-full py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-dark)] transition-colors font-medium">
                      Update Password
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                  <h3 className="font-medium text-red-900 dark:text-red-100 mb-2">Reset Demo Data</h3>
                  <p className="text-sm text-red-700 dark:text-red-300 mb-3">
                    This will reset all bookings, orders, events, and other demo data to the initial seed state. This action cannot be undone.
                  </p>
                  <button
                    onClick={handleResetDemo}
                    className="w-full py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
                  >
                    Reset Demo
                  </button>
                </div>

                <div className="p-4 bg-[var(--surface-low)] rounded-lg">
                  <h3 className="font-medium text-[var(--foreground)] mb-2">Two-Factor Authentication</h3>
                  <p className="text-sm text-[var(--foreground-secondary)] mb-3">Add an extra layer of security to your account</p>
                  <button className="px-4 py-2 bg-[var(--surface)] border border-[var(--border)] text-[var(--foreground)] rounded-lg hover:border-[var(--primary)]/50 transition-colors">
                    Enable 2FA
                  </button>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
