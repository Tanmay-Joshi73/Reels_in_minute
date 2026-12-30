import type { Metadata, Viewport } from "next";
import { Inter_Tight, JetBrains_Mono, Montserrat } from "next/font/google";
import "./globals.css";
import { Footer } from "@/src/components/site/Footer";
import { WhatsAppButton } from "@/src/components/site/WhatsAppButton";
import { SmoothScroll } from "@/src/components/motion/SmoothScroll";
import { site } from "@/src/content/siteContent";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["700", "800"],
  style: ["italic", "normal"],
  variable: "--font-montserrat",
  display: "swap",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter-tight",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#0e0e10",
  width: "device-width",
  initialScale: 1,
};

const description =
  "Pune’s first instant content service. We shoot, edit and post on site, and hand over finished reels within 10 to 15 minutes after your event ends.";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "Reels in Minutes · Instant event reels in Pune",
    template: "%s · Reels in Minutes",
  },
  description,
  keywords: [
    "instant reels Pune",
    "event reels Pune",
    "same-day event videography",
    "on-site video editing",
    "drone reels Pune",
    "corporate reels Pune",
    "industrial videography MIDC",
    "wedding reels Pune",
    "Reels in Minutes",
    "Reddy Arts Media LLP",
  ],
  applicationName: site.name,
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  publisher: site.legalName,
  category: "Video production",
  alternates: { canonical: "/" },
  formatDetection: { telephone: false, email: false, address: false },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-video-preview": -1, "max-snippet": -1 },
  },
  appleWebApp: { capable: true, title: site.name, statusBarStyle: "black-translucent" },
  openGraph: {
    title: "Reels in Minutes · Your reel is live before you leave",
    description,
    url: site.url,
    siteName: site.name,
    images: [{ url: "/images/og-image.jpg", width: 1200, height: 630, alt: "Reels in Minutes" }],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Reels in Minutes · Your reel is live before you leave",
    description,
    images: [{ url: "/images/og-image.jpg", alt: "Reels in Minutes" }],
  },
  verification: {
    // Business profile ownership check for reelsinminutes.com (tag expires Dec 31, 2026).
    other: { "business-profile-verification": "kvNamp8uXchEl_AtkUOtW4JDFt8EyjH0aKOhrUxked4" },
  },
  // favicon.ico, icon.png and apple-icon.png in app/ are picked up by file convention.
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "@id": `${site.url}/#business`,
  name: site.name,
  legalName: site.legalName,
  url: site.url,
  telephone: "+918180972669",
  email: site.contact.email,
  description,
  logo: `${site.url}/icon-512.png`,
  image: `${site.url}/images/og-image.jpg`,
  areaServed: "Pune",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Pune",
    addressRegion: "Maharashtra",
    addressCountry: "IN",
  },
  founder: site.founders.map((name) => ({ "@type": "Person", name })),
  parentOrganization: { "@type": "Organization", name: site.parent.name, foundingDate: site.parent.since },
  sameAs: [site.contact.instagramUrl, site.contact.linkedinUrl],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${montserrat.variable} ${interTight.variable} ${jetbrainsMono.variable} overflow-x-clip antialiased`}>
      <body className="min-h-screen overflow-x-clip bg-ink text-bone">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded focus:bg-bone focus:px-4 focus:py-2 focus:text-ink"
        >
          Skip to content
        </a>
        <SmoothScroll>
          <main id="main">{children}</main>
          <Footer />
          <WhatsAppButton />
        </SmoothScroll>
      </body>
    </html>
  );
}
