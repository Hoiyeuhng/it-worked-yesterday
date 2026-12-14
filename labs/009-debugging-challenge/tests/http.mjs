import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
const base = "http://127.0.0.1:18909";
async function get(path, expected = 200) {
  const r = await fetch(base + path, { signal: AbortSignal.timeout(3000) });
  assert.equal(r.status, expected, path);
  return r.json();
}
for (let n = 0; n < 40; n++) {
  try { await get("/live"); break; }
  catch (error) { if (n === 39) throw error; await sleep(250); }
}
assert.equal((await get("/info")).collection, "public");
const docs = await get("/documents");
assert.deepEqual(docs.map(x => x.id), [10, 12, 17]);
assert.deepEqual(await get("/documents/12"), docs[1]);
await get("/documents/999", 404);
assert.deepEqual(await get("/documents?published=false"), docs.slice(1));
assert.deepEqual(await get("/documents?q=CanAl&published=false"), [docs[2]]);
assert.deepEqual(await get("/manifest"), docs.map(({id, title}) => ({
  id, sha256: createHash("sha256").update(title).digest("hex")
})));
console.log("[PASS] Live HTTP catalog, detail, missing item, filtered views and export");
