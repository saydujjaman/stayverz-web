"use client";

import { useHostForm } from "./use-host-form";

/** Earnings forms (payout methods, tax details) on server-rendered earnings screens. */
export function useEarnings() {
  return useHostForm();
}
