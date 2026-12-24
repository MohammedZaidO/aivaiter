'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Moon, Sun, Globe, UtensilsCrossed, LayoutDashboard, QrCode } from 'lucide-react';
import { useAppContext } from './AppProviders';

export function TopNav() {
  const pathname = usePathname();
  const { lang, setLang, theme, toggleTheme } = useAppContext();
  const isAr = lang === 'ar';

  const navItems = [
    { href: '/', label: isAr ? 'الضيوف والقائمة' : 'Guest Concierge', icon: UtensilsCrossed },
    { href: '/table/T4', label: isAr ? 'طلب الطاولة' : 'Table QR (T4)', icon: QrCode },
    { href: '/dashboard', label: isAr ? 'مركز العمليات' : 'Operations', icon: LayoutDashboard },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-baseline gap-2.5 focus:outline-none">
            <span className="font-display text-2xl font-semibold tracking-tight text-[var(--ink)]">
              AIVaiter
            </span>
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
              {isAr ? 'بيانات تجريبية' : 'Synthetic Demo'}
            </span>
          </Link>
        </div>

        <nav aria-label="Primary" className="flex items-center gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  active
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLang(isAr ? 'en' : 'ar')}
            aria-label={isAr ? 'Switch to English' : 'التبديل إلى العربية'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-muted)]"
          >
            <Globe className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>{isAr ? 'EN' : 'العربية'}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--ink)] transition-colors hover:bg-[var(--surface-muted)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
