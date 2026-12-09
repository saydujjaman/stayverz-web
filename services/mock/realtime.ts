import "server-only";

import type { RealtimeService } from "../contracts";

/** Sample mode has no realtime gateway, so the UI never opens a socket or pretends to be live. */
export const mockRealtimeService: RealtimeService = {
  async ticket() {
    return null;
  },
};
