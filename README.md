# Job board with saved jobs

A small job board (Node 20, no packages) where students can save jobs and come back to them.
The jobs and companies are made up.

## What I built

- A **Save** button on each job. Saved jobs show a greyed-out **Saved** button.
- A **Saved jobs** list on the same page, each with a **Remove** button.
- Saved jobs are stored in `data/saved.json` on the server, so they survive a reload or restart.
- API:
  - `POST /api/saved` with `{ "jobId": "j1" }`: 201 if newly saved, 200 if already saved (one copy kept).
  - `GET /api/saved`: the saved jobs with full details.
  - `DELETE /api/saved/:jobId`: removes the job.
  - An unknown job id gives a 404 `{ "error": "No job with id \"...\"" }`. A bad body gives a 400.

| Before saving | After saving two jobs |
| --- | --- |
| ![No saved jobs yet](docs/empty.png) | ![Two saved jobs](docs/saved.png) |

## Run it and the tests

```
npm start      # then open http://localhost:3000
npm test       # 20 tests
```

`test/saved.test.js` tests the file store. `test/api.test.js` tests the HTTP API on a free port
with a temporary file, so it never touches real saved data.

## One decision and why

The file stores only job ids, and the API looks up the details in `jobs.json` when it answers.
Copying whole jobs would go stale if a title or stipend changed. Writes also go through a queue
and a temp-file rename, so two quick clicks can't overwrite each other and a crash can't leave a
broken file.

## What I would do next

- Saved jobs per student once there are logins.
- SQLite instead of one JSON file when there are many users.
- Browser tests for the page (it was checked by hand).

## Tools used

- **Node.js 22** (`node:http`, `node:fs`, `node:test`). No packages.
- **Git and GitHub** for version control.
- **Chrome** to check the page by hand and take the screenshots.
- **Claude** drafted the plan to implement the tasks. I reviewed them, saved jobs code, tests and README
  ran the tests, and checked save, reload and remove in the browser.
