import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getBranding } from "@/lib/api/branding";

/** PWA manifest from the published branding (name, icons, colours). */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const branding = await getBranding();
  return {
    name: branding.displayName,
    short_name: branding.shortName,
    description: siteConfig.description,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: branding.colors.primary,
    icons: [
      { src: branding.pwaIcon.url, sizes: `${branding.pwaIcon.size}x${branding.pwaIcon.size}`, type: "image/png", purpose: "any" },
      { src: branding.appIcon.url, sizes: `${branding.appIcon.size}x${branding.appIcon.size}`, type: "image/png", purpose: "any" },
    ],
  };
}
