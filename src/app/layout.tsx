import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans, IBM_Plex_Mono, Noto_Sans_Arabic } from 'next/font/google';
import './globals.css';
import { AppProviders } from '@/components/hospitality/AppProviders';

const displayFont = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
});

const bodyFont = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
});

const monoFont = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-code',
});

const arabicFont = Noto_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arabic',
});

export const metadata: Metadata = {
  title: 'AIVaiter — Hospitality Intelligence Platform',
  description:
    'Multilingual guest concierge, verified-allergen menu intelligence, transactional table allocation, atomic inventory ordering, and hospitality operations command center.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable} ${arabicFont.variable}`}
    >
      <body className="min-h-screen antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
