/** Deterministic snapshot IO: 2-space JSON, trailing newline, and a sticky `syncedAt`. */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DATA_DIR = fileURLToPath(new URL('../../data/', import.meta.url));

export function serialize(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * Decides what to write for a snapshot that carries `syncedAt`. When nothing except `syncedAt`
 * differs from the previous file, the previous text is returned unchanged (same bytes).
 */
export function mergeSyncedAt<T extends { syncedAt: string }>(
  next: T,
  previousText: string | null,
): { text: string; changed: boolean } {
  if (previousText != null) {
    try {
      const prev = JSON.parse(previousText) as T;
      if (typeof prev.syncedAt === 'string') {
        const candidate = serialize({ ...next, syncedAt: prev.syncedAt });
        if (candidate === previousText) return { text: previousText, changed: false };
      }
    } catch {
      // An unreadable previous file is simply replaced.
    }
  }
  return { text: serialize(next), changed: true };
}

function readIfExists(path: string): string | null {
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

function writeAtomic(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, path);
}

/** Writes a `syncedAt` snapshot; returns false (and touches nothing) when content is unchanged. */
export function writeSnapshot<T extends { syncedAt: string }>(path: string, next: T): boolean {
  const { text, changed } = mergeSyncedAt(next, readIfExists(path));
  if (changed) writeAtomic(path, text);
  return changed;
}

/** Writes plain JSON only when the bytes differ. */
export function writeJsonIfChanged(path: string, value: unknown): boolean {
  const text = serialize(value);
  if (readIfExists(path) === text) return false;
  writeAtomic(path, text);
  return true;
}

export function readJson<T>(path: string): T | null {
  const text = readIfExists(path);
  return text == null ? null : (JSON.parse(text) as T);
}
