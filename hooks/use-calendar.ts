"use client";

import { useCallback } from "react";
import type { IsoDate } from "@/lib/dates/iso-date";
import { useHostForm } from "./use-host-form";

/**
 * Calendar mutations for one listing. Nights run from `start` up to but not
 * including `end` (the check-out day stays bookable). The server re-renders the month.
 */
export function useCalendar(listingId: string) {
  const { submit, pending, error, fieldErrors } = useHostForm();
  const updateNights = useCallback(
    (start: IsoDate, end: IsoDate, intent: string, values: Record<string, string | string[]>) =>
      submit(`calendar.nights:${listingId}:${start}:${end}`, intent, values),
    [listingId, submit],
  );
  return { updateNights, pending, error, fieldErrors };
}
