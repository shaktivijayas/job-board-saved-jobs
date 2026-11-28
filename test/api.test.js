import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

// Starts the app on a free port with its own empty saved file, and stops it after the test.
async function startApp(t, savedPath) {
  if (!savedPath) {
    const dir = await mkdtemp(join(tmpdir(), "api-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    savedPath = join(dir, "saved.json");
  }
  const server = createApp({ savedPath });
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://localhost:${server.address().port}`;
  return {
    savedPath,
    get: (path) => fetch(base + path),
    del: (path) => fetch(base + path, { method: "DELETE" }),
    post: (path, body) =>
      fetch(base + path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
  };
}

const ids = (jobs) => jobs.map((j) => j.id);

test("GET /api/saved starts empty", async (t) => {
  const app = await startApp(t);
  const res = await app.get("/api/saved");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), []);
});

test("POST /api/saved saves a job and GET lists it with its details", async (t) => {
  const app = await startApp(t);
  const res = await app.post("/api/saved", { jobId: "j2" });
  assert.equal(res.status, 201);
  assert.deepEqual(ids(await res.json()), ["j2"]);

  const saved = await (await app.get("/api/saved")).json();
  assert.equal(saved[0].title, "Frontend Developer Intern");
  assert.equal(saved[0].company, "Kite Learning");
});

test("saving the same job twice keeps one copy", async (t) => {
  const app = await startApp(t);
  await app.post("/api/saved", { jobId: "j1" });
  const again = await app.post("/api/saved", { jobId: "j1" });
  assert.equal(again.status, 200);
  assert.deepEqual(ids(await (await app.get("/api/saved")).json()), ["j1"]);
});

test("saving an unknown job id gives a clear 404, not a crash", async (t) => {
  const app = await startApp(t);
  const res = await app.post("/api/saved", { jobId: "nope" });
  assert.equal(res.status, 404);
  assert.match((await res.json()).error, /No job with id "nope"/);
  assert.deepEqual(await (await app.get("/api/saved")).json(), []);
});

test("bad request bodies get a 400 with a reason", async (t) => {
  const app = await startApp(t);
  for (const body of ["not json", "{}", '{"jobId": 7}', '{"jobId": ""}', "null", "[]"]) {
    const res = await app.post("/api/saved", body);
    assert.equal(res.status, 400, `body ${body}`);
    assert.ok((await res.json()).error, `body ${body} has an error message`);
  }
});

test("DELETE /api/saved/:jobId removes the job", async (t) => {
  const app = await startApp(t);
  await app.post("/api/saved", { jobId: "j1" });
  await app.post("/api/saved", { jobId: "j4" });
  const res = await app.del("/api/saved/j1");
  assert.equal(res.status, 200);
  assert.deepEqual(ids(await res.json()), ["j4"]);
  assert.deepEqual(ids(await (await app.get("/api/saved")).json()), ["j4"]);
});

test("DELETE of a job that is not saved is fine; of an unknown id is a 404", async (t) => {
  const app = await startApp(t);
  assert.equal((await app.del("/api/saved/j3")).status, 200);
  const res = await app.del("/api/saved/nope");
  assert.equal(res.status, 404);
  assert.match((await res.json()).error, /No job with id "nope"/);
  assert.equal((await app.del("/api/saved/%E0")).status, 400);
});

test("saved jobs are still there after the server restarts", async (t) => {
  const first = await startApp(t);
  await first.post("/api/saved", { jobId: "j6" });
  const second = await startApp(t, first.savedPath);
  assert.deepEqual(ids(await (await second.get("/api/saved")).json()), ["j6"]);
});

test("the existing jobs API and page still work", async (t) => {
  const app = await startApp(t);
  assert.equal((await (await app.get("/api/jobs?q=kosha")).json())[0].id, "j4");
  assert.equal((await app.get("/")).status, 200);
  assert.equal((await app.get("/api/nothing")).status, 404);
});
