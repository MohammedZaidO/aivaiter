"use client";

import { Calendar, Users, TrendingUp, Clock, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";
import DemoBadge from "@/components/shared/DemoBadge";

export default function DashboardOverview() {
  const stats = [
    { label: "Today's Bookings", value: "47", change: "+12%", icon: Calendar, color: "text-[var(--primary)]" },
    { label: "Active Customers", value: "1,234", change: "+8%", icon: Users, color: "text-[var(--accent)]" },
    { label: "Revenue (Today)", value: "AED 12,450", change: "+23%", icon: TrendingUp, color: "text-emerald-400" },
    { label: "Avg Response Time", value: "2.3s", change: "-15%", icon: Clock, color: "text-amber-400" },
  ];

  const recentBookings = [
    { id: 1, name: "Ahmed Al-Fayed", guests: 4, time: "8:00 PM", status: "confirmed", phone: "+971 50 123 4567" },
    { id: 2, name: "Sarah Johnson", guests: 2, time: "7:30 PM", status: "pending", phone: "+971 55 987 6543" },
    { id: 3, name: "Rajesh Kumar", guests: 6, time: "9:00 PM", status: "confirmed", phone: "+971 56 456 7890" },
    { id: 4, name: "Fatima Hassan", guests: 3, time: "8:30 PM", status: "cancelled", phone: "+971 50 321 0987" },
    { id: 5, name: "Michael Chen", guests: 2, time: "7:00 PM", status: "confirmed", phone: "+971 55 654 3210" },
  ];

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "confirmed":
        return <CheckCircle className="w-4 h-4 text-emerald-400" />;
      case "pending":
        return <AlertCircle className="w-4 h-4 text-amber-400" />;
      case "cancelled":
        return <XCircle className="w-4 h-4 text-red-400" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "confirmed":
        return "bg-emerald-400/10 text-emerald-400 border-emerald-400/20";
      case "pending":
        return "bg-amber-400/10 text-amber-400 border-amber-400/20";
      case "cancelled":
        return "bg-red-400/10 text-red-400 border-red-400/20";
      default:
        return "";
    }
  };

  return (
    <div className="space-y-6">
      {/* Demo Badge */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[var(--foreground)]">Dashboard Overview</h1>
        <DemoBadge />
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-[var(--glass-bg)] backdrop-blur-xl p-6 rounded-2xl border border-[var(--glass-border)] hover:border-[var(--primary)]/50 shadow-lg hover:shadow-xl hover:shadow-[var(--primary)]/10 transition-all hover:-translate-y-1"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-12 h-12 rounded-xl bg-[var(--surface-high)] flex items-center justify-center">
                  <Icon className={`w-6 h-6 ${stat.color}`} />
                </div>
                <span className={`text-sm font-medium ${stat.change.startsWith('+') ? 'text-emerald-400' : 'text-red-400'}`}>
                  {stat.change}
                </span>
              </div>
              <div className="text-3xl font-bold text-[var(--foreground)] mb-1">{stat.value}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">{stat.label}</div>
            </motion.div>
          );
        })}
      </div>

      {/* Recent Bookings */}
      <div className="bg-[var(--glass-bg)] backdrop-blur-xl rounded-2xl border border-[var(--glass-border)] overflow-hidden shadow-lg">
        <div className="p-6 border-b border-[var(--border)]">
          <h2 className="text-xl font-semibold text-[var(--foreground)]">Recent Bookings</h2>
          <p className="text-sm text-[var(--foreground-secondary)] mt-1">Today's reservation activity</p>
        </div>
        
        <div className="divide-y divide-[var(--border)]">
          {recentBookings.map((booking, i) => (
            <motion.div
              key={booking.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className="p-4 hover:bg-[var(--surface-low)] transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-[var(--primary)] flex items-center justify-center text-white font-semibold text-sm">
                    {booking.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <div className="font-medium text-[var(--foreground)]">{booking.name}</div>
                    <div className="text-sm text-[var(--foreground-secondary)]">
                      {booking.guests} guests • {booking.time} • {booking.phone}
                    </div>
                  </div>
                </div>
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${getStatusColor(booking.status)}`}>
                  {getStatusIcon(booking.status)}
                  <span className="capitalize">{booking.status}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="p-4 border-t border-[var(--border)]">
          <button className="w-full py-2 text-center text-sm text-[var(--primary)] hover:text-[var(--primary-light)] transition-colors font-medium">
            View All Bookings →
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button className="bg-gradient-to-br from-[var(--primary)] to-[var(--primary-dark)] p-6 rounded-2xl text-left hover:shadow-lg hover:shadow-[var(--primary)]/20 transition-all">
          <div className="text-white/80 text-sm mb-2">Quick Action</div>
          <div className="text-xl font-semibold text-white mb-1">New Reservation</div>
          <div className="text-sm text-white/60">Create manual booking</div>
        </button>
        
        <button className="bg-[var(--surface)] p-6 rounded-2xl border border-[var(--border)] text-left hover:border-[var(--accent)]/50 transition-all">
          <div className="text-[var(--foreground-secondary)] text-sm mb-2">Analytics</div>
          <div className="text-xl font-semibold text-[var(--foreground)] mb-1">View Reports</div>
          <div className="text-sm text-[var(--foreground-secondary)]">Performance insights</div>
        </button>
        
        <button className="bg-[var(--surface)] p-6 rounded-2xl border border-[var(--border)] text-left hover:border-[var(--primary)]/50 transition-all">
          <div className="text-[var(--foreground-secondary)] text-sm mb-2">Chat Widget</div>
          <div className="text-xl font-semibold text-[var(--foreground)] mb-1">Preview Demo</div>
          <div className="text-sm text-[var(--foreground-secondary)]">Test AI concierge</div>
        </button>
      </div>
    </div>
  );
}
