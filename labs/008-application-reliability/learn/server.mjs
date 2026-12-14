import { createServer } from 'node:http';
import { log, pause, request, send } from '../shared/request.mjs';

const server = createServer(async (req, res) => {
  if (req.url === '/live') return send(res, 200, { alive: true });
  if (req.url !== '/forecast') return send(res, 404, { error: 'Unknown route' });
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const result = await request('/weather');
      log('forecast', { attempt, status: result.status });
      if (result.status !== 503 || attempt === 2) return send(res, result.status, result.body);
      await pause(attempt);
    }
  } catch (error) {
    log('weather-error', { reason: error.cause?.code ?? error.name });
    send(res, error.name === 'TimeoutError' ? 504 : 503, { error: 'Forecast unavailable' });
  }
});
server.listen(Number(process.env.PORT), '127.0.0.1', () => log('listening', { port: server.address().port }));
process.on('SIGTERM', () => {
  log('draining');
  server.close(() => log('stopped'));
});
