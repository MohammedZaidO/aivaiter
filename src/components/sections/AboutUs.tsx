"use client";

import { motion } from "framer-motion";
import { MapPin, Mail, Phone, Building2, Target, Users, Award } from "lucide-react";
import { serviceConfig } from "@/data/restaurant";

export default function AboutUsSection() {
  return (
    <section className="py-24 bg-[var(--background)] relative overflow-hidden">
      <div className="container mx-auto px-6 relative z-10">
        <div className="grid lg:grid-cols-2 gap-16 max-w-6xl mx-auto items-center">
          {/* Content Side */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 mb-6 rounded-full bg-[var(--surface-low)] border border-[rgba(0,122,255,0.15)] text-sm text-[var(--primary)] shadow-sm">
              <Building2 className="w-4 h-4" />
              <span className="font-medium">About AIVaiter</span>
            </div>
            
            <h2 className="font-sans text-3xl md:text-5xl mb-6 text-[var(--foreground)]">
              Pioneering AI Hospitality in Dubai
            </h2>
            
            <p className="text-[var(--foreground-secondary)] text-lg mb-8 leading-relaxed">
              Founded with a vision to revolutionize the Middle Eastern hospitality industry, AIVaiter combines cutting-edge AI technology with deep understanding of local dining culture. We're not just building software—we're crafting experiences that honor the tradition of Arabian hospitality while embracing the future.
            </p>

            <p className="text-[var(--foreground-secondary)] mb-10 leading-relaxed">
              Our team of AI engineers and hospitality experts work from our Dubai headquarters to deliver solutions that understand the nuances of multilingual guest interactions, cultural preferences, and the high standards expected by Dubai's discerning diners.
            </p>

            {/* Values */}
            <div className="grid grid-cols-3 gap-6 mb-10">
              <div className="text-center">
                <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center text-[var(--primary)]">
                  <Target className="w-6 h-6" />
                </div>
                <h4 className="font-semibold text-sm mb-1 text-[var(--foreground)]">Innovation</h4>
                <p className="text-xs text-[var(--foreground-secondary)]">Leading AI tech</p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center text-[var(--primary)]">
                  <Users className="w-6 h-6" />
                </div>
                <h4 className="font-semibold text-sm mb-1 text-[var(--foreground)]">Hospitality</h4>
                <p className="text-xs text-[var(--foreground-secondary)]">Guest-first approach</p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center text-[var(--primary)]">
                  <Award className="w-6 h-6" />
                </div>
                <h4 className="font-semibold text-sm mb-1 text-[var(--foreground)]">Excellence</h4>
                <p className="text-xs text-[var(--foreground-secondary)]">Premium quality</p>
              </div>
            </div>

            {/* Contact Info */}
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-[var(--surface-low)] border border-[var(--border)] flex items-center justify-center text-[var(--primary)]">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-[var(--foreground-secondary)]">Dubai Office</p>
                  <p className="font-medium text-[var(--foreground)]">{serviceConfig.address}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-[var(--surface-low)] border border-[var(--border)] flex items-center justify-center text-[var(--primary)]">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-[var(--foreground-secondary)]">Phone</p>
                  <p className="font-medium text-[var(--foreground)]">{serviceConfig.phone}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-[var(--surface-low)] border border-[var(--border)] flex items-center justify-center text-[var(--primary)]">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-[var(--foreground-secondary)]">Email</p>
                  <p className="font-medium text-[var(--foreground)]">{serviceConfig.email}</p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Visual Side */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="relative"
          >
            <div className="bg-[var(--surface-low)] rounded-3xl p-8 border border-[var(--border)] shadow-sm relative overflow-hidden">
              <div className="relative z-10">
                <div className="text-center mb-8">
                  <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-[var(--primary)] flex items-center justify-center">
                    <span className="text-white text-3xl font-bold">A</span>
                  </div>
                  <h3 className="font-sans text-2xl font-semibold mb-2 text-[var(--foreground)]">{serviceConfig.brand}</h3>
                  <p className="text-[var(--foreground-secondary)] text-sm">{serviceConfig.role}</p>
                </div>

                <div className="space-y-4">
                  <div className="bg-[var(--background)] p-6 rounded-2xl border border-[var(--border)] shadow-sm">
                    <div className="text-4xl font-sans font-bold text-[var(--primary)] mb-2">4</div>
                    <p className="text-[var(--foreground-secondary)] text-sm">Languages in Demo (EN, AR, HI, FR)</p>
                  </div>

                  <div className="bg-[var(--background)] p-6 rounded-2xl border border-[var(--border)] shadow-sm">
                    <div className="text-4xl font-sans font-bold text-[var(--primary)] mb-2">24/7</div>
                    <p className="text-[var(--foreground-secondary)] text-sm">Automated Demo Assistant</p>
                  </div>

                  <div className="bg-[var(--background)] p-6 rounded-2xl border border-[var(--border)] shadow-sm">
                    <div className="text-4xl font-sans font-bold text-[var(--primary)] mb-2">SQLite</div>
                    <p className="text-[var(--foreground-secondary)] text-sm">Local Prototype Persistence (Demo Data)</p>
                  </div>
                </div>

                <div className="mt-8 p-4 rounded-xl bg-[var(--primary)]/10 border border-[var(--primary)]/20 text-center">
                  <p className="text-sm text-[var(--foreground-secondary)] mb-2">Founded by</p>
                  <p className="font-semibold text-[var(--primary)]">{serviceConfig.founder}</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
