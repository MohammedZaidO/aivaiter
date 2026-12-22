"use client";

import { useState } from "react";
import { CreditCard, Users, TrendingUp, Check, X, Plus, Edit, Trash2, Zap, Crown, Building2 } from "lucide-react";
import { motion } from "framer-motion";
import DemoBadge from "@/components/shared/DemoBadge";

interface Plan {
  id: string;
  name: string;
  price: number;
  currency: string;
  billing: "monthly" | "yearly";
  features: string[];
  clients: number;
  aiCalls: number;
  support: string;
  isActive: boolean;
}

export default function DashboardPricing() {
  const [plans, setPlans] = useState<Plan[]>([
    {
      id: "starter",
      name: "Starter",
      price: 1499,
      currency: "AED",
      billing: "monthly",
      features: ["AI Concierge Basic", "500 AI Calls/month", "Email Support", "Basic Analytics", "1 Restaurant Location"],
      clients: 1,
      aiCalls: 500,
      support: "Email",
      isActive: true
    },
    {
      id: "professional",
      name: "Professional",
      price: 2999,
      currency: "AED",
      billing: "monthly",
      features: ["AI Concierge Advanced", "2000 AI Calls/month", "Priority Support", "Advanced Analytics", "3 Restaurant Locations", "Multi-language Support", "Custom Branding"],
      clients: 3,
      aiCalls: 2000,
      support: "Priority",
      isActive: true
    },
    {
      id: "enterprise",
      name: "Enterprise",
      price: 7999,
      currency: "AED",
      billing: "monthly",
      features: ["Unlimited AI Calls", "24/7 Dedicated Support", "White-label Solution", "API Access", "Unlimited Locations", "Custom Integrations", "Dedicated Account Manager", "Training & Onboarding"],
      clients: 999,
      aiCalls: 999999,
      support: "24/7 Dedicated",
      isActive: true
    }
  ]);

  const [activeClients, setActiveClients] = useState([
    { id: 1, name: "Royal Spice Lounge", plan: "professional", status: "active", since: "Jan 2024", revenue: "AED 45,000" },
    { id: 2, name: "Al Diwan Restaurant", plan: "starter", status: "active", since: "Mar 2024", revenue: "AED 18,000" },
    { id: 3, name: "Spice Garden", plan: "enterprise", status: "active", since: "Feb 2024", revenue: "AED 120,000" },
    { id: 4, name: "Biryani House", plan: "professional", status: "trial", since: "Nov 2024", revenue: "AED 0" },
  ]);

  const totalRevenue = activeClients.reduce((sum, client) => {
    if (client.status === "active") {
      const plan = plans.find(p => p.id === client.plan);
      return sum + (plan?.price || 0);
    }
    return sum;
  }, 0);

  const totalClients = activeClients.filter(c => c.status === "active").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">Pricing & Subscriptions</h1>
          <p className="text-[var(--foreground-secondary)]">Manage pricing plans and client subscriptions</p>
        </div>
        <DemoBadge size="sm" />
      </div>

      {/* Revenue Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-[var(--primary)]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--foreground)]">AED {totalRevenue.toLocaleString()}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Monthly Revenue</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-400/10 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-emerald-400">{totalClients}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Active Clients</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-400/10 flex items-center justify-center">
              <Crown className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-400">{activeClients.filter(c => c.plan === "enterprise").length}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Enterprise</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--accent)]/10 flex items-center justify-center">
              <Zap className="w-5 h-5 text-[var(--accent)]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--accent)]">{activeClients.filter(c => c.status === "trial").length}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Trials</div>
            </div>
          </div>
        </div>
      </div>

      {/* Pricing Plans */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">Pricing Plans</h2>
          <button className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-dark)] transition-colors font-medium flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Add Plan
          </button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan, i) => (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className={`bg-[var(--surface)] rounded-2xl border ${plan.id === "professional" ? "border-[var(--primary)]/50 shadow-lg shadow-[var(--primary)]/10" : "border-[var(--border)]"} overflow-hidden`}
            >
              {plan.id === "professional" && (
                <div className="bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] text-white text-center py-2 text-sm font-semibold">
                  Most Popular
                </div>
              )}
              
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-[var(--foreground)]">{plan.name}</h3>
                  {plan.isActive ? (
                    <span className="px-2 py-1 bg-emerald-400/10 text-emerald-400 rounded-full text-xs font-medium">Active</span>
                  ) : (
                    <span className="px-2 py-1 bg-red-400/10 text-red-400 rounded-full text-xs font-medium">Inactive</span>
                  )}
                </div>
                
                <div className="mb-6">
                  <span className="text-4xl font-bold text-[var(--foreground)]">{plan.currency} {plan.price.toLocaleString()}</span>
                  <span className="text-[var(--foreground-secondary)]">/{plan.billing}</span>
                </div>
                
                <div className="space-y-3 mb-6">
                  {plan.features.map((feature, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                      <span className="text-sm text-[var(--foreground)]">{feature}</span>
                    </div>
                  ))}
                </div>
                
                <div className="flex gap-2">
                  <button className="flex-1 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-dark)] transition-colors text-sm font-medium">
                    Edit Plan
                  </button>
                  <button className="px-3 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg hover:border-[var(--primary)]/50 transition-colors">
                    <Edit className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Active Clients */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">Active Clients</h2>
          <button className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-dark)] transition-colors font-medium flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Add Client
          </button>
        </div>
        
        <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border)]">
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Client</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Plan</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Status</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Since</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Revenue</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-[var(--foreground-secondary)]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {activeClients.map((client, i) => (
                <motion.tr
                  key={client.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="hover:bg-[var(--surface-low)] transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-white font-semibold text-sm">
                        {client.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <span className="font-medium text-[var(--foreground)]">{client.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-[var(--primary)]/10 text-[var(--primary)] capitalize">
                      {client.plan}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      client.status === "active" 
                        ? "bg-emerald-400/10 text-emerald-400" 
                        : "bg-amber-400/10 text-amber-400"
                    } capitalize`}>
                      {client.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-[var(--foreground)]">{client.since}</td>
                  <td className="px-6 py-4 text-sm font-medium text-[var(--foreground)]">{client.revenue}</td>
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
    </div>
  );
}
