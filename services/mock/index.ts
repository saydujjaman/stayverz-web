import "server-only";

import type { HostServices } from "../contracts";
import { mockAssistantService } from "./assistant";
import { mockMessageService } from "./messages";
import { mockPageService } from "./pages";
import { mockCalendarService } from "./calendar";
import { mockDashboardService } from "./dashboard";
import { mockNotificationService } from "./notifications";
import { mockAiService } from "./ai";
import { mockOnboardingService } from "./onboarding";
import { mockRealtimeService } from "./realtime";

export const mockHostServices: HostServices = {
  dashboard: mockDashboardService,
  calendar: mockCalendarService,
  notifications: mockNotificationService,
  assistant: mockAssistantService,
  pages: mockPageService,
  messages: mockMessageService,
  onboarding: mockOnboardingService,
  ai: mockAiService,
  realtime: mockRealtimeService,
};

export { mockSeoService } from "./seo";
