# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

- `lib/saved.js`: the saved jobs store (a list of job ids in a JSON file).
- `data/saved.json`: created on the first save. Not in git.

## Saved jobs

### What I built

Students can save jobs they like and come back to them.

- Each job in the list has a **Save** button. Once saved it shows **Saved** and is greyed out.
- A **Saved jobs** list at the top of the page shows the saved jobs, each with a **Remove** button.
- Saved jobs are kept in `data/saved.json` on the server, so they are still there after a page
  reload or a server restart.

The API:

| Request | Result |
| --- | --- |
| `GET /api/saved` | `200` and the saved jobs, in the order they were saved, with full job details |
| `POST /api/saved` with `{ "jobId": "j1" }` | `201` if newly saved, `200` if it was already saved (one copy is kept). Returns the saved jobs. |
| `DELETE /api/saved/j1` | `200` and the saved jobs left. Removing a job that is not saved is fine. |

Errors come back as `{ "error": "..." }` with a clear message:
`404` for an unknown job id (`No job with id "nope"`), `400` for a body that is not JSON or has
no `jobId`, `413` for a body over 10 KB. The page shows these messages above the lists.

### Run it and the tests

```
npm start      # then open http://localhost:3000
npm test       # 20 tests
```

- `test/saved.test.js`: the store. Adding twice keeps one copy, remove works, ids survive a new
  store on the same file (a restart), saves made at the same time are not lost, a broken file
  gives an error.
- `test/api.test.js`: the HTTP API, started on a free port with its own temporary saved file,
  so tests never touch your real `data/saved.json`. Covers save, list, duplicate, unknown id,
  bad bodies, delete, and a restart.

### One decision and why

**The file stores only job ids, and the API joins them with `jobs.json` when it answers.**
Copying the whole job into the saved file would go stale if a job's stipend or title changed,
and would keep showing a job that had been taken down. Storing ids keeps one source of truth.
If a saved id is no longer in `jobs.json`, it is simply left out of the list.

A smaller decision in the same spirit: writes to the file go through a queue, one at a time, and
each write goes to a temp file that is then renamed over the real one. Two quick clicks cannot
overwrite each other, and a crash mid-write cannot leave half a JSON file. A test checks the first.

### What I would do next

- **Saved jobs per student.** Right now everyone shares one list. With logins, the file would
  become a map from student id to job ids (or a small database table).
- **A database** such as SQLite once there are many students, instead of rewriting one file.
- **Browser tests** for the page (for example with Playwright). The page was checked by hand;
  only the API and store have automated tests.
- Let the Save button undo a save, and show a count of saved jobs in the heading.

### Use of tools

The saved jobs code, tests and this section were written with an AI coding assistant
(Claude Code). I reviewed the code, ran the tests, and checked the page by hand in a browser:
save, reload, remove.
