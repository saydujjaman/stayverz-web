import { serverEnv } from "@/config/env";
import { cmsApi } from "@/lib/api/cms";
import { readMediaFile } from "@/mocks/cms/store";

/**
 * Development only: serves images uploaded to the mock media store. In API
 * mode media URLs point at the backend's storage/CDN and this route is a 404,
 * so nothing here can stand in for the real delivery path.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; file: string }> }): Promise<Response> {
  if (serverEnv.dataSource !== "mock") return new Response(null, { status: 404 });
  const { id } = await params;
  const media = await cmsApi().media.get(id);
  const bytes = media ? readMediaFile(id) : null;
  if (!media || !bytes) return new Response(null, { status: 404 });
  return new Response(new Blob([new Uint8Array(bytes)], { type: media.mimeType }), {
    headers: { "Content-Type": media.mimeType, "Cache-Control": "private, max-age=60", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" },
  });
}
