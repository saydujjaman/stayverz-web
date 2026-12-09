"use client";

import { useHostForm } from "./use-host-form";

/** Reservation decisions (accept, decline, message) on server-rendered reservation screens. */
export function useReservations() {
  return useHostForm();
}
