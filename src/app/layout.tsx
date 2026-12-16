import type { Metadata } from "next";
import { headers } from "next/headers";
import Script from "next/script";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeContext";
import { LanguageProvider } from "@/components/LanguageContext";
import { PublicDataProvider } from "@/components/PublicDataContext";
import { PublicShell } from "@/components/PublicShell";
import { PwaRegister } from "@/components/PwaRegister";
import { FirebaseAppCheck } from "@/components/FirebaseAppCheck";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { fetchPublicSiteBundle } from "@/lib/public-data";
import { resolveSiteUrl } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const hdrs = headers();
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  const proto = hdrs.get("x-forwarded-proto") || "https";
  const requestOrigin = host ? `${proto}://${host}` : "";

  const bundle = await fetchPublicSiteBundle();
  const settings = bundle.settings;
  const academyName = (settings?.academyName || "Online Quran Academy").trim();
  const siteUrl = resolveSiteUrl(settings?.siteUrl, requestOrigin) || "https://example.com";
  const defaultTitle =
    settings?.siteTitle || `${academyName} | Online Quran Academy & Islamic Education`;
  const description =
    settings?.metaDescription ||
    "Learn Quran online with personalized one-to-one lessons in Nazra, Noorani Qaida, Tajweed, Hifz, Tafseer, and Arabic for children and adults worldwide.";
  const iconUrl = settings?.faviconUrl || settings?.logoUrl || "/favicon.jpg";

  let safeBase: URL;
  try {
    safeBase = new URL(siteUrl);
  } catch {
    safeBase = new URL("https://example.com");
  }

  return {
    manifest: "/manifest.webmanifest",
    metadataBase: safeBase,
    alternates: {
      canonical: "./",
    },
    title: {
      default: defaultTitle,
      template: `%s | ${academyName}`,
    },
    description,
    keywords: [
      "Online Quran Academy",
      "Learn Quran Online",
      "Online Quran Classes for Kids",
      "Quran with Tajweed",
      "Online Hifz Classes",
      "Quran Classes for Adults",
      "Noorani Qaida Online",
      "Female Quran Teacher Online",
      "Islamic Studies Online",
      academyName,
    ],
    authors: [{ name: academyName }],
    openGraph: {
      title: defaultTitle,
      description,
      url: siteUrl,
      siteName: academyName,
      locale: "en_US",
      type: "website",
      images: [
        {
          url: "/og-image.jpg",
          width: 1200,
          height: 630,
          alt: academyName,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description,
      images: ["/og-image.jpg"],
    },
    icons: {
      icon: iconUrl,
      shortcut: iconUrl,
      apple: settings?.logoUrl || "/icon-192.png",
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialBundle = await fetchPublicSiteBundle();
  const gaId = (process.env.NEXT_PUBLIC_GA_ID || "").trim();

  return (
    <html lang="en" className="scroll-smooth" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('humna_theme');
                  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                  if (saved === 'dark' || (!saved && prefersDark)) {
                    document.documentElement.classList.add('dark');
                    document.documentElement.setAttribute('data-theme', 'dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.setAttribute('data-theme', 'light');
                  }
                  var savedLang = localStorage.getItem('humna_lang') || localStorage.getItem('academy_lang');
                  if (savedLang === 'ur' || savedLang === 'ar') {
                    document.documentElement.lang = savedLang;
                    document.documentElement.dir = 'rtl';
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
        {gaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${gaId}');`}
            </Script>
          </>
        )}
      </head>
      <body className="min-h-screen flex flex-col font-sans transition-colors duration-200">
        <FirebaseAppCheck />
        <ThemeProvider>
          <LanguageProvider>
            <PublicDataProvider initialBundle={initialBundle}>
              <PwaRegister />
              <PublicShell>{children}</PublicShell>
            </PublicDataProvider>
          </LanguageProvider>
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
