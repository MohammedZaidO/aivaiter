"use client";

import { LayoutDashboard, Calendar, Users, MessageSquare, Settings, BarChart3, UtensilsCrossed, LogOut, Package, CreditCard, X, Menu } from "lucide-react";

interface DashboardSidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isOpen: boolean;
  onToggle: () => void;
}

export default function DashboardSidebar({ activeTab, onTabChange, isOpen, onToggle }: DashboardSidebarProps) {
  const navItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "bookings", label: "Bookings", icon: Calendar },
    { id: "menu", label: "Menu", icon: UtensilsCrossed },
    { id: "inventory", label: "Inventory", icon: Package },
    { id: "customers", label: "Customers", icon: Users },
    { id: "analytics", label: "Chat Analytics", icon: BarChart3 },
    { id: "feedback", label: "Feedback", icon: MessageSquare },
    { id: "pricing", label: "Pricing", icon: CreditCard },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onToggle}
        />
      )}

      <aside className={`fixed left-0 top-0 z-50 h-screen w-64 bg-[var(--surface)] border-r border-[var(--border)] flex flex-col transition-transform duration-300 lg:static lg:z-auto lg:block ${isOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
        {/* Logo */}
        <div className="p-6 border-b border-[var(--border)] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center">
              <span className="text-white font-bold text-lg">A</span>
            </div>
            <div>
              <h1 className="font-semibold text-[var(--foreground)]">AIVaiter</h1>
              <p className="text-xs text-[var(--foreground-secondary)]">Dashboard</p>
            </div>
          </div>
          <button 
            onClick={onToggle}
            className="lg:hidden p-2 hover:bg-[var(--surface-low)] rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-[var(--foreground-secondary)]" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item: any) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onTabChange(item.id);
                  if (window.innerWidth < 1024) onToggle();
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                  activeTab === item.id
                    ? "bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20"
                    : "text-[var(--foreground-secondary)] hover:bg-[var(--surface-low)] hover:text-[var(--foreground)]"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* User Section */}
        <div className="p-4 border-t border-[var(--border)]">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--surface-low)]">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-white font-semibold">
              MZ
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-medium text-[var(--foreground)] text-sm truncate">Mohammed Zaid</div>
              <div className="text-xs text-[var(--foreground-secondary)] truncate">Royal Spice Lounge</div>
            </div>
            <button className="p-2 hover:bg-[var(--surface-high)] rounded-lg transition-colors">
              <LogOut className="w-4 h-4 text-[var(--foreground-secondary)]" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
