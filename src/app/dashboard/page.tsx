"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import DashboardOverview from "@/components/dashboard/DashboardOverview";
import DashboardBookings from "@/components/dashboard/DashboardBookings";
import DashboardInventory from "@/components/dashboard/DashboardInventory";
import DashboardAnalytics from "@/components/dashboard/DashboardAnalytics";
import DashboardFeedback from "@/components/dashboard/DashboardFeedback";
import DashboardMenu from "@/components/dashboard/DashboardMenu";
import DashboardPricing from "@/components/dashboard/DashboardPricing";
import DashboardSettings from "@/components/dashboard/DashboardSettings";
import DashboardCustomers from "@/components/dashboard/DashboardCustomers";
import ChatWidget from "@/components/chat/ChatWidget";

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const renderContent = () => {
    switch (activeTab) {
      case "overview":
        return <DashboardOverview />;
      case "bookings":
        return <DashboardBookings />;
      case "menu":
        return <DashboardMenu />;
      case "inventory":
        return <DashboardInventory />;
      case "customers":
        return <DashboardCustomers />;
      case "analytics":
        return <DashboardAnalytics />;
      case "feedback":
        return <DashboardFeedback />;
      case "pricing":
        return <DashboardPricing />;
      case "settings":
        return <DashboardSettings />;
      default:
        return <DashboardOverview />;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)] flex">
      <DashboardSidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      <main className="flex-1 min-h-screen p-4 md:p-6 lg:p-8 transition-all duration-300">
        {/* Mobile Header */}
        <div className="lg:hidden flex items-center gap-4 mb-6">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg hover:bg-[var(--surface-low)] transition-colors"
          >
            <Menu className="w-5 h-5 text-[var(--foreground)]" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-[var(--foreground)]">AIVaiter</h1>
            <p className="text-xs text-[var(--foreground-secondary)]">Dashboard</p>
          </div>
        </div>

        {renderContent()}
      </main>

      <ChatWidget />
    </div>
  );
}
