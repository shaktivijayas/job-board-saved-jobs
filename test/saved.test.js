import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addId, createSavedStore, removeId } from "../lib/saved.js";

async function tempFile(t) {
  const dir = await mkdtemp(join(tmpdir(), "saved-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return join(dir, "saved.json");
}

test("addId adds once and keeps the order", () => {
  assert.deepEqual(addId([], "j1"), ["j1"]);
  assert.deepEqual(addId(["j1"], "j2"), ["j1", "j2"]);
  assert.deepEqual(addId(["j1", "j2"], "j1"), ["j1", "j2"]);
});

test("removeId removes the id and ignores ids that are not there", () => {
  assert.deepEqual(removeId(["j1", "j2"], "j1"), ["j2"]);
  assert.deepEqual(removeId(["j1"], "j9"), ["j1"]);
});

test("a new store with no file is empty", async (t) => {
  const store = createSavedStore(await tempFile(t));
  assert.deepEqual(await store.list(), []);
});

test("saving the same job twice keeps one copy", async (t) => {
  const store = createSavedStore(await tempFile(t));
  await store.add("j1");
  await store.add("j1");
  assert.deepEqual(await store.list(), ["j1"]);
});

test("saved ids survive a new store on the same file (a restart)", async (t) => {
  const path = await tempFile(t);
  await createSavedStore(path).add("j3");
  await createSavedStore(path).add("j5");
  assert.deepEqual(await createSavedStore(path).list(), ["j3", "j5"]);
  assert.deepEqual(JSON.parse(await readFile(path, "utf8")), ["j3", "j5"]);
});

test("remove takes the job off the list", async (t) => {
  const store = createSavedStore(await tempFile(t));
  await store.add("j1");
  await store.add("j2");
  await store.remove("j1");
  assert.deepEqual(await store.list(), ["j2"]);
});

test("saves made at the same time are not lost", async (t) => {
  const store = createSavedStore(await tempFile(t));
  await Promise.all(["j1", "j2", "j3", "j4"].map((id) => store.add(id)));
  assert.deepEqual((await store.list()).sort(), ["j1", "j2", "j3", "j4"]);
});

test("a broken saved file gives a clear error instead of silently emptying", async (t) => {
  const path = await tempFile(t);
  await writeFile(path, "not json");
  await assert.rejects(createSavedStore(path).list(), /saved\.json/);
});
