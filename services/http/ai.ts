import "server-only";

import { apiStream } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { AiService } from "../contracts";

export const httpAiService: AiService = {
  async stream(request, signal) {
    return apiStream(endpoints.ai.stream, { method: "POST", body: request, signal });
  },
};
