const list = document.getElementById("jobs");
const search = document.getElementById("search");
const savedList = document.getElementById("saved");
const savedEmpty = document.getElementById("saved-empty");
const errorBox = document.getElementById("error");

let jobs = [];
let savedIds = new Set();

function describe(job) {
  return `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
}

function button(label, onClick, disabled = false) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.disabled = disabled;
  b.addEventListener("click", onClick);
  return b;
}

function jobItem(job, action) {
  const li = document.createElement("li");
  const text = document.createElement("span");
  text.textContent = describe(job);
  li.append(text, action);
  return li;
}

/** Calls the API and returns the JSON. Shows the server's error message on the page if it fails. */
async function api(path, options) {
  errorBox.hidden = true;
  const res = await fetch(path, options);
  const body = await res.json();
  if (!res.ok) {
    errorBox.textContent = body.error ?? "Something went wrong";
    errorBox.hidden = false;
    throw new Error(body.error);
  }
  return body;
}

function renderJobs() {
  list.replaceChildren(
    ...jobs.map((job) => {
      const isSaved = savedIds.has(job.id);
      return jobItem(job, button(isSaved ? "Saved" : "Save", () => save(job.id), isSaved));
    }),
  );
}

/** Draws the saved list, then redraws the job list so its Save buttons match. */
function renderSaved(saved) {
  savedIds = new Set(saved.map((j) => j.id));
  savedEmpty.hidden = saved.length > 0;
  savedList.replaceChildren(...saved.map((job) => jobItem(job, button("Remove", () => remove(job.id)))));
  renderJobs();
}

async function save(jobId) {
  renderSaved(
    await api("/api/saved", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId }),
    }),
  );
}

async function remove(jobId) {
  renderSaved(await api(`/api/saved/${encodeURIComponent(jobId)}`, { method: "DELETE" }));
}

async function show(query = "") {
  jobs = await api(`/api/jobs?q=${encodeURIComponent(query)}`);
  renderJobs();
}

search.addEventListener("input", () => show(search.value));
show();
api("/api/saved").then(renderSaved);
