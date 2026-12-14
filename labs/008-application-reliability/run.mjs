import { createInterface } from 'node:readline';
import { session } from './shared/session.mjs';

const program = process.argv[2];
if (!['learn', 'exercise'].includes(program)) throw new Error('Choose learn or exercise');
const lab = await session(program, Number(process.env.PORT ?? 4808));
const input = createInterface({ input: process.stdin });
const db = lab.dependency;
console.log(lab.url, '• enter normal, offline, interrupt, stall, hold, count, restart, drain or quit');
try {
  for await (const line of input) {
    const command = line.trim();
    if (command === 'quit') break;
    if (command === 'count') console.log('Seats stored:', db.count());
    else if (command === 'restart') {
      await db.stop();
      await db.restart();
      console.log('Dependency restarted');
    } else if (command === 'drain') {
      await lab.terminate();
      db.set('normal');
      break;
    } else if (['normal', 'offline', 'interrupt', 'stall', 'hold'].includes(command)) {
      db.set(command);
      console.log('Mode:', command);
    } else console.log('Unknown command');
  }
} finally {
  input.close();
  await lab.close();
}
