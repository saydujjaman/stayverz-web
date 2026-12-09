/*
 * File: features/help/types.ts — page help and guided tours as the web app shows them.
 *
 * Shapes follow the Stayverz API (GET /v1/help/pages/:key and GET /v1/help/tours), trimmed to what the help
 * panel and the tour runner use.
 */

export interface PageHelpView {
  /** Page name in the reader's language. */
  pageName: string;
  /** Help switched on for this portal (Settings → help.buttons_enabled). */
  enabled: boolean;
  /** Published help, or null when the page has none yet. */
  help: { title: string; html: string; fallback: boolean; language: string; updatedAt: string } | null;
}

export type TourPlacement = "top" | "bottom" | "left" | "right" | "center";

export interface TourStepView {
  /** The data-tour mark to point at; a step whose mark is not on screen is shown in the middle. */
  target: string;
  placement: TourPlacement;
  title: string;
  /** Cleaned by the API (allowlisted tags); shown through SafeHtml. */
  html: string;
  image: string | null;
}

export interface TourView {
  id: string;
  code: string;
  kind: string;
  name: string;
  version: number;
  /** Start by itself now (first visit, or a new version); decided by the API. */
  autoStart: boolean;
  steps: TourStepView[];
}

export type TourProgressStatus = "started" | "completed" | "dismissed";
