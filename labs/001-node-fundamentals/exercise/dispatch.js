import { readFileSync } from 'node:fs';

const input = JSON.parse(readFileSync('./loads.json', 'utf8'));
const hub = process.env.DEPOT ?? 'north';
const load = input.find(row => row.hub === hub);

if (!load) throw new Error('Unknown hub: ' + hub);
if (process.argv[2] === '--label') {
  const { label } = await import('dispatch-format');
  console.log(label(load));
} else {
  console.log(JSON.stringify(load));
}
