import summarize from "../../../tools/report.cjs";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const id = process.argv[2];
const baseline = id === "--baseline";
const selected = name => !id || baseline || id === name;
const checks = [];
const failed = [];
function run(cmd, args, cwd = "exercise") {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", timeout: 120000, maxBuffer: 4e6 });
  if (r.error || r.signal) throw r.error ?? Error(r.signal);
  return { ok: r.status === 0, out: r.stdout.trim(), detail: r.stdout + r.stderr };
}
function requireSuccess(result) {
  if (!result.ok) throw Error(result.detail);
  return result.out;
}
function check(key, title, ok, evidence = "") {
  checks.push(key);
  console.log(ok ? "[PASS]" : "[FAIL]", key, title);
  if (!ok) {
    failed.push(key);
    if (evidence) console.error(evidence.trim().slice(-700));
  }
}
const compose = (...args) => run("docker", ["compose", "-p", "iwy009-archive", "-f", "compose.yaml", ...args]);
const rows = [
  { id: 7, title: "Wax Seal", published: false },
  { id: 8, title: "Seal Press", published: true }
];
if (baseline) {
  for (const [section, expected] of [["music", ["Piano", "Flute"]], ["art", ["Ink"]]]) {
    const result = run("env", ["SECTION=" + section, "node", "learn/preview.mjs"], ".");
    assert.equal(requireSuccess(result), "200 " + JSON.stringify({ section, titles: expected }));
  }
}
if (selected("build")) {
  const r = run("npm", ["run", "build"]);
  if (baseline) assert.match(r.detail, /error TS\d+:/);
  check("build", "The release command emits an application", r.ok, r.detail);
}
if (selected("image")) {
  const image = requireSuccess(run("docker", ["build", "--target", "build", "--quiet", "."])).split("\n").at(-1);
  const r = run("docker", ["run", "--rm", image, "npm", "run", "check"]);
  if (baseline) assert.match(r.detail, /not found|ENOENT/);
  check("image", "The build environment can check the source", r.ok, r.detail);
}
if (["start", "scope", "lookup", "drafts", "search", "manifest", "control"].some(selected)) {
  requireSuccess(run("./node_modules/.bin/tsc", ["-p", "tsconfig.json"]));
}
if (["start", "scope", "store"].some(selected)) {
  const env = JSON.parse(requireSuccess(compose("config", "--format", "json"))).services.api.environment;
  async function probe(key, command, args, path, accept) {
    const child = spawn(command, args, {
      cwd: "exercise", env: { ...process.env, ...env, PORT: "0" },
      detached: true, stdio: ["ignore", "pipe", "pipe"]
    });
    let text = "";
    child.stderr.on("data", data => { text += data; });
    try {
      const port = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error("Startup timed out")), 8000);
        child.on("error", reject);
        child.once("exit", () => { clearTimeout(timer); resolve(null); });
        child.stdout.on("data", data => {
          text += data;
          const m = text.match(/Listening on (\d+)/);
          if (m) { clearTimeout(timer); resolve(m[1]); }
        });
      });
      if (!port) {
        if (baseline && key === "start") assert.match(text, /MODULE_NOT_FOUND/);
        return check(key, "The packaged service starts", false, text);
      }
      const response = await fetch("http://127.0.0.1:" + port + path, { signal: AbortSignal.timeout(3000) });
      const value = await response.json();
      check(key, path + " reports the expected service identity", response.ok && accept(value), JSON.stringify(value));
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        const done = once(child, "exit");
        process.kill(-child.pid, "SIGTERM");
        await done;
      }
    }
  }
  if (selected("start")) await probe("start", "npm", ["start"], "/live", x => x.alive);
  if (selected("store")) {
    requireSuccess(compose("exec", "-T", "store", "pg_isready", "-U", "desk", "-d", "records"));
    const r = compose("run", "--rm", "-T", "--no-deps", "--entrypoint", "pg_isready",
      "store", "-t", "3", "-h", env.PGHOST, "-p", env.PGPORT, "-U", env.PGUSER, "-d", env.PGDATABASE);
    if (baseline) assert.match(r.detail, /no response/);
    check("store", "The configured database accepts network connections", r.ok, r.detail);
  }
  if (selected("scope")) await probe("scope", process.execPath, ["dist/server.js"], "/info", x => x.collection === "public");
}
if (["lookup", "drafts", "search", "manifest", "control"].some(selected)) {
  const api = await import("../exercise/dist/catalog.js");
  const query = s => api.list(rows, new URLSearchParams(s)).map(x => x.id);
  if (selected("control")) check("control", "An unfiltered listing contains every item", query("").join() === "7,8");
  if (selected("lookup")) check("lookup", "A detail request finds an existing document", api.lookup(rows, "8")?.title === "Seal Press" && !api.lookup(rows, "9"));
  if (selected("drafts")) check("drafts", "Draft and published views are complementary", query("published=false").join() === "7" && query("published=true").join() === "8");
  if (selected("search")) check("search", "Title search matches either case", query("q=SEAL").join() === "7,8" && query("q=press").join() === "8");
  if (selected("manifest")) {
    const data = JSON.parse(JSON.stringify(await api.manifest(rows)));
    check("manifest", "Export includes an ordered digest for each title", data.length === rows.length && rows.every((r,i) =>
      data[i].id === r.id && data[i].sha256 === createHash("sha256").update(r.title).digest("hex")));
  }
}
assert.ok(checks.length, "Unknown test ID. See README.");
const issues = ["build", "image", "start", "store", "scope", "lookup", "drafts", "search", "manifest"];
if (baseline) assert.deepEqual(failed, issues);
else summarize(checks, failed, issues);
