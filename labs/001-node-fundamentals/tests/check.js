const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const app = path.join(root, 'exercise');
const guide = path.join(root, 'learn');
function run(script, dir, args, settings = {}) {
  const env = { PATH: process.env.PATH, ...settings };
  const child = spawnSync(process.execPath, [script, ...args], {
    cwd: dir, env, encoding: 'utf8', timeout: 5000
  });
  if (child.error) throw child.error;
  return child;
}

const tasks = [
  ['daily', 'Default report shows 12 parcels at north', app, [], {}, '{"hub":"north","parcels":12}'],
  ['label', 'Production label prints for the default hub', app, ['--label'], {}, 'NORTH | 12 parcels'],
  ['hub', 'South report shows 7 parcels', app, [], { HUB: 'south' }, '{"hub":"south","parcels":7}'],
  ['scheduler', 'Scheduled run produces the same daily report', root, [], {}, '{"hub":"north","parcels":12}']
];

const id = process.argv[2];
const baseline = id === '--baseline';
if (baseline) {
  const demo = run(path.join(guide, 'trail.js'), root, ['ridge'], { TRAIL_UNIT: 'mi' });
  assert.equal(demo.status, 0, demo.stderr);
  assert.equal(demo.stdout.trim(), 'ridge 7.5 mi');
}
const selected = tasks.filter(([key]) => !id || baseline || id === key);
assert.ok(selected.length, 'Choose daily, label, hub or scheduler');
const failures = [];
for (const [key, title, cwd, args, env, expected] of selected) {
  const result = run(path.join(app, 'dispatch.js'), cwd, args, env);
  let pass = result.status === 0;
  if (pass && key === 'label') pass = result.stdout.trim() === expected;
  else if (pass) {
    let report;
    try { report = JSON.parse(result.stdout); } catch { report = undefined; }
    const reference = JSON.parse(expected);
    pass = report?.hub === reference.hub && report?.parcels === reference.parcels;
  }
  console.log(pass ? '[PASS]' : '[FAIL]', title);
  if (!pass) {
    failures.push(key);
    if (result.stderr.trim()) console.error(result.stderr.trim());
    if (result.status === 0 || result.stdout) {
      console.error('Observed stdout:', result.stdout.trim() || '(empty)');
    }
  }
}
if (baseline) assert.deepEqual(failures, ['label', 'hub', 'scheduler']);
else process.exitCode = failures.length ? 1 : 0;
