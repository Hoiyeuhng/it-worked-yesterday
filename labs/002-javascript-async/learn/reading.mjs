import { readFile } from 'node:fs/promises';

async function readShelf(name) {
  const text = await readFile(new URL('./shelves/' + name + '.json', import.meta.url), 'utf8');
  const books = JSON.parse(text);
  return books.filter(book => book.available).map(book => book.title);
}

async function list(shelves) {
  const pending = shelves.map(name => readShelf(name));
  console.error('Reading shelves', { count: pending.length });
  const groups = await Promise.all(pending);
  groups.forEach((titles, i) => console.log(shelves[i], titles.join(', ') || 'empty'));
}

try {
  const names = process.argv.slice(2);
  await list(names.length ? names : ['history', 'travel']);
} catch (error) {
  console.error('Catalog unavailable', error);
  process.exitCode = 1;
}
