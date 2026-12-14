const summarize = require('../../../tools/report.cjs');
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const app = path.join(root, 'exercise');
const guide = path.join(root, 'learn');

function run(script, { cwd, args = [], env = {} }) {
  const child = spawnSync(process.execPath, [script, ...args], {
    cwd, env: { PATH: process.env.PATH, ...env }, encoding: 'utf8', timeout: 5000
  });
  if (child.error) throw child.error;
  return child;
}

function matchesOutput(stdout, expected) {
  if (typeof expected === 'string') return stdout.trim() === expected;
  let report;
  try {
    report = JSON.parse(stdout);
  } catch {
    return false;
  }
  return report?.hub === expected.hub && report?.parcels === expected.parcels;
}

const dailyReport = { hub: 'north', parcels: 12 };
const tasks = [
  {
    id: 'daily',
    title: 'Default report shows 12 parcels at north',
    cwd: app,
    expected: dailyReport
  },
  {
    id: 'label',
    title: 'Production label prints for the default hub',
    cwd: app,
    args: ['--label'],
    expected: 'NORTH | 12 parcels'
  },
  {
    id: 'hub',
    title: 'South report shows 7 parcels',
    cwd: app,
    env: { HUB: 'south' },
    expected: { hub: 'south', parcels: 7 }
  },
  {
    id: 'scheduler',
    title: 'Scheduled run produces the same daily report',
    cwd: root,
    expected: dailyReport
  }
];

const requested = process.argv[2];
const baseline = requested === '--baseline';
if (baseline) {
  const demo = run(path.join(guide, 'trail.js'), {
    cwd: root, args: ['ridge'], env: { TRAIL_UNIT: 'mi' }
  });
  assert.equal(demo.status, 0, demo.stderr);
  assert.equal(demo.stdout.trim(), 'ridge 7.5 mi');
}
const selected = tasks.filter(task => !requested || baseline || requested === task.id);
assert.ok(selected.length, 'Choose daily, label, hub or scheduler');
const failures = [];
for (const task of selected) {
  const { id, title, expected } = task;
  const result = run(path.join(app, 'dispatch.js'), task);
  const pass = result.status === 0 && matchesOutput(result.stdout, expected);
  console.log(pass ? '[PASS]' : '[FAIL]', title);
  if (!pass) {
    failures.push(id);
    if (result.stderr.trim()) console.error(result.stderr.trim());
    if (result.status === 0 || result.stdout) {
      console.error('Observed stdout:', result.stdout.trim() || '(empty)');
    }
  }
}
if (baseline) assert.deepEqual(failures, ['label', 'hub', 'scheduler']);
else summarize(selected.map(task => task.id), failures, ['label', 'hub', 'scheduler']);
