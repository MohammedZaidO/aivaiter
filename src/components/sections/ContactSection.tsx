"use client";

import { useState } from "react";
import { restaurantConfig, serviceConfig } from "@/data/restaurant";
import { motion } from "framer-motion";
import { Phone, Mail, MapPin, Send, Headset, User, Sparkles } from "lucide-react";

export default function ContactSection() {
  const [formState, setFormState] = useState({ name: "", email: "", message: "" });
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Simulate submission
    setIsSubmitted(true);
    setTimeout(() => setIsSubmitted(false), 5000);
  };

  return (
    <section id="contact" className="py-24 relative bg-[var(--background)]">
      <div className="container mx-auto px-6">
        <div className="grid lg:grid-cols-2 gap-16 max-w-6xl mx-auto">
          
          {/* Info Side */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="font-sans text-3xl md:text-5xl mb-6 text-[var(--foreground)]">Service Enquiries</h2>
            <p className="text-[var(--foreground-secondary)] text-lg mb-10 leading-relaxed">
              Interested in implementing AIVaiter for your establishment? Reach out to discuss your specific requirements or request a custom setup.
            </p>

            <div className="space-y-8">
              <div className="flex gap-6 items-start">
                <div className="w-12 h-12 rounded-xl bg-[var(--surface-low)] flex items-center justify-center text-[var(--primary)] shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[var(--primary)] uppercase tracking-widest mb-1">Founder</h4>
                  <p className="text-[var(--foreground)]">{serviceConfig.founder}</p>
                </div>
              </div>

              <div className="flex gap-6 items-start">
                <div className="w-12 h-12 rounded-xl bg-[var(--surface-low)] flex items-center justify-center text-[var(--primary)] shrink-0">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[var(--primary)] uppercase tracking-widest mb-1">Direct Line</h4>
                  <p className="text-[var(--foreground)]">{serviceConfig.phone}</p>
                </div>
              </div>

              <div className="flex gap-6 items-start">
                <div className="w-12 h-12 rounded-xl bg-[var(--surface-low)] flex items-center justify-center text-[var(--primary)] shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[var(--primary)] uppercase tracking-widest mb-1">Business Email</h4>
                  <p className="text-[var(--foreground)]">{serviceConfig.email}</p>
                </div>
              </div>
            </div>

            <div className="mt-12 p-6 rounded-2xl bg-[var(--primary)]/5 border border-[var(--primary)]/10">
               <div className="flex items-center gap-3 mb-4">
                  <Sparkles className="w-5 h-5 text-[var(--primary)]" />
                  <h4 className="font-semibold text-[var(--foreground)]">Consultation</h4>
               </div>
               <p className="text-sm text-[var(--foreground-secondary)] mb-6 leading-relaxed">
                  We offer bespoke AI configurations tailored to your menu, booking rules, and guest interaction style.
               </p>
               <button 
                onClick={() => window.dispatchEvent(new CustomEvent('open-aivaiter'))}
                className="text-sm font-semibold text-[var(--primary)] hover:underline flex items-center gap-2"
               >
                  Try the Demo Concierge <Send className="w-3 h-3" />
               </button>
            </div>
          </motion.div>

          {/* Form Side */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="bg-[var(--surface-low)] p-8 md:p-10 rounded-3xl border border-[var(--border)] shadow-lg relative overflow-hidden"
          >
            {isSubmitted ? (
              <div className="text-center py-20">
                <div className="w-16 h-16 bg-green-500/10 text-green-500 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Send className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-sans font-semibold mb-2 text-[var(--foreground)]">Message Sent</h3>
                <p className="text-[var(--foreground-secondary)]">Thank you. Our hospitality team will be in touch shortly.</p>
              </div>
            ) : (
              <>
                <h3 className="font-sans text-2xl font-semibold mb-8 text-[var(--foreground)]">Direct Enquiry</h3>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Your Name</label>
                    <input
                      required
                      type="text"
                      className="w-full bg-[var(--surface-low)] border border-[var(--border)] rounded-xl px-4 py-3 outline-none focus:border-[var(--primary)]/50 transition-all"
                      placeholder="e.g. Rahul Sharma"
                      value={formState.name}
                      onChange={e => setFormState({...formState, name: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Email Address</label>
                    <input
                      required
                      type="email"
                      className="w-full bg-[var(--surface-low)] border border-[var(--border)] rounded-xl px-4 py-3 outline-none focus:border-[var(--primary)]/50 transition-all"
                      placeholder="rahul@example.com"
                      value={formState.email}
                      onChange={e => setFormState({...formState, email: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Message</label>
                    <textarea
                      required
                      rows={4}
                      className="w-full bg-[var(--surface-low)] border border-[var(--border)] rounded-xl px-4 py-3 outline-none focus:border-[var(--primary)]/50 transition-all resize-none"
                      placeholder="Tell us about your event or enquiry..."
                      value={formState.message}
                      onChange={e => setFormState({...formState, message: e.target.value})}
                    />
                  </div>
                  <button 
                    type="submit"
                    className="w-full py-4 bg-[var(--primary)] text-white font-semibold rounded-xl hover:bg-[var(--primary-dark)] transition-all flex items-center justify-center gap-2"
                  >
                    Submit Enquiry <ArrowSend />
                  </button>
                </form>
              </>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function ArrowSend() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className="translate-x-1 group-hover:translate-x-2 transition-transform">
      <path d="M1 8H15M15 8L8 1M15 8L8 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
