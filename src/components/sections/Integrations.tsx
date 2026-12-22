"use client";

import { motion } from "framer-motion";
import { Link2, Zap, Shield, Smartphone } from "lucide-react";

const integrations = [
  {
    name: "POS Systems",
    icon: Link2,
    partners: ["Lightspeed", "Toast", "Square", "Clover", "Micros"],
    description: "Seamless sync with your existing POS for real-time availability",
  },
  {
    name: "Delivery Platforms",
    icon: Smartphone,
    partners: ["Talabat", "Careem", "Deliveroo", "Uber Eats"],
    description: "Unified order management across all delivery channels",
  },
  {
    name: "Payment Gateways",
    icon: Shield,
    partners: ["Stripe", "Telr", "Checkout.com", "Network International"],
    description: "Secure payment processing with UAE-optimized gateways",
  },
  {
    name: "Communication Tools",
    icon: Zap,
    partners: ["WhatsApp Business", "SMS", "Email", "Telegram"],
    description: "Multi-channel guest notifications and confirmations",
  },
];

export default function IntegrationsSection() {
  return (
    <section id="integrations" className="py-24 bg-[var(--background)] relative overflow-hidden">
      <div className="container mx-auto px-6">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 mb-6 rounded-full bg-[var(--surface-low)] border border-[rgba(0,122,255,0.15)] text-sm text-[var(--primary)] shadow-sm">
            <Link2 className="w-4 h-4" />
            <span className="font-medium">Seamless Integrations</span>
          </div>
          <h2 className="font-sans text-3xl md:text-5xl mb-4 text-[var(--foreground)]">Works With Your Stack</h2>
          <p className="text-[var(--foreground-secondary)] max-w-2xl mx-auto text-lg">
            AIVaiter integrates with the tools you already use, ensuring a smooth transition without disrupting your operations.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {integrations.map((integration, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              className="bg-[var(--surface-low)] p-6 rounded-2xl border border-[var(--border)] hover:border-[var(--primary)]/30 transition-all duration-300 hover:shadow-md"
            >
              <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center text-[var(--primary)]">
                  <integration.icon className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold mb-2 text-[var(--foreground)]">{integration.name}</h3>
                  <p className="text-[var(--foreground-secondary)] text-sm">{integration.description}</p>
                </div>
              </div>
              
              <div className="flex flex-wrap gap-2">
                {integration.partners.map((partner, i) => (
                  <span
                    key={i}
                    className="px-3 py-1.5 rounded-full bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground-secondary)] hover:border-[var(--primary)]/40 transition-colors"
                  >
                    {partner}
                  </span>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Custom Integration CTA */}
        <div className="mt-12 text-center">
          <div className="inline-flex items-center gap-3 px-6 py-4 rounded-full bg-[var(--surface-low)] border border-[var(--border)]">
            <span className="text-[var(--foreground-secondary)] text-sm">Need a custom integration?</span>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('open-enquiry'))}
              className="text-[var(--primary)] font-medium text-sm hover:underline flex items-center gap-1"
            >
              Contact our team
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
