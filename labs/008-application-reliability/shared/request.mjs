import { setTimeout as sleep } from 'node:timers/promises';

// The timeout covers both headers and the JSON body. Callers choose whether to retry.
export async function request(path, options = {}) {
  const response = await fetch(process.env.DEPENDENCY + path, {
    ...options, signal: AbortSignal.timeout(800)
  });
  return { status: response.status, body: await response.json() };
}

export async function pause(attempt) {
  const cap = Math.min(400, 40 * 2 ** attempt);
  await sleep(Math.floor(Math.random() * cap));
}

export function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

export function log(event, fields = {}) {
  console.log(JSON.stringify({ event, ...fields }));
}
