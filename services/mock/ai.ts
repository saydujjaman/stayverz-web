import "server-only";

import { encodeEvent } from "@/lib/ai/sse";
import { assistantFor, descriptionDrafts } from "@/mocks/host/onboarding";
import type { AiStreamRequest } from "@/types/ai";
import type { AiService } from "../contracts";

function sampleText(request: AiStreamRequest): string {
  switch (request.task) {
    case "listing_description": {
      const options = descriptionDrafts[request.mode];
      return options[request.attempt % options.length] ?? options[0];
    }
    case "assistant_chat":
      return request.context === "dashboard" ? "This is a sample answer while the Assistant service is being connected." : assistantFor(request.context).greeting;
    case "host_support":
      return "This is a sample answer while host support is being connected.";
  }
}

/**
 * Sample AI stream: the canned text, sent word by word as server-sent events,
 * with no artificial delay. The real model runs behind the Node.js API.
 */
export const mockAiService: AiService = {
  async stream(request, signal) {
    const words = sampleText(request).split(/(?<=\s)/);
    return new ReadableStream<Uint8Array>({
      start(controller) {
        for (const word of words) {
          if (signal.aborted) break;
          controller.enqueue(encodeEvent({ type: "token", text: word }));
        }
        controller.enqueue(encodeEvent({ type: "done" }));
        controller.close();
      },
    });
  },
};
