"use client";

import { useState } from "react";
import { Search, Plus, AlertTriangle, TrendingUp, TrendingDown, Package } from "lucide-react";
import { motion } from "framer-motion";
import DemoBadge from "@/components/shared/DemoBadge";

export default function DashboardInventory() {
  const [searchTerm, setSearchTerm] = useState("");
  
  const inventory = [
    { id: 1, name: "Lamb Biryani", category: "Main Course", stock: 45, capacity: 100, status: "good", price: "AED 85" },
    { id: 2, name: "Grilled King Fish", category: "Seafood", stock: 12, capacity: 50, status: "low", price: "AED 120" },
    { id: 3, name: "Truffle Pasta", category: "Main Course", stock: 8, capacity: 40, status: "critical", price: "AED 95" },
    { id: 4, name: "Hummus Platter", category: "Appetizer", stock: 67, capacity: 80, status: "good", price: "AED 45" },
    { id: 5, name: "Saffron Rice", category: "Side Dish", stock: 55, capacity: 100, status: "good", price: "AED 35" },
    { id: 6, name: "Chicken Tikka", category: "Main Course", stock: 23, capacity: 60, status: "low", price: "AED 75" },
    { id: 7, name: "Falafel Wrap", category: "Appetizer", stock: 89, capacity: 100, status: "good", price: "AED 40" },
    { id: 8, name: "Mutton Karahi", category: "Main Course", stock: 15, capacity: 50, status: "low", price: "AED 110" },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "good":
        return "emerald";
      case "low":
        return "amber";
      case "critical":
        return "red";
      default:
        return "gray";
    }
  };

  const getStockPercentage = (stock: number, capacity: number) => {
    return (stock / capacity) * 100;
  };

  const filteredInventory = inventory.filter(item => 
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--foreground)]">Inventory</h1>
            <p className="text-[var(--foreground-secondary)]">Track dish availability and stock levels</p>
          </div>
          <DemoBadge size="sm" />
        </div>
        <button className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-dark)] transition-colors font-medium flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Add Item
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[var(--glass-bg)] backdrop-blur-xl p-4 rounded-xl border border-[var(--glass-border)] shadow-lg hover:shadow-xl transition-shadow">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-400/10 flex items-center justify-center">
              <Package className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--foreground)]">{inventory.length}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Total Items</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--glass-bg)] backdrop-blur-xl p-4 rounded-xl border border-[var(--glass-border)] shadow-lg hover:shadow-xl transition-shadow">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-400/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-emerald-400">{inventory.filter(i => i.status === "good").length}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">In Stock</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--glass-bg)] backdrop-blur-xl p-4 rounded-xl border border-[var(--glass-border)] shadow-lg hover:shadow-xl transition-shadow">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-400/10 flex items-center justify-center">
              <TrendingDown className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-400">{inventory.filter(i => i.status === "low").length}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Low Stock</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--glass-bg)] backdrop-blur-xl p-4 rounded-xl border border-[var(--glass-border)] shadow-lg hover:shadow-xl transition-shadow">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-400/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-red-400">{inventory.filter(i => i.status === "critical").length}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Critical</div>
            </div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--foreground-secondary)]" />
        <input
          type="text"
          placeholder="Search inventory..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--foreground)] placeholder:text-[var(--foreground-secondary)] focus:border-[var(--primary)] focus:outline-none"
        />
      </div>

      {/* Inventory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredInventory.map((item, i) => {
          const stockPercentage = getStockPercentage(item.stock, item.capacity);
          const statusColor = getStatusColor(item.status);

          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
              className="bg-[var(--glass-bg)] backdrop-blur-xl p-5 rounded-xl border border-[var(--glass-border)] hover:border-[var(--primary)]/50 shadow-lg hover:shadow-xl hover:shadow-[var(--primary)]/10 transition-all hover:-translate-y-1"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-[var(--foreground)]">{item.name}</h3>
                  <p className="text-sm text-[var(--foreground-secondary)]">{item.category}</p>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-medium bg-${statusColor}-400/10 text-${statusColor}-400 border border-${statusColor}-400/20`}>
                  {item.status}
                </span>
              </div>
              
              <div className="mb-4">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-[var(--foreground-secondary)]">Stock Level</span>
                  <span className="font-medium text-[var(--foreground)]">{item.stock}/{item.capacity}</span>
                </div>
                <div className="w-full h-2 bg-[var(--surface-low)] rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${stockPercentage}%` }}
                    transition={{ delay: i * 0.1, duration: 0.5 }}
                    className={`h-full rounded-full ${
                      item.status === "good" ? "bg-emerald-400" :
                      item.status === "low" ? "bg-amber-400" :
                      "bg-red-400"
                    }`}
                  />
                </div>
              </div>
              
              <div className="flex items-center justify-between pt-3 border-t border-[var(--border)]">
                <span className="text-lg font-bold text-[var(--primary)]">{item.price}</span>
                <button className="text-sm text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors">
                  Edit
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
