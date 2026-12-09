"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { PublicBranding } from "@/types/branding";
import { defaultBrandConfig, resolveBranding } from "./rules";

const DEFAULT_BRANDING = resolveBranding(defaultBrandConfig(), 0, null);

const BrandingContext = createContext<PublicBranding>(DEFAULT_BRANDING);

/** Gives Client Components the published branding (resolved on the server by getBranding()). */
export function BrandingProvider({ branding, children }: { branding: PublicBranding; children: ReactNode }) {
  return <BrandingContext.Provider value={branding}>{children}</BrandingContext.Provider>;
}

/** The published branding, or the Stayverz defaults outside the provider. */
export function useBranding(): PublicBranding {
  return useContext(BrandingContext);
}
