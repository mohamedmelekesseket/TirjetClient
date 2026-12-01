import type { Metadata, Viewport } from "next";
import "./globals.css";
import PageTransition from "@/components/PageTransition";
import Providers from "@/components/Providers";
import LayoutWrapper from "@/components/LayoutWrapper";
import AppToaster from "@/components/AppToaster";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import { fontDisplay, fontSans } from "@/lib/font";
import { Analytics } from '@vercel/analytics/react';

export const metadata = {
  title: "Tirjet",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,        // ← add this
  userScalable: false,    // ← add this
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="fr"
      data-scroll-behavior="smooth"
      className={`site-root ${fontSans.variable} ${fontDisplay.variable}`}
    >
      <body
        className={`site-body ${fontSans.className}`}
        suppressHydrationWarning
      >
        <Providers>
          <LayoutWrapper>
            <div className="site-main">
              <PageTransition>{children}</PageTransition>
            </div>
          </LayoutWrapper>
          <AppToaster />
        </Providers>

        <Analytics />
        <AnalyticsTracker />
      </body>
    </html>
  );
}