"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { TrendingUp, Calculator, ArrowRight, CheckCircle2 } from "lucide-react";

export default function ROICalculatorSection() {
  const [monthlyReservations, setMonthlyReservations] = useState(500);
  const [avgOrderValue, setAvgOrderValue] = useState(200);
  const [missedCallsRate, setMissedCallsRate] = useState(25);

  const calculateROI = () => {
    const missedReservations = (monthlyReservations * missedCallsRate) / 100;
    const recoveredRevenue = missedReservations * avgOrderValue * 0.6;
    const annualRevenue = recoveredRevenue * 12;
    
    return {
      missedReservations: Math.round(missedReservations),
      recoveredRevenue: Math.round(recoveredRevenue),
      annualRevenue: Math.round(annualRevenue),
    };
  };

  const results = calculateROI();

  return (
    <section id="roi" className="py-24 bg-[var(--surface-low)] relative overflow-hidden">
      <div className="container mx-auto px-6 relative z-10">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 mb-6 rounded-full bg-[var(--background)]/80 backdrop-blur-sm border border-[var(--border)] text-sm text-[var(--primary)] shadow-sm">
            <Calculator className="w-4 h-4" />
            <span className="font-medium">ROI Calculator</span>
          </div>
          <h2 className="font-sans text-3xl md:text-5xl mb-4 text-[var(--foreground)]">Potential Revenue Recovery</h2>
          <p className="text-[var(--foreground-secondary)] max-w-2xl mx-auto text-lg">
            This is an illustrative calculator showing potential revenue recovery from missed calls. Actual results depend on restaurant-specific factors and require a measured pilot.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-12 max-w-6xl mx-auto items-start">
          {/* Calculator Inputs */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="bg-[var(--background)] p-8 rounded-2xl border border-[var(--border)] shadow-sm"
          >
            <h3 className="font-sans text-xl font-semibold mb-8 text-[var(--foreground)]">Your Restaurant Metrics</h3>
            
            <div className="space-y-8">
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-3">
                  Monthly Reservations
                </label>
                <input
                  type="range"
                  min="100"
                  max="2000"
                  step="50"
                  value={monthlyReservations}
                  onChange={(e) => setMonthlyReservations(Number(e.target.value))}
                  className="w-full h-2 bg-[var(--surface-highest)] rounded-lg appearance-none cursor-pointer accent-[var(--primary)]"
                />
                <div className="flex justify-between mt-2 text-sm text-[var(--foreground-secondary)]">
                  <span>100</span>
                  <span className="text-[var(--primary)] font-semibold">{monthlyReservations}</span>
                  <span>2,000</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-3">
                  Average Order Value (AED)
                </label>
                <input
                  type="range"
                  min="50"
                  max="500"
                  step="10"
                  value={avgOrderValue}
                  onChange={(e) => setAvgOrderValue(Number(e.target.value))}
                  className="w-full h-2 bg-[var(--surface-highest)] rounded-lg appearance-none cursor-pointer accent-[var(--primary)]"
                />
                <div className="flex justify-between mt-2 text-sm text-[var(--foreground-secondary)]">
                  <span>AED 50</span>
                  <span className="text-[var(--primary)] font-semibold">AED {avgOrderValue}</span>
                  <span>AED 500</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-3">
                  Missed Calls Rate (%)
                </label>
                <input
                  type="range"
                  min="10"
                  max="50"
                  step="5"
                  value={missedCallsRate}
                  onChange={(e) => setMissedCallsRate(Number(e.target.value))}
                  className="w-full h-2 bg-[var(--surface-highest)] rounded-lg appearance-none cursor-pointer accent-[var(--primary)]"
                />
                <div className="flex justify-between mt-2 text-sm text-[var(--foreground-secondary)]">
                  <span>10%</span>
                  <span className="text-[var(--primary)] font-semibold">{missedCallsRate}%</span>
                  <span>50%</span>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Results Display */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="space-y-6"
          >
            <div className="bg-gradient-to-br from-[var(--primary)] to-[var(--primary-dark)] p-8 rounded-2xl text-white relative overflow-hidden shadow-lg">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full blur-2xl" />
              
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp className="w-5 h-5" />
                  <span className="text-sm uppercase tracking-wider">Annual Revenue Recovery</span>
                </div>
                <div className="text-5xl font-sans font-bold mb-2">
                  AED {results.annualRevenue.toLocaleString()}
                </div>
                <p className="text-white/80 text-sm">Potential revenue recovered with AIVaiter</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-[var(--background)] p-6 rounded-xl border border-[var(--border)] shadow-sm">
                <div className="text-sm text-[var(--foreground-secondary)] mb-2">Missed Reservations/Month</div>
                <div className="text-2xl font-sans font-semibold text-[var(--foreground)]">{results.missedReservations}</div>
              </div>
              <div className="bg-[var(--background)] p-6 rounded-xl border border-[var(--border)] shadow-sm">
                <div className="text-sm text-[var(--foreground-secondary)] mb-2">Monthly Recovery</div>
                <div className="text-2xl font-sans font-semibold text-[var(--primary)]">AED {results.recoveredRevenue.toLocaleString()}</div>
              </div>
            </div>

            <div className="bg-[var(--primary)]/10 p-6 rounded-xl border border-[var(--primary)]/20">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-[var(--foreground-secondary)] mb-1">Illustrative Example</div>
                  <div className="text-lg font-sans font-semibold text-[var(--primary)]">Hypothetical Scenario</div>
                </div>
                <div className="w-12 h-12 bg-[var(--primary)] rounded-full flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>

            <div className="bg-[var(--background)] p-6 rounded-xl border border-[var(--border)] shadow-sm">
              <h4 className="font-semibold mb-4 text-[var(--foreground)]">Prototype Capabilities</h4>
              <ul className="space-y-3 text-sm text-[var(--foreground-secondary)]">
                {['Menu Q&A via chat', 'Reservation request capture', 'Multilingual support (EN/AR/HI/FR)', 'Voice mode (Web Speech API)', 'Demo data persistence'].map((item, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[var(--primary)]" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <button
              onClick={() => window.dispatchEvent(new CustomEvent('open-enquiry', { detail: { plan: 'Professional' } }))}
              className="w-full py-4 bg-[var(--primary)] text-white font-semibold rounded-xl hover:bg-[var(--primary-dark)] transition-all flex items-center justify-center gap-2 shadow-lg shadow-[var(--primary)]/20"
            >
              Request Demo <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
