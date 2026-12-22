"use client";

import { restaurantConfig } from "@/data/restaurant";
import { UtensilsCrossed, ArrowUpRight, MessageSquare, Mail, Phone, MapPin, Sparkles } from "lucide-react";
import { motion } from "framer-motion";

export default function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="bg-[var(--surface-low)] pt-24 pb-12 border-t border-[var(--border)] relative overflow-hidden">
      <div className="container mx-auto px-6 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-20">
          
          {/* Brand Column */}
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--primary)] flex items-center justify-center">
                <UtensilsCrossed className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="font-sans text-xl font-semibold tracking-tight leading-none text-[var(--foreground)]">AIVaiter</h2>
                <span className="text-[10px] text-[var(--primary)] uppercase tracking-[0.2em] opacity-80">Concierge</span>
              </div>
            </div>
            <p className="text-[var(--foreground-secondary)] text-sm leading-relaxed">
              Redefining hospitality with intelligent automation. Ensuring every guest interaction is handled with grace and precision.
            </p>
            <div className="flex items-center gap-2 text-[var(--primary)] text-[11px] font-semibold uppercase tracking-widest bg-[var(--primary)]/5 py-1.5 px-3 rounded-full border border-[var(--primary)]/10 w-fit">
              <div className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] animate-pulse" />
              Systems Online
            </div>
          </div>

          {/* Navigation Column */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-widest mb-8 text-[var(--foreground)]">Navigation</h4>
            <ul className="space-y-4">
              {['Home', 'Features', 'Pricing', 'Contact'].map((item) => (
                <li key={item}>
                  <a 
                    href={item === 'Pricing' ? '#pricing' : item === 'Features' ? '#features' : item === 'Contact' ? '#contact' : '#'} 
                    className="text-[var(--foreground-secondary)] hover:text-[var(--primary)] transition-colors text-sm flex items-center group gap-1"
                  >
                    {item}
                    <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-all -translate-y-0.5 group-hover:translate-x-0.5" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Concierge Column */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-widest mb-8 text-[var(--foreground)]">Contact</h4>
            <ul className="space-y-4">
              <li>
                <div className="flex items-center gap-3 text-[var(--foreground-secondary)] text-sm">
                  <span className="w-8 h-8 rounded-lg bg-[var(--background)] flex items-center justify-center text-[var(--primary)] shrink-0 border border-[var(--border)]">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <span>{restaurantConfig.address}, {restaurantConfig.city}</span>
                </div>
              </li>
              <li>
                <div className="flex items-center gap-3 text-[var(--foreground-secondary)] text-sm">
                  <span className="w-8 h-8 rounded-lg bg-[var(--background)] flex items-center justify-center text-[var(--primary)] shrink-0 border border-[var(--border)]">
                    <Phone className="w-4 h-4" />
                  </span>
                  <span>{restaurantConfig.contactPhone}</span>
                </div>
              </li>
              <li>
                <div className="flex items-center gap-3 text-[var(--foreground-secondary)] text-sm">
                  <span className="w-8 h-8 rounded-lg bg-[var(--background)] flex items-center justify-center text-[var(--primary)] shrink-0 border border-[var(--border)]">
                    <Mail className="w-4 h-4" />
                  </span>
                  <span>info@aivaiter.ae</span>
                </div>
              </li>
            </ul>
          </div>

          {/* Action Column */}
          <div className="space-y-8">
            <div>
              <h4 className="text-sm font-semibold uppercase tracking-widest mb-6 text-[var(--foreground)]">Try Demo</h4>
              <p className="text-[var(--foreground-secondary)] text-sm mb-4">
                Ready to transform your guest experience?
              </p>
              <button
                onClick={() => window.dispatchEvent(new CustomEvent('open-aivaiter'))}
                className="group w-full py-4 px-6 rounded-xl bg-[var(--background)] border border-[var(--border)] hover:border-[var(--primary)]/30 transition-all flex items-center justify-between shadow-sm"
              >
                <div className="flex items-center gap-3">
                   <div className="w-2 h-2 rounded-full bg-[var(--primary)]" />
                   <span className="text-sm font-medium text-[var(--foreground)]">Launch AI Demo</span>
                </div>
                <MessageSquare className="w-4 h-4 text-[var(--primary)] opacity-40 group-hover:opacity-100 transition-opacity" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-12 border-t border-[var(--border)] flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-[var(--foreground-secondary)] text-xs tracking-wide order-2 md:order-1">
            &copy; {new Date().getFullYear()} AIVaiter Concierge Solutions. All rights reserved.
          </p>

          <button 
            onClick={scrollToTop}
            className="flex items-center gap-2 text-[var(--foreground-secondary)] hover:text-[var(--primary)] transition-colors text-xs font-semibold uppercase tracking-[0.2em] order-1 md:order-2 group"
          >
            Back to Top
            <div className="w-8 h-8 rounded-full border border-[var(--border)] flex items-center justify-center group-hover:border-[var(--primary)]/20 group-hover:bg-[var(--primary)]/5 transition-all">
              <ArrowUpRight className="w-3.5 h-3.5 -rotate-45" />
            </div>
          </button>
        </div>
      </div>
    </footer>
  );
}
