"use client";

import { useState } from "react";
import { MessageSquare, TrendingUp, Clock, Users, BarChart3, PieChart, Lightbulb, Filter } from "lucide-react";
import { motion } from "framer-motion";
import FrictionInsights from "./FrictionInsights";
import DemoBadge from "@/components/shared/DemoBadge";

export default function DashboardAnalytics() {
  const [timeRange, setTimeRange] = useState("7d");
  const [showFriction, setShowFriction] = useState(false);
  const chatStats = [
    { label: "Total Conversations", value: "1,247", change: "+18%", icon: MessageSquare, color: "text-[var(--primary)]" },
    { label: "Avg Response Time", value: "2.3s", change: "-15%", icon: Clock, color: "text-emerald-400" },
    { label: "Resolution Rate", value: "94%", change: "+5%", icon: TrendingUp, color: "text-[var(--accent)]" },
    { label: "Active Users", value: "847", change: "+12%", icon: Users, color: "text-amber-400" },
  ];

  const topQueries = [
    { query: "Table availability", count: 234, trend: "+12%" },
    { query: "Menu prices", count: 189, trend: "+8%" },
    { query: "Vegetarian options", count: 156, trend: "+15%" },
    { query: "Opening hours", count: 134, trend: "+5%" },
    { query: "Reservation booking", count: 98, trend: "+22%" },
  ];

  const recentConversations = [
    { id: 1, user: "Ahmed Al-Fayed", query: "Table for 4 tonight", status: "resolved", time: "2 min ago", sentiment: "positive" },
    { id: 2, user: "Sarah Johnson", query: "Vegetarian menu options", status: "resolved", time: "5 min ago", sentiment: "positive" },
    { id: 3, user: "Rajesh Kumar", query: "Group booking for 15", status: "escalated", time: "8 min ago", sentiment: "neutral" },
    { id: 4, user: "Fatima Hassan", query: "Complaint about service", status: "resolved", time: "12 min ago", sentiment: "negative" },
    { id: 5, user: "Michael Chen", query: "Private dining room", status: "resolved", time: "15 min ago", sentiment: "positive" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--foreground)]">Chat Analytics</h1>
            <p className="text-[var(--foreground-secondary)]">Track AI concierge performance and user engagement</p>
          </div>
          <DemoBadge size="sm" />
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowFriction(!showFriction)}
            className="px-4 py-2 bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-white rounded-lg hover:opacity-90 transition-opacity font-medium flex items-center gap-2"
          >
            <Lightbulb className="w-4 h-4" />
            {showFriction ? "Hide Insights" : "Friction Insights"}
          </button>
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="px-4 py-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
        </div>
      </div>

      {/* Friction Insights Panel */}
      {showFriction && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
        >
          <FrictionInsights />
        </motion.div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-[var(--primary)]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--foreground)]">1,247</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Total Conversations</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-400/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-emerald-400">94%</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Success Rate</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-400/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-400">2.4m</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Avg. Duration</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--accent)]/10 flex items-center justify-center">
              <Users className="w-5 h-5 text-[var(--accent)]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--accent)]">856</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Unique Users</div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Conversation Volume */}
        <div className="bg-[var(--surface)] rounded-xl border border-[var(--border)] p-6">
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Conversation Volume</h3>
          <div className="h-64 flex items-end gap-2">
            {[65, 45, 78, 52, 89, 67, 72].map((height, i) => (
              <motion.div
                key={i}
                initial={{ height: 0 }}
                animate={{ height: `${height}%` }}
                transition={{ delay: i * 0.1 }}
                className="flex-1 bg-gradient-to-t from-[var(--primary)] to-[var(--accent)] rounded-t-lg"
              />
            ))}
          </div>
          <div className="flex justify-between mt-2 text-xs text-[var(--foreground-secondary)]">
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
            <span>Sun</span>
          </div>
        </div>

        {/* Intent Distribution */}
        <div className="bg-[var(--surface)] rounded-xl border border-[var(--border)] p-6">
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Intent Distribution</h3>
          <div className="space-y-4">
            {[
              { label: "Menu Inquiries", value: 45, color: "bg-[var(--primary)]" },
              { label: "Reservations", value: 32, color: "bg-[var(--accent)]" },
              { label: "General Info", value: 15, color: "bg-amber-400" },
              { label: "Other", value: 8, color: "bg-[var(--foreground-secondary)]" },
            ].map((item, i) => (
              <div key={i} className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-[var(--foreground)]">{item.label}</span>
                  <span className="text-[var(--foreground-secondary)]">{item.value}%</span>
                </div>
                <div className="h-2 bg-[var(--surface-low)] rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${item.value}%` }}
                    transition={{ delay: i * 0.1 }}
                    className={`h-full ${item.color} rounded-full`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Conversations */}
      <div className="bg-[var(--surface)] rounded-xl border border-[var(--border)] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-[var(--foreground)]">Recent Conversations</h3>
          <button className="text-sm text-[var(--primary)] hover:underline">View All</button>
        </div>
        <div className="space-y-3">
          {[
            { user: "Ahmed Al-Farsi", intent: "Reservation", time: "2 min ago", status: "Completed" },
            { user: "Sarah Johnson", intent: "Menu Inquiry", time: "5 min ago", status: "Completed" },
            { user: "Mohammed Hassan", intent: "General Info", time: "12 min ago", status: "In Progress" },
            { user: "Priya Sharma", intent: "Party Booking", time: "25 min ago", status: "Completed" },
          ].map((conv, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="flex items-center justify-between p-3 bg-[var(--surface-low)] rounded-lg"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-white font-semibold text-sm">
                  {conv.user.split(' ').map(n => n[0]).join('')}
                </div>
                <div>
                  <div className="font-medium text-[var(--foreground)]">{conv.user}</div>
                  <div className="text-xs text-[var(--foreground-secondary)]">{conv.intent}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-[var(--foreground-secondary)]">{conv.time}</div>
                <div className={`text-xs font-medium ${conv.status === "Completed" ? "text-emerald-400" : "text-amber-400"}`}>
                  {conv.status}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
