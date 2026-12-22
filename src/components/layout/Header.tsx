"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Phone, Mail } from "lucide-react";
import { serviceConfig } from "@/data/restaurant";

export default function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { name: "Features", href: "#features" },
    { name: "Menu Intelligence", href: "#menu-intelligence" },
    { name: "ROI Calculator", href: "#roi" },
    { name: "Pricing", href: "#pricing" },
    { name: "Contact", href: "#contact" },
  ];

  const scrollTo = (href: string) => {
    setIsMobileMenuOpen(false);
    const element = document.querySelector(href);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  const openEnquiry = () => {
    window.dispatchEvent(new CustomEvent('open-enquiry'));
  };

  return (
    <>
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled
            ? "bg-[var(--background)]/80 backdrop-blur-xl border-b border-[var(--border)] shadow-sm"
            : "bg-transparent"
        }`}
      >
        <div className="w-full px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 max-w-7xl mx-auto">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[var(--primary)] flex items-center justify-center">
                <span className="text-white font-semibold text-lg">A</span>
              </div>
              <div className="hidden sm:block">
                <h1 className="font-sans text-lg font-semibold text-[var(--foreground)]">AIVaiter</h1>
              </div>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-8">
              {navLinks.map((link) => (
                <button
                  key={link.name}
                  onClick={() => scrollTo(link.href)}
                  className="text-sm text-[var(--foreground-secondary)] hover:text-[var(--primary)] transition-colors font-medium"
                >
                  {link.name}
                </button>
              ))}
            </nav>

            {/* CTA Button */}
            <div className="hidden md:flex items-center gap-4">
              <button
                onClick={openEnquiry}
                className="px-5 py-2.5 bg-[var(--primary)] text-white font-medium rounded-lg hover:bg-[var(--primary-dark)] transition-all shadow-sm"
              >
                Get Started
              </button>
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-[var(--surface-low)] transition-colors"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6 text-[var(--foreground)]" /> : <Menu className="w-6 h-6 text-[var(--foreground)]" />}
            </button>
          </div>
        </div>
      </motion.header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            className="fixed inset-0 z-50 md:hidden"
          >
            <div
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute right-0 top-0 bottom-0 w-72 bg-[var(--background)] p-6 overflow-y-auto shadow-xl"
            >
              <div className="flex justify-between items-center mb-8">
                <h2 className="font-sans text-lg font-semibold">Menu</h2>
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-2 rounded-lg hover:bg-[var(--surface-low)] transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <nav className="space-y-2 mb-8">
                {navLinks.map((link) => (
                  <button
                    key={link.name}
                    onClick={() => scrollTo(link.href)}
                    className="block w-full text-left px-4 py-3 rounded-lg hover:bg-[var(--surface-low)] transition-colors text-[var(--foreground)] font-medium"
                  >
                    {link.name}
                  </button>
                ))}
              </nav>

              <div className="space-y-4 pt-6 border-t border-[var(--border)]">
                <button
                  onClick={openEnquiry}
                  className="w-full py-3 bg-[var(--primary)] text-white font-medium rounded-lg hover:bg-[var(--primary-dark)] transition-all"
                >
                  Get Started
                </button>
                
                <div className="space-y-3 pt-4">
                  <a
                    href={`tel:${serviceConfig.phone}`}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg bg-[var(--surface-low)] hover:bg-[var(--surface-highest)] transition-colors text-[var(--foreground)]"
                  >
                    <Phone className="w-4 h-4 text-[var(--primary)]" />
                    <span className="text-sm">{serviceConfig.phone}</span>
                  </a>
                  <a
                    href={`mailto:${serviceConfig.email}`}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg bg-[var(--surface-low)] hover:bg-[var(--surface-highest)] transition-colors text-[var(--foreground)]"
                  >
                    <Mail className="w-4 h-4 text-[var(--primary)]" />
                    <span className="text-sm">{serviceConfig.email}</span>
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
