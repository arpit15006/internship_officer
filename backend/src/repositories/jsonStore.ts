import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { logger } from '../config/logger';

/**
 * jsonStore — a tiny persistence layer for the mock phase.
 *
 * Data-integrity guarantees:
 *  - All writes to a given file are serialized through a per-file promise chain
 *    (an in-process async mutex) so concurrent requests can't interleave a
 *    read-modify-write and corrupt the file.
 *  - Writes are atomic: we write to a temp file then rename over the target.
 *
 * This is the ONLY module that touches the filesystem for data. Repositories
 * build on it; controllers/services never import it directly. Swapping to Mongo
 * means swapping the repository implementations, not this file.
 */

const DATA_DIR = path.resolve(process.cwd(), 'src', 'data');

// Per-file write queues (serialize read-modify-write cycles).
const locks = new Map<string, Promise<unknown>>();

function filePath(name: string): string {
  return path.join(DATA_DIR, `${name}.json`);
}

async function ensureFile(name: string): Promise<void> {
  const fp = filePath(name);
  if (!fsSync.existsSync(DATA_DIR)) {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
  if (!fsSync.existsSync(fp)) {
    await fs.writeFile(fp, '[]', 'utf-8');
  }
}

export async function readCollection<T>(name: string): Promise<T[]> {
  await ensureFile(name);
  try {
    const raw = await fs.readFile(filePath(name), 'utf-8');
    return raw.trim() ? (JSON.parse(raw) as T[]) : [];
  } catch (err) {
    logger.error('jsonStore.readCollection failed', { name, err });
    throw err;
  }
}

async function writeCollectionRaw<T>(name: string, data: T[]): Promise<void> {
  const fp = filePath(name);
  const tmp = `${fp}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tmp, fp);
}

/**
 * Serialized read-modify-write. The mutator receives the current array and
 * returns { data, result }. `data` is persisted; `result` is returned to the
 * caller. Guarantees no two mutations on the same file overlap.
 */
export async function mutateCollection<T, R>(
  name: string,
  mutator: (current: T[]) => { data: T[]; result: R } | Promise<{ data: T[]; result: R }>,
): Promise<R> {
  const prev = locks.get(name) ?? Promise.resolve();

  const run = prev
    .catch(() => undefined) // don't let a prior failure poison the chain
    .then(async () => {
      const current = await readCollection<T>(name);
      const { data, result } = await mutator(current);
      await writeCollectionRaw(name, data);
      return result;
    });

  // Keep the chain pointer regardless of success/failure.
  locks.set(
    name,
    run.then(
      () => undefined,
      () => undefined,
    ),
  );

  return run;
}

/** Overwrite an entire collection (used by the seed script). */
export async function overwriteCollection<T>(name: string, data: T[]): Promise<void> {
  await mutateCollection<T, void>(name, () => ({ data, result: undefined }));
}
