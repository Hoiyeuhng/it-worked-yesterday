import { createServer } from 'node:http';
import { once } from 'node:events';
import { send } from './request.mjs';

// A single local dependency with a weather feed and a keyed seat ledger.
export async function createDependency() {
  let mode = 'normal';
  const seats = new Map();
  const waiting = new Set();
  let notify;
  const held = new Promise(resolve => { notify = resolve; });
  const server = createServer((req, res) => {
    if (mode === 'offline') return send(res, 503, { error: 'Database unavailable' });
    if (req.url === '/health') return send(res, 200, { ready: true });
    if (req.url !== '/weather' && req.url !== '/seats') return send(res, 404, {});
    if (mode === 'stall') return;
    function complete() {
      const interrupted = mode === 'interrupt';
      if (interrupted) mode = 'normal';
      let body = { sky: 'clear' };
      if (req.url === '/seats') {
        const key = req.headers['idempotency-key'];
        if (!key) return send(res, 400, { error: 'Key required' });
        if (!seats.has(key)) seats.set(key, { seat: seats.size + 1 });
        body = seats.get(key);
      }
      if (interrupted) return send(res, 503, { error: 'Acknowledgement unavailable' });
      send(res, 200, body);
    }
    if (mode !== 'hold') return complete();
    waiting.add(complete);
    res.on('close', () => waiting.delete(complete));
    notify();
  });
  async function start(port) {
    server.listen(port, '127.0.0.1');
    await once(server, 'listening');
  }
  async function stop() {
    if (!server.listening) return;
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
  await start(0);
  const port = server.address().port;
  return {
    url: 'http://127.0.0.1:' + port, held, stop,
    count: () => seats.size,
    set(value) {
      mode = value;
      if (mode === 'normal') {
        for (const release of waiting) release();
        waiting.clear();
      }
    },
    restart: () => start(port)
  };
}
