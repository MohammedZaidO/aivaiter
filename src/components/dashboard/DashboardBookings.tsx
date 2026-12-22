"use client";

import { useState, useEffect } from "react";
import { Search, Filter, Calendar, Clock, Users, Phone, CheckCircle, XCircle, AlertCircle, MoreVertical } from "lucide-react";
import { motion } from "framer-motion";
import DemoBadge from "@/components/shared/DemoBadge";

interface Booking {
  id: number;
  reference: string;
  name: string;
  phone: string;
  email: string | null;
  date: string;
  time: string;
  guests: number;
  special_request: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export default function DashboardBookings() {
  const [filter, setFilter] = useState("all");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBookings();
  }, []);

  const fetchBookings = async () => {
    try {
      const response = await fetch('/api/bookings');
      const data = await response.json();
      setBookings(data.bookings || []);
    } catch (error) {
      console.error('Error fetching bookings:', error);
    } finally {
      setLoading(false);
    }
  };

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

  const filteredBookings = bookings.filter(b => filter === "all" || b.status === filter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--foreground)]">Bookings</h1>
            <p className="text-[var(--foreground-secondary)]">Manage all reservations</p>
          </div>
          <DemoBadge size="sm" />
        </div>
        <div className="flex gap-3">
          <button className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-dark)] transition-colors font-medium">
            + New Booking
          </button>
          <button className="px-4 py-2 bg-[var(--surface)] border border-[var(--border)] text-[var(--foreground)] rounded-lg hover:border-[var(--primary)]/50 transition-colors">
            Export
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="text-2xl font-bold text-[var(--foreground)]">{bookings.length}</div>
          <div className="text-sm text-[var(--foreground-secondary)]">Total Bookings</div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="text-2xl font-bold text-emerald-400">{bookings.filter(b => b.status === "confirmed").length}</div>
          <div className="text-sm text-[var(--foreground-secondary)]">Confirmed</div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="text-2xl font-bold text-amber-400">{bookings.filter(b => b.status === "pending").length}</div>
          <div className="text-sm text-[var(--foreground-secondary)]">Pending</div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="text-2xl font-bold text-red-400">{bookings.filter(b => b.status === "cancelled").length}</div>
          <div className="text-sm text-[var(--foreground-secondary)]">Cancelled</div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--foreground-secondary)]" />
          <input
            type="text"
            placeholder="Search bookings..."
            className="w-full pl-10 pr-4 py-2.5 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--foreground)] placeholder:text-[var(--foreground-secondary)] focus:border-[var(--primary)] focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          {["all", "confirmed", "pending", "cancelled"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg font-medium capitalize transition-colors ${
                filter === f
                  ? "bg-[var(--primary)] text-white"
                  : "bg-[var(--surface)] border border-[var(--border)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Bookings Table */}
      <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border)]">
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Booking ID</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Customer</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Details</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Date & Time</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Status</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-[var(--foreground-secondary)]">
                    Loading bookings...
                  </td>
                </tr>
              )}
              {!loading && filteredBookings.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-[var(--foreground-secondary)]">
                    No bookings found
                  </td>
                </tr>
              )}
              {!loading && filteredBookings.map((booking, i) => (
                <motion.tr
                  key={booking.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="hover:bg-[var(--surface-low)] transition-colors"
                >
                  <td className="px-6 py-4 text-sm font-medium text-[var(--primary)]">{booking.reference}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-white text-xs font-semibold">
                        {booking.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-[var(--foreground)]">{booking.name}</div>
                        <div className="text-xs text-[var(--foreground-secondary)] flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {booking.phone}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-[var(--foreground)] flex items-center gap-1">
                      <Users className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      {booking.guests} guests
                    </div>
                    {booking.special_request && (
                      <div className="text-xs text-[var(--foreground-secondary)] mt-1">{booking.special_request}</div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-[var(--foreground)]">{booking.date}</div>
                    <div className="text-xs text-[var(--foreground-secondary)] flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {booking.time}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${getStatusColor(booking.status)}`}>
                      {getStatusIcon(booking.status)}
                      <span className="capitalize">{booking.status}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <button className="p-2 hover:bg-[var(--surface-high)] rounded-lg transition-colors">
                      <MoreVertical className="w-4 h-4 text-[var(--foreground-secondary)]" />
                    </button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
