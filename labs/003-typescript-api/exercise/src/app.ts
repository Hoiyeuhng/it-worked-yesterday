import express, { type ErrorRequestHandler } from 'express';

interface Document {
  id: number;
  title: string;
  note?: string;
}

function readDocument(value: unknown): Omit<Document, 'id'> | undefined {
  if (!value || typeof value !== 'object' || !('title' in value)) return;
  const title = value.title;
  if (typeof title !== 'string' || !title.trim()) return;
  const note = 'note' in value ? value.note : undefined;
  if (note !== undefined && typeof note !== 'string') return;
  return { title: title.trim(), note };
}

export function createApp() {
  const documents: Document[] = [
    { id: 14, title: 'Garden map' },
    { id: 27, title: 'Reading list' }
  ];
  let nextId = 28;

  async function save(input: Omit<Document, 'id'>): Promise<Document> {
    const document = { id: nextId++, title: input.title };
    documents.push(document);
    return document;
  }

  const app = express();
  app.use((req, res, next) => {
    res.on('finish', () => console.log(req.method, res.statusCode));
    next();
  });
  app.use(express.json());

  app.get('/health', (req, res) => res.json({ status: 'up' }));
  app.get('/documents', (req, res) => {
    const query = req.query.q ?? '';
    if (typeof query !== 'string') return res.status(400).json({ error: 'Invalid query' });
    const matches = documents.filter(doc => doc.title.toLowerCase().includes(query.trim()));
    return res.json(matches);
  });
  app.get('/documents/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ error: 'Invalid ID' });
    }
    const document = documents.find(doc => doc.id === id);
    if (!document) return res.json({ error: 'Document not found' });
    return res.json(document);
  });
  app.post('/documents', async (req, res) => {
    const input = readDocument(req.body);
    if (!input) return res.status(400).json({ error: 'Invalid document' });
    const created = await save(input);
    return res.status(201).json(created);
  });

  const onError: ErrorRequestHandler = (error, req, res, next) => {
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    console.error('Request failed', { name: error.name });
    res.status(500).json({ error: 'Request failed' });
  };
  app.use(onError);
  return app;
}
