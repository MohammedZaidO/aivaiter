"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, HelpCircle } from "lucide-react";

const faqs = [
  {
    question: "What languages does AIVaiter support?",
    answer: "AIVaiter natively supports English, Arabic, Hindi, and Roman-Hindi. Our AI automatically detects the guest's language and responds in the same language, making it perfect for Dubai's multicultural dining scene.",
  },
  {
    question: "How long does it take to set up?",
    answer: "Most restaurants are live within 24-48 hours. We handle the entire setup process including menu integration, booking rules configuration, and staff training. Your team can start capturing reservations immediately.",
  },
  {
    question: "Can AIVaiter handle complex group bookings?",
    answer: "Absolutely. AIVaiter is designed to handle everything from intimate dinners for two to large corporate events and wedding receptions. It can capture dietary requirements, special requests, and deposit information automatically.",
  },
  {
    question: "What happens during peak hours when lines are busy?",
    answer: "AIVaiter operates 24/7 and never gets busy. During peak hours, it handles overflow calls that your staff can't answer, ensuring no reservation opportunity is lost. All captured bookings are synced to your system in real-time.",
  },
  {
    question: "Is my data secure?",
    answer: "This interactive demo runs locally with synthetic restaurant data stored in SQLite and does not collect real guest payment or production records. A live restaurant deployment requires venue-configured TLS, access controls, data retention policies, and applicable UAE/GDPR compliance review.",
  },
  {
    question: "Do I need technical knowledge to use AIVaiter?",
    answer: "Not at all. AIVaiter is designed for restaurant owners, not tech experts. Our team handles all technical setup, and you'll have a dedicated account manager for ongoing support. Changes to menu, timings, or policies can be made through a simple dashboard.",
  },
];

export default function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section id="faq" className="py-24 bg-[var(--surface-low)] relative overflow-hidden">
      <div className="container mx-auto px-6">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 mb-6 rounded-full bg-[var(--background)]/80 backdrop-blur-sm border border-[var(--border)] text-sm text-[var(--primary)] shadow-sm">
            <HelpCircle className="w-4 h-4" />
            <span className="font-medium">Common Questions</span>
          </div>
          <h2 className="font-sans text-3xl md:text-5xl mb-4 text-[var(--foreground)]">Frequently Asked Questions</h2>
          <p className="text-[var(--foreground-secondary)] max-w-2xl mx-auto text-lg">
            Everything you need to know about AIVaiter and how it can transform your restaurant operations.
          </p>
        </div>

        <div className="max-w-3xl mx-auto space-y-3">
          {faqs.map((faq, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.05 }}
              className="bg-[var(--background)] border border-[var(--border)] rounded-xl overflow-hidden hover:border-[var(--primary)]/30 transition-all duration-300 shadow-sm"
            >
              <button
                onClick={() => toggleFAQ(idx)}
                className="w-full px-6 py-5 flex items-center justify-between text-left"
              >
                <span className="font-medium text-[var(--foreground)] pr-8">{faq.question}</span>
                <motion.div
                  animate={{ rotate: openIndex === idx ? 180 : 0 }}
                  transition={{ duration: 0.2 }}
                  className="shrink-0"
                >
                  <ChevronDown className="w-5 h-5 text-[var(--primary)]" />
                </motion.div>
              </button>
              
              <AnimatePresence>
                {openIndex === idx && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="px-6 pb-5 pt-0">
                      <p className="text-[var(--foreground-secondary)] leading-relaxed border-t border-[var(--border)] pt-4">
                        {faq.answer}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>

        {/* Still have questions CTA */}
        <div className="text-center mt-12">
          <p className="text-[var(--foreground-secondary)] text-sm mb-4">Still have questions?</p>
          <button
            onClick={() => window.dispatchEvent(new CustomEvent('open-enquiry'))}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--primary)] text-white font-medium rounded-lg hover:bg-[var(--primary-dark)] transition-all shadow-sm"
          >
            Contact Our Team
          </button>
        </div>
      </div>
    </section>
  );
}
