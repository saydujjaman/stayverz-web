import "server-only";

import { apiRequest } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { isApiError } from "@/lib/api/errors";
import { arrayOf, parse, type Validator } from "@/lib/api/schema";
import type { MutationContext } from "@/types/admin";
import type { BrandAsset, BrandingState, BrandRevision, BrandRevisionSummary, PublicBranding } from "@/types/branding";
import type { BrandingService, PublicBrandingService } from "../branding-contract";

/*
 * Branding over the Node.js API (Package 4, PROPOSED endpoints in
 * docs/backend/admin_doc_4/BRANDING_API_SPECIFICATION.md).
 */

const e = endpoints.branding;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function shaped<T>(...keys: string[]): Validator<T> {
  return (value): value is T => isRecord(value) && keys.every((key) => key in value);
}

const state = shaped<BrandingState>("draft", "published", "version", "publishedRevision", "unpublishedChanges");
const revisionSummary = shaped<BrandRevisionSummary>("id", "number", "kind", "publishedAt");
const revision = shaped<BrandRevision>("id", "number", "kind", "config");
const asset = shaped<BrandAsset>("id", "slot", "url", "mimeType", "width", "height");
const publicBranding = shaped<PublicBranding>("displayName", "colors", "logo", "favicon", "pwaIcon", "ogImage", "email");

async function send<T>(method: "POST" | "PUT", path: string, validator: Validator<T>, ctx: MutationContext, body: Record<string, unknown> = {}): Promise<T> {
  return parse(validator, await apiRequest(path, { method, body: { ...body, reason: ctx.reason } }));
}

export const httpBrandingService: BrandingService = {
  get: async () => parse(state, await apiRequest(e.state)),
  saveDraft: (input, baseVersion, ctx) => send("PUT", e.draft, state, ctx, { ...input, baseVersion }),
  discardDraft: (ctx) => send("POST", e.discard, state, ctx),
  publish: (baseVersion, ctx) => send("POST", e.publish, state, ctx, { baseVersion }),
  revisions: async () => parse(arrayOf(revisionSummary), await apiRequest(e.revisions)),
  revision: async (id) => {
    try {
      return parse(revision, await apiRequest(e.revision(id)));
    } catch (error) {
      if (isApiError(error) && error.code === "not_found") return null;
      throw error;
    }
  },
  rollback: (id, ctx) => send("POST", e.rollback(id), state, ctx),
  upload: async (slot, file, ctx) => {
    const form = new FormData();
    form.set("slot", slot);
    form.set("file", file);
    form.set("reason", ctx.reason);
    return parse(asset, await apiRequest(e.assets, { method: "POST", body: form }));
  },
};

export const httpPublicBrandingService: PublicBrandingService = {
  get: async () => parse(publicBranding, await apiRequest(e.publicBranding, { authenticated: false })),
};
