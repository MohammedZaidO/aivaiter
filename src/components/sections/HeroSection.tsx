import { ArrowRight, Phone, Calendar, TrendingUp } from "lucide-react";

interface HeroSectionProps {
  onEnquiry: () => void;
  onViewPlans: () => void;
}

export default function HeroSection({ onEnquiry, onViewPlans }: HeroSectionProps) {
  return (
    <section className="relative min-h-[85vh] flex items-center pt-20 pb-16 overflow-hidden">
      {/* Background element */}
      <div className="absolute inset-0 z-0">
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-[var(--primary)]/5 blur-[120px] rounded-full" />
        <div className="absolute bottom-1/4 right-1/4 w-[600px] h-[600px] bg-[var(--primary-light)]/3 blur-[150px] rounded-full" />
      </div>

      <div className="w-full px-6 lg:px-8 max-w-7xl mx-auto relative z-10">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 mb-6 rounded-full bg-[var(--primary)]/10 border border-[var(--primary)]/20 text-xs font-medium text-[var(--primary)]">
              <span className="w-2 h-2 rounded-full bg-[var(--primary)] animate-pulse"></span>
              Restaurant Voice & Chat Concierge
            </div>
            
            <h1 className="font-sans text-4xl md:text-5xl lg:text-6xl leading-[1.1] tracking-tight mb-6 text-[var(--foreground)]">
              Your restaurant,<br />
              <span className="text-[var(--primary)]">answered 24/7</span>
            </h1>
            
            <p className="text-lg text-[var(--foreground-secondary)] mb-8 max-w-xl leading-relaxed">
              AIVaiter is a restaurant voice and chat concierge prototype designed to answer menu questions, capture reservation requests, and surface useful conversation patterns for staff.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 mb-12">
              <button 
                onClick={onEnquiry}
                className="px-6 py-3 bg-[var(--primary)] text-white font-semibold rounded-lg hover:bg-[var(--primary-dark)] transition-all flex items-center justify-center gap-2 shadow-lg shadow-[var(--primary)]/20"
              >
                Request Demo
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={onViewPlans}
                className="px-6 py-3 bg-[var(--background)] border border-[var(--border)] hover:border-[var(--primary)]/50 text-[var(--foreground)] font-medium rounded-lg transition-all"
              >
                Learn More
              </button>
            </div>

            {/* Key capabilities */}
            <div className="flex gap-8 border-t border-[var(--border)] pt-8">
              <div>
                <div className="text-3xl font-bold text-[var(--foreground)]">24/7</div>
                <div className="text-sm text-[var(--foreground-secondary)]">Always available</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-[var(--foreground)]">4</div>
                <div className="text-sm text-[var(--foreground-secondary)]">Languages supported</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-[var(--foreground)]">AI</div>
                <div className="text-sm text-[var(--foreground-secondary)]">Powered assistant</div>
              </div>
            </div>
          </div>

          {/* Right side - Interactive demo preview */}
          <div className="relative hidden lg:block">
            <div className="bg-[var(--background)] rounded-2xl border border-[var(--border)] shadow-xl p-6 max-w-md ml-auto">
              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[var(--border)]">
                <div className="w-10 h-10 rounded-xl bg-[var(--primary)] flex items-center justify-center">
                  <span className="text-white font-semibold text-sm">A</span>
                </div>
                <div>
                  <div className="font-semibold text-[var(--foreground)]">Incoming Call</div>
                  <div className="text-xs text-[var(--foreground-secondary)]">+971 50 123 4567</div>
                </div>
                <div className="ml-auto px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-medium">
                  Answered
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[var(--surface-low)] flex items-center justify-center text-[var(--foreground-secondary)] text-xs">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm text-[var(--foreground)] mb-1">"Do you have a table for 4 tonight at 8?"</div>
                    <div className="text-xs text-[var(--foreground-secondary)]">Guest inquiry in English</div>
                  </div>
                </div>
                
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[var(--primary)] flex items-center justify-center text-white text-xs">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm text-[var(--foreground)] mb-1">"Yes, we have availability. I've reserved Table 12 for you."</div>
                    <div className="text-xs text-[var(--primary)] font-medium">Booking confirmed</div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[var(--border)]">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[var(--foreground-secondary)]">Response time</span>
                  <span className="font-semibold text-[var(--foreground)]">2.3 seconds</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
