import type { AiStreamEvent } from "@/types/ai";

const encoder = new TextEncoder();

/** One server-sent event frame: `data: <json>\n\n`. */
export function encodeEvent(event: AiStreamEvent): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(event)}\n\n`);
}

function isEvent(value: unknown): value is AiStreamEvent {
  if (typeof value !== "object" || value === null || !("type" in value)) return false;
  const { type } = value;
  if (type === "done") return true;
  if (type === "token") return "text" in value && typeof value.text === "string";
  if (type === "error") return "message" in value && typeof value.message === "string" && "code" in value && typeof value.code === "string";
  return false;
}

/** Reads an SSE byte stream and yields each well-formed `AiStreamEvent`; other lines are ignored. */
export async function* readEvents(stream: ReadableStream<Uint8Array>): AsyncGenerator<AiStreamEvent> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const data = frame
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trimStart())
          .join("\n");
        if (data) {
          try {
            const parsed: unknown = JSON.parse(data);
            if (isEvent(parsed)) yield parsed;
          } catch {
            // A malformed frame is skipped; the stream continues.
          }
        }
        boundary = buffer.indexOf("\n\n");
      }
    }
  } finally {
    reader.releaseLock();
  }
}
