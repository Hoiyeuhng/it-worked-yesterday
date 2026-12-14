import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const port = Number(process.env.PORT ?? 8080)

createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json')
  if (req.url === '/health') return res.end(JSON.stringify({ status: 'ok' }))
  if (req.url === '/site') return res.end(JSON.stringify({ depot: process.env.DEPOT }))
  if (req.url === '/departures') {
    try {
      const data = await readFile('departures.json', 'utf8')
      return res.end(data)
    } catch (error) {
      console.error('schedule unavailable', error)
      return res.writeHead(500).end(JSON.stringify({ error: 'schedule unavailable' }))
    }
  }
  res.writeHead(404).end('{}')
}).listen(port, '0.0.0.0', () => console.log('dispatch listening on', port))
