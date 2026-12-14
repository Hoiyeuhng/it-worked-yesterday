import summarize from '../../../tools/report.cjs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';

function invoke(script, args) {
  const file = fileURLToPath(new URL('../' + script, import.meta.url));
  const child = spawnSync(process.execPath, [file, ...args], { timeout: 5000, encoding: 'utf8' });
  if (child.error) throw child.error;
  return child;
}
const id = process.argv[2];
const ci = id === '--baseline';
if (ci) {
  const reference = invoke('learn/reading.mjs', []);
  assert.equal(reference.status, 0, reference.stderr);
  assert.equal(reference.stdout.trim(), 'history Clay tablets\ntravel Rail journeys');
  const missing = invoke('learn/reading.mjs', ['absent']);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Catalog unavailable.*ENOENT/s);
}

const checks = [
  ['unknown', 'Missing subscription returns null', ['lookup', '999'], null],
  ['preview', 'Audience contains exactly two opted-in channels', ['preview'], ['library', 'park']],
  ['lookup', 'Known subscription has its public label', ['lookup', '41'], {channel: 'library', label: 'Community'}],
  ['lookup', 'A blank label remains blank', ['lookup', '43'], {channel: 'park', label: ''}],
  ['compose', 'Selected channels receive complete drafts in catalog order', ['compose', 'park,library'],
    [{channel: 'library', subject: 'Weekend hours'}, {channel: 'park', subject: 'Weekend hours'}]],
  ['empty', 'No matching channels produce no drafts', ['compose', 'pool'], []]
];
const selected = checks.filter(([key]) => !id || ci || key === id);
assert.ok(selected.length, 'Choose unknown, preview, lookup, compose or empty');
const failed = [];
for (const [key, title, args, expected] of selected) {
  const result = invoke('exercise/bulletin.mjs', args);
  let got;
  try { got = JSON.parse(result.stdout); } catch { got = undefined; }
  const ok = result.status === 0 && isDeepStrictEqual(got, expected);
  console.log(ok ? '[PASS]' : '[FAIL]', title);
  if (!ok) {
    failed.push(key);
    console.error('Observed:', result.stderr.trim() || result.stdout.trim() || '(no output)');
  }
}
if (ci) assert.deepEqual(failed, ['preview', 'lookup', 'lookup', 'compose']);
else summarize(selected.map(([key]) => key), failed, ['preview', 'lookup', 'compose']);
