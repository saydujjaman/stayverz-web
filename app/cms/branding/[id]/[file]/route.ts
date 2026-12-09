import { serverEnv } from "@/config/env";
import { readMediaFile } from "@/mocks/cms/store";
import { mockBrandAsset } from "@/services/mock/branding";

/**
 * Development only: serves brand files uploaded to the mock store. In API
 * mode brand URLs point at the backend's storage/CDN and this route is a 404.
 * SVG is served with a CSP that blocks scripts even if one slipped through.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; file: string }> }): Promise<Response> {
  if (serverEnv.dataSource !== "mock") return new Response(null, { status: 404 });
  const { id } = await params;
  const asset = mockBrandAsset(id);
  const bytes = asset ? readMediaFile(id) : null;
  if (!asset || !bytes) return new Response(null, { status: 404 });
  return new Response(new Blob([new Uint8Array(bytes)], { type: asset.mimeType }), {
    headers: { "Content-Type": asset.mimeType, "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" },
  });
}
