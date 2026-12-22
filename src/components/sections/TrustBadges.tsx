"use client";

import { motion } from "framer-motion";
import { Shield, Award, CheckCircle, Lock, Zap, Globe } from "lucide-react";

const badges = [
  {
    icon: Globe,
    title: "Multilingual AI",
    description: "Support for English, Arabic, Hindi, and French",
  },
  {
    icon: Zap,
    title: "Fast Response",
    description: "Quick answers to menu and reservation questions",
  },
  {
    icon: Shield,
    title: "Privacy First",
    description: "Demo data only, no real guest information stored",
  },
  {
    icon: CheckCircle,
    title: "Prototype",
    description: "Working demonstration of restaurant AI capabilities",
  },
];

export default function TrustBadgesSection() {
  return (
    <section className="py-16 bg-[var(--background)] border-y border-[var(--border)]">
      <div className="container mx-auto px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {badges.map((badge, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              className="text-center group"
            >
              <div className="w-14 h-14 mx-auto mb-3 rounded-xl bg-[var(--surface-low)] border border-[var(--border)] flex items-center justify-center text-[var(--primary)] group-hover:border-[var(--primary)]/50 group-hover:bg-[var(--primary)]/10 transition-all duration-300">
                <badge.icon className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-semibold mb-1 text-[var(--foreground)]">{badge.title}</h4>
              <p className="text-xs text-[var(--foreground-secondary)] leading-tight">{badge.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
