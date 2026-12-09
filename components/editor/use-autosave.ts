"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/*
 * Draft autosave with debounce and race protection:
 * - one save at a time; edits made during a save queue exactly one more;
 * - every save sends the version it started from, so the API refuses (409)
 *   a save that would overwrite someone else's newer draft;
 * - the browser warns before leaving with unsaved changes.
 * Autosave only ever writes the draft; publishing is always explicit.
 */

export type SaveState = "idle" | "dirty" | "saving" | "saved" | "error" | "conflict";

export type SaveOutcome = { ok: true; version: number; updatedAt: string } | { ok: false; conflict: boolean; message: string };

interface Options<T> {
  value: T;
  version: number;
  enabled: boolean;
  delay?: number;
  save: (value: T, baseVersion: number, autosave: boolean) => Promise<SaveOutcome>;
}

export function useAutosave<T>({ value, version, enabled, delay = 2500, save }: Options<T>) {
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const latest = useRef(value);
  const savedJson = useRef(JSON.stringify(value));
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(value));
  const versionRef = useRef(version);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<number | null>(null);
  const saveRef = useRef(save);
  const blocked = useRef(false);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const isDirty = () => JSON.stringify(latest.current) !== savedJson.current;

  const run = useCallback(async (autosave: boolean): Promise<boolean> => {
    if (inFlight.current) {
      await inFlight.current;
      if (!isDirty()) return true;
    }
    if (blocked.current) return false;
    const snapshot = latest.current;
    const json = JSON.stringify(snapshot);
    setState("saving");
    const task = (async () => {
      const outcome = await saveRef.current(snapshot, versionRef.current, autosave);
      if (outcome.ok) {
        versionRef.current = outcome.version;
        savedJson.current = json;
        setSavedSnapshot(json);
        setSavedAt(outcome.updatedAt);
        setError(null);
        setState(JSON.stringify(latest.current) === json ? "saved" : "dirty");
        return true;
      }
      setError(outcome.message);
      if (outcome.conflict) blocked.current = true;
      setState(outcome.conflict ? "conflict" : "error");
      return false;
    })();
    inFlight.current = task;
    try {
      return await task;
    } finally {
      inFlight.current = null;
    }
  }, []);

  useEffect(() => {
    latest.current = value;
    if (!isDirty()) return;
    if (!enabled || blocked.current) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void run(true);
    }, delay);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [value, enabled, delay, run]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (isDirty() || inFlight.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  /** Saves now (not as an autosave). Resolves false when the save failed. */
  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    if (!isDirty() && !inFlight.current) return true;
    return run(false);
  }, [run]);

  /** After a server-side change (publish, restore) the page reloads with a new version. */
  const reset = useCallback((nextValue: T, nextVersion: number) => {
    latest.current = nextValue;
    savedJson.current = JSON.stringify(nextValue);
    setSavedSnapshot(savedJson.current);
    versionRef.current = nextVersion;
    blocked.current = false;
    setState("idle");
    setError(null);
  }, []);

  // "Unsaved changes" is derived from the value, so typing never sets state in an effect.
  const valueJson = useMemo(() => JSON.stringify(value), [value]);
  const shown: SaveState = state === "saving" || state === "error" || state === "conflict" ? state : valueJson !== savedSnapshot ? "dirty" : state;

  return { state: shown, error, savedAt, flush, reset, version: () => versionRef.current };
}
