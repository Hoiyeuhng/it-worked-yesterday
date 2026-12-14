import summarize from '../../../tools/report.cjs';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../exercise/dist/app.js';

async function serve(app, check) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  async function request(path, input) {
    const res = await fetch(base + path, {
      signal: AbortSignal.timeout(5000),
      ...(input === undefined ? {} : {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input)
      })
    });
    return { status: res.status, body: await res.json() };
  }
  try {
    await check(request);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

const id = process.argv[2];
const ci = id === '--baseline';
if (ci) {
  const demo = await import('../learn/dist/app.js');
  await serve(demo.createApp(), async request => {
    const rooms = await request('/rooms?min=5');
    assert.equal(rooms.status, 200);
    assert.deepEqual(rooms.body, [{ code: 'oak', capacity: 8 }]);
    assert.deepEqual(await request('/rooms/elm/check', { count: 5 }),
      { status: 200, body: { fits: false, floor: '2' } });
    assert.equal((await request('/rooms/elm/check', { count: '5' })).status, 400);
    assert.equal((await request('/rooms/ash/check', { count: 3 })).status, 404);
  });
}

const cases = [
  ['health', 'Service is healthy', async request => {
    assert.deepEqual(await request('/health'), { status: 200, body: { status: 'up' } });
  }],
  ['read', 'Existing document can be retrieved', async request => {
    assert.deepEqual(await request('/documents/14'), { status: 200, body: { id: 14, title: 'Garden map' } });
  }],
  ['search', 'Mixed-case search returns the matching document only', async request => {
    for (const q of ['map', 'MaP', 'GARDEN']) {
      const found = await request('/documents?q=' + q);
      assert.equal(found.status, 200);
      assert.deepEqual(found.body.map(row => row.id), [14]);
    }
    assert.deepEqual((await request('/documents?q=sky')).body, []);
  }],
  ['missing', 'Missing documents signal absence to the client', async request => {
    const result = await request('/documents/900');
    assert.equal(result.status, 404);
    assert.equal(typeof result.body.error, 'string');
  }],
  ['create', 'Creating and reopening a document preserves the note', async request => {
    const input = { title: 'New shelf', note: 'Second floor' };
    const created = await request('/documents', input);
    assert.equal(created.status, 201);
    assert.ok(Number.isSafeInteger(created.body.id));
    const read = await request('/documents/' + created.body.id);
    assert.equal(read.status, 200);
    assert.deepEqual(read.body, { id: created.body.id, ...input });
    assert.deepEqual(created.body, read.body);
  }],
  ['validation', 'Invalid inputs are rejected and a title alone works', async request => {
    for (const input of [{}, { title: '  ' }, { title: 'Page', note: 2 }]) {
      assert.equal((await request('/documents', input)).status, 400);
    }
    const created = await request('/documents', { title: '  Page  ' });
    assert.equal(created.status, 201);
    assert.equal(created.body.title, 'Page');
    assert.equal((await request('/documents/bad')).status, 400);
  }]
];
const selected = cases.filter(([key]) => ci || !id || key === id);
assert.ok(selected.length, 'Choose health, read, search, missing, create or validation');
const failures = [];
for (const [key, name, check] of selected) {
  try {
    await serve(createApp(), check);
    console.log('[PASS]', name);
  } catch (error) {
    if (!(error instanceof assert.AssertionError)) throw error;
    failures.push(key);
    console.error(error.message);
    console.log('[FAIL]', name);
  }
}
if (ci) assert.deepEqual(failures, ['search', 'missing', 'create']);
else summarize(selected.map(([key]) => key), failures, ['search', 'missing', 'create']);
