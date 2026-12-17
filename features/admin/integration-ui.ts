/*
 * File: features/admin/integration-ui.ts — shared look of the API integration pages (web Sprint 19).
 *
 * Why: the list (A1) and the details page (A7) show health the same way; one table keeps the colours in step.
 */
import type { BadgeTone } from "@/components/admin/badge";
import type { IntegrationHealth } from "@/services/stayverz/integrations";

/** Health → badge colour: healthy green, failing red, keys due amber, setting up blue, others grey. */
export const HEALTH_TONE: Record<IntegrationHealth, BadgeTone> = { healthy: "success", failing: "danger", key_expires_soon: "warning", not_connected: "neutral", setup: "primary", paused: "neutral" };
