import { readFile } from 'node:fs/promises';

async function load() {
  const file = new URL('./subscriptions.json', import.meta.url);
  return JSON.parse(await readFile(file, 'utf8'));
}

async function render(row) {
  const subject = await readFile(new URL('./subject.txt', import.meta.url), 'utf8');
  return { channel: row.channel, subject: subject.trim() };
}

async function run(action, id) {
  const rows = await load();
  if (action === 'preview') {
    return rows.filter(row => Boolean(row.subscribed)).map(row => row.channel);
  }
  if (action === 'lookup') {
    const match = rows.find(row => row.id === id);
    return match ? { channel: match.channel, label: match.label ?? 'Community' } : null;
  }
  if (action === 'compose') {
    const channels = new Set(id.split(','));
    const selected = rows.filter(row => channels.has(row.channel));
    return selected.map(render);
  }
  throw new Error('Choose preview, lookup <id>, or compose <channels>');
}

try {
  const result = await run(process.argv[2], process.argv[3]);
  console.log(JSON.stringify(result));
} catch (error) {
  console.error('Cannot prepare bulletin', error);
  process.exitCode = 1;
}
