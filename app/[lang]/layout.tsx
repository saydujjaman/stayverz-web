import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Bengali } from "next/font/google";
import { siteConfig } from "@/config/site";
import { BUILT_IN_LOCALES } from "@/i18n/config";
import { getLanguageSettings } from "@/lib/i18n/registry";
import { getBranding } from "@/lib/api/branding";
import { getTheme } from "@/lib/api/theme";
import { BrandingProvider } from "@/lib/branding/client";
import { I18nProvider } from "@/lib/i18n/client";
import { getI18n } from "@/lib/i18n/server";
import { themeCss } from "@/lib/theme/resolve";
import "../globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-brand",
  display: "swap",
});

/**
 * Bangla text: Noto Sans Bengali, the family the Figma text styles use. Not
 * preloaded; browsers fetch it only when Bengali glyphs render (bn pages).
 */
const notoBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bengali",
  display: "swap",
  preload: false,
});

/** Site name, favicon, home-screen icon and default share image from the published branding. */
export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBranding();
  return {
    metadataBase: new URL(siteConfig.url),
    title: {
      default: branding.displayName,
      template: `%s · ${branding.displayName}`,
    },
    description: siteConfig.description,
    applicationName: branding.displayName,
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [{ url: branding.favicon.url, type: branding.favicon.mimeType }],
      apple: [{ url: branding.appIcon.url, sizes: `${branding.appIcon.size}x${branding.appIcon.size}`, type: "image/png" }],
    },
    openGraph: { siteName: branding.displayName, images: [{ url: branding.ogImage.url, width: branding.ogImage.width, height: branding.ogImage.height }] },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

/** Built-in languages are prerendered; languages added later by Admin render on first request. */
export async function generateStaticParams() {
  return BUILT_IN_LOCALES.map((lang) => ({ lang }));
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const [{ language, messages }, { languages }, theme, branding] = await Promise.all([getI18n(), getLanguageSettings(), getTheme(), getBranding()]);
  const css = themeCss(theme.overrides);
  return (
    <html lang={language.code} dir={language.direction} className={`${inter.variable} ${notoBengali.variable} h-full antialiased`}>
      <head>{css ? <style id="stayverz-theme">{css}</style> : null}</head>
      <body className="min-h-full">
        <I18nProvider language={language} languages={languages} messages={messages}>
          <BrandingProvider branding={branding}>{children}</BrandingProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
