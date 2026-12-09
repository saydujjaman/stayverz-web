"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "stayverz.assistant-open";
const DESKTOP_QUERY = "(min-width: 900px)";

const listeners = new Set<() => void>();
let sessionOpen: boolean | null = null;

function readRemembered(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function snapshot(): boolean {
  if (sessionOpen !== null) return sessionOpen;
  return readRemembered() && window.matchMedia(DESKTOP_QUERY).matches;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setOpen(open: boolean): void {
  sessionOpen = open;
  try {
    window.localStorage.setItem(STORAGE_KEY, open ? "1" : "0");
  } catch {
    // Storage can be unavailable (private mode); the panel still works for this visit.
  }
  for (const listener of listeners) listener();
}

/** Whether the Assistant panel is open; the choice is remembered per browser (handoff 09.1). */
export function useAssistant(): { open: boolean; setOpen: (open: boolean) => void; toggle: () => void } {
  const open = useSyncExternalStore(subscribe, snapshot, () => false);
  return { open, setOpen, toggle: () => setOpen(!open) };
}
