import "server-only";

import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { serverEnv } from "@/config/env";

/*
 * Development-only persistence for the mock adapters. Snapshots are written
 * to `.mock-data/<name>.json` (git-ignored) so mock changes survive a page
 * refresh, a hot reload and a dev-server restart. Delete the folder to reset
 * the sample data. Never used when STAYVERZ_API_MODE selects the real API.
 */

const DIR = join(process.cwd(), ".mock-data");
const disabled = !serverEnv.mockPersistence;
const timers = new Map<string, ReturnType<typeof setTimeout>>();

const fileFor = (name: string) => join(DIR, `${name}.json`);

function replacer(_key: string, value: unknown): unknown {
  if (value instanceof Map) return { __map: [...value.entries()] };
  if (value instanceof Set) return { __set: [...value.values()] };
  return value;
}

function reviver(_key: string, value: unknown): unknown {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    if ("__map" in value && Array.isArray(value.__map)) return new Map(value.__map as [unknown, unknown][]);
    if ("__set" in value && Array.isArray(value.__set)) return new Set(value.__set);
  }
  return value;
}

/** The saved snapshot, or null when there is none (first run, or persistence off). */
export function loadSnapshot(name: string): Record<string, unknown> | null {
  if (disabled) return null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(fileFor(name), "utf8"), reviver);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** When the snapshot was last written (ms), or 0. Lets another module instance notice a change. */
export function snapshotTime(name: string): number {
  if (disabled) return 0;
  try {
    return statSync(fileFor(name)).mtimeMs;
  } catch {
    return 0;
  }
}

/** Writes the snapshot soon (debounced). `read` is called at write time. */
export function saveSnapshot(name: string, read: () => unknown, immediate = false): void {
  if (disabled) return;
  const write = () => {
    timers.delete(name);
    try {
      mkdirSync(DIR, { recursive: true });
      writeFileSync(fileFor(name), JSON.stringify(read(), replacer));
    } catch {
      // A read-only file system just means changes last until the server stops.
    }
  };
  const pending = timers.get(name);
  if (pending) clearTimeout(pending);
  if (immediate) write();
  else timers.set(name, setTimeout(write, 150));
}

/** Replaces an exported array's contents in place (module bindings stay valid). */
export function restoreArray<T>(target: T[], saved: unknown): void {
  if (Array.isArray(saved)) target.splice(0, target.length, ...(saved as T[]));
}

export function restoreMap<K, V>(target: Map<K, V>, saved: unknown): void {
  if (!(saved instanceof Map)) return;
  target.clear();
  for (const [key, value] of saved as Map<K, V>) target.set(key, value);
}

export function restoreObject<T extends object>(target: T, saved: unknown): void {
  if (saved && typeof saved === "object" && !Array.isArray(saved)) Object.assign(target, saved);
}
