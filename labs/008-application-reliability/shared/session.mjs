import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { createDependency } from './dependency.mjs';

export async function session(program, port = 0) {
  const dependency = await createDependency();
  const path = fileURLToPath(new URL('../' + program + '/server.mjs', import.meta.url));
  const child = spawn(process.execPath, [path], {
    env: { PORT: String(port), DEPENDENCY: dependency.url },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const exit = once(child, 'exit');
  const logs = createInterface({ input: child.stdout });
  let started;
  let draining;
  const ready = new Promise(resolve => { started = resolve; });
  const drain = new Promise(resolve => { draining = resolve; });
  logs.on('line', line => {
    console.log(line);
    let entry;
    try { entry = JSON.parse(line); } catch { return; }
    if (entry.event === 'listening') started(entry.port);
    if (entry.event === 'draining') draining();
  });
  const closed = exit.then(() => undefined);
  async function close() {
    try {
      if (!child.killed && child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
      const timer = setTimeout(() => child.kill('SIGKILL'), 4000);
      try { await exit; } finally { clearTimeout(timer); }
    } finally {
      await dependency.stop();
    }
  }
  try {
    const bound = await Promise.race([ready, closed, deadline('startup')]);
    if (!bound) throw new Error('Server exited before listening');
    return {
      dependency, exit, close, url: 'http://127.0.0.1:' + bound,
      terminate() {
        child.kill('SIGTERM');
        return Promise.race([drain, closed, deadline('shutdown')]);
      }
    };
  } catch (error) {
    await close();
    throw error;
  }
}

export function deadline(stage) {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Timed out during ' + stage)), 5000).unref();
  });
}
