import type { ContentMedia } from "@/types/cms";

/*
 * Browser side of media upload: measures the image, then sends it with
 * XMLHttpRequest (for real upload progress) to the console's upload route,
 * which forwards it to the backend (app/cms/media/route.ts). Nothing is
 * stored in the document until the API has answered with a media record.
 */

export const ACCEPTED_IMAGES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"] as const;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export class UploadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "UploadError";
  }
}

export async function measureImage(file: File): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}

function isMedia(value: unknown): value is ContentMedia {
  return typeof value === "object" && value !== null && "id" in value && "url" in value && "variants" in value;
}

export function uploadMedia(
  file: File,
  meta: { alt: string; caption: string; width: number; height: number },
  onProgress: (fraction: number) => void,
  options: { replaceId?: string; signal?: AbortSignal } = {},
): Promise<ContentMedia> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.set("file", file);
    form.set("alt", meta.alt);
    form.set("caption", meta.caption);
    form.set("width", String(meta.width));
    form.set("height", String(meta.height));
    if (options.replaceId) form.set("replaceId", options.replaceId);
    const request = new XMLHttpRequest();
    request.open("POST", "/cms/media");
    request.responseType = "json";
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.min(0.99, event.loaded / event.total));
    };
    request.onload = () => {
      const body: unknown = request.response;
      const data = typeof body === "object" && body !== null && "data" in body ? body.data : null;
      const message = typeof body === "object" && body !== null && "message" in body && typeof body.message === "string" ? body.message : "";
      if (request.status >= 200 && request.status < 300 && isMedia(data)) {
        onProgress(1);
        resolve(data);
      } else reject(new UploadError(message, request.status));
    };
    request.onerror = () => reject(new UploadError("", 0));
    request.onabort = () => reject(new UploadError("", -1));
    options.signal?.addEventListener("abort", () => request.abort(), { once: true });
    request.send(form);
  });
}
