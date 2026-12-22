import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import ChatWidget from "@/components/chat/ChatWidget";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "AIVaiter Dashboard | AI Restaurant Operations",
  description: "Manage your restaurant operations with AIVaiter's AI-powered dashboard. Track bookings, inventory, customer feedback, and chat analytics in real-time.",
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
      className={`${manrope.variable} h-full antialiased bg-background text-foreground`}
    >
      <body className="min-h-full overflow-x-hidden">
        <ChatWidget />
        {children}
      </body>
    </html>
  );
}
