import express, { type ErrorRequestHandler } from 'express';

interface Room {
  code: string;
  capacity: number;
  floor?: string;
}

const rooms: Room[] = [
  { code: 'elm', capacity: 4, floor: '2' },
  { code: 'oak', capacity: 8 }
];

async function available(minimum: number): Promise<Room[]> {
  return rooms.filter(room => room.capacity >= minimum);
}

export function createApp() {
  const app = express();
  app.use((req, res, next) => {
    res.on('finish', () => console.log(req.method, res.statusCode));
    next();
  });
  app.use(express.json());
  app.get('/rooms', async (req, res) => {
    const minimum = Number(req.query.min ?? 1);
    if (!Number.isInteger(minimum) || minimum < 1) {
      return res.status(400).json({ error: 'Use a positive integer' });
    }
    return res.json(await available(minimum));
  });
  app.post('/rooms/:code/check', (req, res) => {
    const room = rooms.find(r => r.code === req.params.code);
    if (!room) return res.status(404).json({ error: 'Unknown room' });
    const count: unknown = req.body?.count;
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1) {
      return res.status(400).json({ error: 'Invalid count' });
    }
    return res.json({ fits: count <= room.capacity, floor: room.floor ?? 'ask' });
  });
  const onError: ErrorRequestHandler = (error, req, res, next) => {
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    console.error('Request failed', { name: error.name });
    res.status(500).json({ error: 'Request failed' });
  };
  app.use(onError);
  return app;
}
