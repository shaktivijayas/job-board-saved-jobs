// Saved jobs: a list of job ids kept in a JSON file on the server.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_SAVED_PATH = fileURLToPath(new URL("../data/saved.json", import.meta.url));

/** The list with `id` added at the end, unless it is already there. */
export function addId(ids, id) {
  return ids.includes(id) ? ids : [...ids, id];
}

/** The list without `id`. */
export function removeId(ids, id) {
  return ids.filter((x) => x !== id);
}

/**
 * A store for saved job ids, backed by one JSON file.
 * Writes go one at a time through a queue, so two saves at once cannot overwrite each other,
 * and each write goes to a temp file first and is then renamed, so a crash cannot leave half a file.
 */
export function createSavedStore(path = DEFAULT_SAVED_PATH) {
  let queue = Promise.resolve();

  async function read() {
    let raw;
    try {
      raw = await readFile(path, "utf8");
    } catch (err) {
      if (err.code === "ENOENT") return [];
      throw err;
    }
    try {
      const ids = JSON.parse(raw);
      if (!Array.isArray(ids)) throw new Error("expected an array");
      return ids;
    } catch (err) {
      throw new Error(`Saved jobs file ${path} is not valid: ${err.message}`);
    }
  }

  async function write(ids) {
    await mkdir(dirname(path), { recursive: true });
    const tmp = `${path}.tmp`;
    await writeFile(tmp, JSON.stringify(ids, null, 2));
    await rename(tmp, path);
  }

  function update(change) {
    const next = queue.then(async () => {
      const ids = change(await read());
      await write(ids);
      return ids;
    });
    queue = next.catch(() => {}); // one failed write must not block the ones after it
    return next;
  }

  return {
    list: () => queue.then(read),
    add: (id) => update((ids) => addId(ids, id)),
    remove: (id) => update((ids) => removeId(ids, id)),
  };
}
