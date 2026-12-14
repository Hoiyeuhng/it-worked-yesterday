import summarize from '../../../tools/report.cjs';
import assert from 'node:assert/strict';
import { deadline, session } from '../shared/session.mjs';

const choice = process.argv[2];
const ci = choice === '--baseline';

async function run(program, inspect) {
  const lab = await session(program);
  async function call(path, key) {
    const response = await fetch(lab.url + path, {
      ...(key ? { method: 'POST', headers: { 'Idempotency-Key': key } } : {}),
      signal: AbortSignal.timeout(5000)
    });
    return { status: response.status, body: await response.json() };
  }
  try {
    await inspect(call, lab.dependency, lab);
  } finally {
    await lab.close();
  }
}

if (ci) {
  await run('learn', async (call, db) => {
    db.set('interrupt');
    assert.deepEqual(await call('/forecast'), { status: 200, body: { sky: 'clear' } });
    db.set('offline');
    assert.equal((await call('/forecast')).status, 503);
    db.set('stall');
    assert.equal((await call('/forecast')).status, 504);
    db.set('normal');
    assert.equal((await call('/forecast')).status, 200);
  });
}

const cases = [
  ['healthy', 'Healthy service accepts distinct reservations', async (call, db) => {
    assert.equal((await call('/live')).status, 200);
    assert.deepEqual(await call('/ready'), { status: 200, body: { ready: true } });
    assert.equal((await call('/reserve', 'first')).status, 200);
    assert.equal((await call('/reserve', 'second')).status, 200);
    assert.equal(db.count(), 2);
  }],
  ['outage', 'An unavailable database removes the service from rotation', async (call, db) => {
    db.set('offline');
    assert.equal((await call('/live')).status, 200);
    assert.equal((await call('/ready')).status, 503);
    assert.equal((await call('/reserve', 'outage')).status, 503);
  }],
  ['restart', 'Service recovers after the dependency listener restarts', async (call, db) => {
    await db.stop();
    assert.equal((await call('/ready')).status, 503);
    await db.restart();
    assert.equal((await call('/ready')).status, 200);
  }],
  ['timeout', 'Stalled work returns a gateway timeout and liveness remains available', async (call, db) => {
    db.set('stall');
    assert.equal((await call('/reserve', 'slow')).status, 504);
    assert.equal((await call('/live')).status, 200);
  }],
  ['replay', 'One logical reservation consumes one seat across retries and replay', async (call, db) => {
    db.set('interrupt');
    const first = await call('/reserve', 'booking-a');
    assert.equal(first.status, 200);
    assert.equal(db.count(), 1);
    assert.deepEqual(await call('/reserve', 'booking-a'), first);
    assert.equal(db.count(), 1);
  }],
  ['drain', 'An accepted reservation finishes during shutdown', async (call, db, lab) => {
    db.set('hold');
    const pending = call('/reserve', 'boarding').catch(error => ({ error: error.message }));
    await Promise.race([db.held, deadline('reservation handoff')]);
    await lab.terminate();
    db.set('normal');
    assert.deepEqual(await pending, { status: 200, body: { seat: 1 } });
    const [code] = await Promise.race([lab.exit, deadline('process exit')]);
    assert.equal(code, 0);
  }]
];

const selected = cases.filter(([id]) => ci || !choice || id === choice);
assert.ok(selected.length, 'Choose healthy, outage, restart, timeout, replay or drain');
const failures = [];
for (const [id, title, check] of selected) {
  try {
    await run('exercise', check);
    console.log('[PASS]', title);
  } catch (error) {
    if (!(error instanceof assert.AssertionError)) throw error;
    failures.push(id);
    console.log('[FAIL]', title);
    console.error(error.message);
  }
}
if (ci) assert.deepEqual(failures, ['outage', 'replay', 'drain']);
else summarize(selected.map(([key]) => key), failures, ['outage', 'replay', 'drain']);
