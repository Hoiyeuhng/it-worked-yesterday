import { readFileSync } from 'node:fs';
import describe from './distance.cjs';

const trails = JSON.parse(readFileSync(new URL('./trails.json', import.meta.url), 'utf8'));
const name = process.argv[2] ?? 'lake';
const unit = process.env.TRAIL_UNIT ?? 'km';
console.error('Opening guide', { name, unit, cwd: process.cwd() });
if (!Object.hasOwn(trails, name)) throw new Error('Unknown trail: ' + name);
console.log(name, describe(trails[name], unit));
