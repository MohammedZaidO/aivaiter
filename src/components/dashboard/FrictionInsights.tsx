"use client";

import { frictionData, SYNTHETIC_SAMPLE } from "@/data/frictionSampleData";
import { AlertTriangle, Users, Clock, TrendingUp, Globe, MessageSquare, ArrowRight, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";
import DemoBadge from "@/components/shared/DemoBadge";

export default function FrictionInsights() {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "good": return "bg-emerald-400/10 text-emerald-400 border-emerald-400/20";
      case "partial": return "bg-amber-400/10 text-amber-400 border-amber-400/20";
      case "low": return "bg-red-400/10 text-red-400 border-red-400/20";
      default: return "bg-[var(--surface-low)]";
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-400";
      case "medium": return "bg-amber-400";
      case "low": return "bg-emerald-400";
      default: return "bg-[var(--foreground-secondary)]";
    }
  };

  const maxCount = Math.max(...frictionData.unansweredTopics.map(t => t.count));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--foreground)]">Friction Insights</h1>
            <p className="text-[var(--foreground-secondary)]">Identify pain points and improve customer experience</p>
          </div>
          <DemoBadge size="sm" />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
              <Users className="w-5 h-5 text-[var(--primary)]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--foreground)]">{frictionData.kpi.sessions}</div>
              <div className="text-xs text-[var(--foreground-secondary)]">Sessions</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--accent)]/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-[var(--accent)]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--foreground)]">{frictionData.kpi.avgDuration}s</div>
              <div className="text-xs text-[var(--foreground-secondary)]">Avg Duration</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-400/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-400">{frictionData.kpi.handoffRate}%</div>
              <div className="text-xs text-[var(--foreground-secondary)]">Handoff Rate</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-400/10 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-emerald-400">{frictionData.kpi.selfServed}%</div>
              <div className="text-xs text-[var(--foreground-secondary)]">Self-Served</div>
            </div>
          </div>
        </div>
      </div>

      {/* Language Distribution */}
      <div className="bg-[var(--surface)] rounded-xl border border-[var(--border)] p-6">
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4 flex items-center gap-2">
          <Globe className="w-5 h-5 text-[var(--primary)]" />
          Language Distribution
        </h3>
        <div className="space-y-3">
          {frictionData.languageDistribution.map((lang, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="w-16 text-sm font-medium text-[var(--foreground)]">{lang.label}</div>
              <div className="flex-1 h-8 bg-[var(--surface-low)] rounded-lg overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${lang.percentage}%` }}
                  transition={{ delay: i * 0.1 }}
                  className="h-full bg-gradient-to-r from-[var(--primary)] to-[var(--accent)]"
                />
              </div>
              <div className="w-12 text-sm font-semibold text-[var(--foreground)]">{lang.percentage}%</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Unanswered Topics */}
        <div className="bg-[var(--surface)] rounded-xl border border-[var(--border)] p-6">
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4 flex items-center gap-2">
            <XCircle className="w-5 h-5 text-red-400" />
            Unanswered Topics
          </h3>
          <div className="space-y-3">
            {frictionData.unansweredTopics.map((topic, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="space-y-1"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[var(--foreground)]">{topic.topic}</span>
                    <span className="px-2 py-0.5 bg-[var(--surface-low)] text-xs text-[var(--foreground-secondary)] rounded-full">{topic.category}</span>
                  </div>
                  <span className="text-sm font-semibold text-[var(--foreground)]">{topic.count}</span>
                </div>
                <div className="h-2 bg-[var(--surface-low)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-red-400 rounded-full"
                    style={{ width: `${(topic.count / maxCount) * 100}%` }}
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Human Handoff Triggers */}
        <div className="bg-[var(--surface)] rounded-xl border border-[var(--border)] p-6">
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            Handoff Triggers
          </h3>
          <div className="space-y-3">
            {frictionData.handoffTriggers.map((trigger, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[var(--foreground)]">{trigger.reason}</span>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${getPriorityColor(trigger.priority)}`} />
                    <span className="text-sm font-semibold text-[var(--foreground)]">{trigger.count}</span>
                  </div>
                </div>
                <div className="h-2 bg-[var(--surface-low)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full"
                    style={{ width: `${(trigger.count / 25) * 100}%` }}
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* Language Coverage Gaps */}
      <div className="bg-[var(--surface)] rounded-xl border border-[var(--border)] p-6">
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4 flex items-center gap-2">
          <Globe className="w-5 h-5 text-[var(--primary)]" />
          Language Coverage Gaps
        </h3>
        <div className="space-y-3">
          {frictionData.languageGaps.map((gap, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="flex items-center gap-4 p-3 bg-[var(--surface-low)] rounded-lg"
            >
              <div className="w-12 text-sm font-bold text-[var(--foreground)]">{gap.lang}</div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <div className="flex-1 h-3 bg-[var(--surface)] rounded-full overflow-hidden">
                    <div
                      className={`h-full ${gap.status === "good" ? "bg-emerald-400" : gap.status === "partial" ? "bg-amber-400" : "bg-red-400"}`}
                      style={{ width: `${gap.coverage}%` }}
                    />
                  </div>
                  <span className="text-sm font-semibold text-[var(--foreground)]">{gap.coverage}%</span>
                </div>
                {gap.missingTopics.length > 0 && (
                  <div className="text-xs text-[var(--foreground-secondary)]">
                    Missing: {gap.missingTopics.join(", ")}
                  </div>
                )}
              </div>
              <span className={`px-2 py-1 text-xs font-medium rounded-full border ${getStatusColor(gap.status)}`}>
                {gap.status}
              </span>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Top Actions */}
      <div className="bg-[var(--surface)] rounded-xl border border-[var(--border)] p-6">
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[var(--accent)]" />
          Top Actions
        </h3>
        <div className="space-y-3">
          {frictionData.topActions.map((action, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className="flex items-center gap-4"
            >
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-[var(--foreground)]">{action.action}</span>
                  <span className="text-sm font-semibold text-[var(--foreground)]">{action.count}</span>
                </div>
                <div className="h-2 bg-[var(--surface-low)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] rounded-full"
                    style={{ width: `${(action.count / 70) * 100}%` }}
                  />
                </div>
              </div>
              <span className="px-2 py-1 bg-[var(--surface-low)] text-xs text-[var(--foreground-secondary)] rounded-full capitalize">{action.type}</span>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Suggested Actions */}
      <div className="bg-gradient-to-r from-[var(--primary)]/10 to-[var(--accent)]/10 rounded-xl border border-[var(--primary)]/20 p-6">
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4 flex items-center gap-2">
          <ArrowRight className="w-5 h-5 text-[var(--primary)]" />
          Suggested Actions
        </h3>
        <div className="space-y-3">
          {frictionData.suggestedActions.map((suggestion, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className="flex items-start gap-3 p-3 bg-[var(--surface)] rounded-lg"
            >
              <div className={`w-2 h-2 rounded-full mt-2 ${getPriorityColor(suggestion.priority)}`} />
              <span className="text-sm text-[var(--foreground)]">{suggestion.action}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
