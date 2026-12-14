import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { log, pause, request, send } from '../shared/request.mjs';

async function reserve(key) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await request('/seats', {
      method: 'POST',
      headers: { 'Idempotency-Key': randomUUID() }
    });
    log('reservation', { attempt, status: result.status });
    if (result.status !== 503 || attempt === 2) return result;
    await pause(attempt);
  }
}

const server = createServer(async (req, res) => {
  try {
    if (req.url === '/live') return send(res, 200, { alive: true });
    if (req.url === '/ready') {
      const result = await request('/health');
      const ready = Boolean(result.body);
      return send(res, ready ? 200 : 503, { ready });
    }
    if (req.method === 'POST' && req.url === '/reserve') {
      const key = req.headers['idempotency-key'];
      if (!key) return send(res, 400, { error: 'Idempotency-Key required' });
      const result = await reserve(key);
      return send(res, result.status, result.body);
    }
    send(res, 404, { error: 'Unknown route' });
  } catch (error) {
    log('ledger-error', { reason: error.cause?.code ?? error.name });
    send(res, error.name === 'TimeoutError' ? 504 : 503, { error: 'Ledger unavailable' });
  }
});

server.listen(Number(process.env.PORT), '127.0.0.1', () => log('listening', { port: server.address().port }));
process.on('SIGTERM', () => {
  log('draining');
  server.close();
  process.exit(0);
});
