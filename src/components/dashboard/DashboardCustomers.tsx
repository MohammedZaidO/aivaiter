"use client";

import { useState } from "react";
import { Search, Plus, Edit, Trash2, Mail, Phone, Calendar, TrendingUp, Star, Filter } from "lucide-react";
import { motion } from "framer-motion";
import DemoBadge from "@/components/shared/DemoBadge";

interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  totalOrders: number;
  totalSpent: number;
  lastVisit: string;
  loyaltyPoints: number;
  favoriteItems: string[];
  status: "active" | "inactive" | "vip";
}

export default function DashboardCustomers() {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  
  const [customers, setCustomers] = useState<Customer[]>([
    { id: "1", name: "Ahmed Al-Farsi", email: "ahmed@email.com", phone: "+971 50 123 4567", totalOrders: 24, totalSpent: 2450, lastVisit: "2024-11-01", loyaltyPoints: 480, favoriteItems: ["Royal Biryani", "Dal Saffron"], status: "vip" },
    { id: "2", name: "Sarah Johnson", email: "sarah@email.com", phone: "+971 55 987 6543", totalOrders: 12, totalSpent: 980, lastVisit: "2024-10-28", loyaltyPoints: 196, favoriteItems: ["Paneer Lababdar", "Shahi Tukda"], status: "active" },
    { id: "3", name: "Mohammed Hassan", email: "mohammed@email.com", phone: "+971 52 456 7890", totalOrders: 8, totalSpent: 520, lastVisit: "2024-10-25", loyaltyPoints: 104, favoriteItems: ["Chicken Tikka Masala"], status: "active" },
    { id: "4", name: "Priya Sharma", email: "priya@email.com", phone: "+971 56 234 5678", totalOrders: 5, totalSpent: 320, lastVisit: "2024-10-20", loyaltyPoints: 64, favoriteItems: ["Subz Tarkari Biryani"], status: "active" },
    { id: "5", name: "John Smith", email: "john@email.com", phone: "+971 54 345 6789", totalOrders: 3, totalSpent: 180, lastVisit: "2024-09-15", loyaltyPoints: 36, favoriteItems: ["Galouti Kebab"], status: "inactive" },
    { id: "6", name: "Fatima Ali", email: "fatima@email.com", phone: "+971 58 567 8901", totalOrders: 31, totalSpent: 3200, lastVisit: "2024-11-02", loyaltyPoints: 640, favoriteItems: ["Royal Biryani", "Saffron Butter Chicken", "Shahi Tukda"], status: "vip" },
  ]);

  const filteredCustomers = customers.filter(customer => {
    const matchesSearch = customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         customer.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         customer.phone.includes(searchTerm);
    const matchesFilter = filterStatus === "all" || customer.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const totalRevenue = customers.reduce((sum, c) => sum + c.totalSpent, 0);
  const totalOrders = customers.reduce((sum, c) => sum + c.totalOrders, 0);
  const vipCustomers = customers.filter(c => c.status === "vip").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--foreground)]">Customer Management</h1>
            <p className="text-[var(--foreground-secondary)]">Manage customer relationships and loyalty</p>
          </div>
          <DemoBadge size="sm" />
        </div>
        <button className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-dark)] transition-colors font-medium flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
              <Mail className="w-5 h-5 text-[var(--primary)]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--foreground)]">{customers.length}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Total Customers</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-400/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-emerald-400">AED {totalRevenue.toLocaleString()}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Total Revenue</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-400/10 flex items-center justify-center">
              <Star className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-400">{vipCustomers}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">VIP Customers</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--accent)]/10 flex items-center justify-center">
              <Calendar className="w-5 h-5 text-[var(--accent)]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--accent)]">{totalOrders}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Total Orders</div>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--foreground-secondary)]" />
          <input
            type="text"
            placeholder="Search customers by name, email, or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--foreground)] placeholder:text-[var(--foreground-secondary)] focus:border-[var(--primary)] focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2.5 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="vip">VIP</option>
          </select>
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[var(--border)]">
              <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Customer</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Contact</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Orders</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Total Spent</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Loyalty Points</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Status</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {filteredCustomers.map((customer, i) => (
              <motion.tr
                key={customer.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="hover:bg-[var(--surface-low)] transition-colors"
              >
                <td className="px-6 py-4">
                  <div>
                    <div className="font-medium text-[var(--foreground)]">{customer.name}</div>
                    <div className="text-xs text-[var(--foreground-secondary)]">Last visit: {customer.lastVisit}</div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm text-[var(--foreground)]">
                      <Mail className="w-3 h-3 text-[var(--foreground-secondary)]" />
                      {customer.email}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-[var(--foreground)]">
                      <Phone className="w-3 h-3 text-[var(--foreground-secondary)]" />
                      {customer.phone}
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm font-medium text-[var(--foreground)]">{customer.totalOrders}</div>
                  <div className="text-xs text-[var(--foreground-secondary)]">orders</div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm font-semibold text-[var(--primary)]">AED {customer.totalSpent.toLocaleString()}</div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm font-medium text-[var(--foreground)]">{customer.loyaltyPoints} pts</div>
                </td>
                <td className="px-6 py-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                    customer.status === "vip" 
                      ? "bg-amber-400/10 text-amber-400" 
                      : customer.status === "active"
                      ? "bg-emerald-400/10 text-emerald-400"
                      : "bg-red-400/10 text-red-400"
                  } capitalize`}>
                    {customer.status}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex gap-2">
                    <button className="p-2 hover:bg-[var(--surface-high)] rounded-lg transition-colors">
                      <Edit className="w-4 h-4 text-[var(--foreground-secondary)]" />
                    </button>
                    <button className="p-2 hover:bg-red-400/10 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
