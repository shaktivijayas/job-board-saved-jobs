// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";
import { createSavedStore } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);
const MAX_BODY_BYTES = 10_000;

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

/** An error that should reach the client with its status and message, not as a 500. */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJsonBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY_BYTES) throw new HttpError(413, "Request body is too large");
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Request body must be JSON, like {"jobId": "j1"}');
  }
}

function requireJob(jobs, id) {
  const job = findJob(jobs, id);
  if (!job) throw new HttpError(404, `No job with id "${id}"`);
  return job;
}

/** The saved ids as full job objects, skipping any that are no longer in jobs.json. */
function savedJobs(jobs, ids) {
  return ids.map((id) => findJob(jobs, id)).filter(Boolean);
}

export function createApp({ savedPath } = {}) {
  const saved = createSavedStore(savedPath);

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }

      if (req.method === "GET" && url.pathname === "/api/saved") {
        return sendJson(res, 200, savedJobs(await loadJobs(), await saved.list()));
      }
      if (req.method === "POST" && url.pathname === "/api/saved") {
        const jobId = (await readJsonBody(req))?.jobId;
        if (typeof jobId !== "string" || jobId === "") {
          throw new HttpError(400, 'Send a jobId, like {"jobId": "j1"}');
        }
        const jobs = await loadJobs();
        requireJob(jobs, jobId);
        const before = await saved.list();
        const ids = await saved.add(jobId);
        // 201 when the job was newly saved, 200 when it was already there.
        return sendJson(res, ids.length > before.length ? 201 : 200, savedJobs(jobs, ids));
      }
      const deleteMatch = url.pathname.match(/^\/api\/saved\/([^/]+)$/);
      if (req.method === "DELETE" && deleteMatch) {
        let jobId;
        try {
          jobId = decodeURIComponent(deleteMatch[1]);
        } catch {
          throw new HttpError(400, "The job id in the URL is not valid");
        }
        const jobs = await loadJobs();
        requireJob(jobs, jobId);
        return sendJson(res, 200, savedJobs(jobs, await saved.remove(jobId)));
      }

      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
