import { createServer } from 'node:http'
import pg from 'pg'

const pool = new pg.Pool({ connectionTimeoutMillis: 1500, query_timeout: 2500 })
pool.on('error', error => console.error('idle connection closed', error.code))

createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json')
  if (req.url === '/live') return res.end('{"alive":true}')
  try {
    if (req.url === '/ready') {
      await pool.query('SELECT 1')
      return res.end('{"ready":true}')
    }
    if (req.url !== '/visits') return res.writeHead(404).end('{}')
    if (req.method === 'POST') await pool.query('INSERT INTO visits DEFAULT VALUES')
    const result = await pool.query('SELECT count(*)::int AS count FROM visits')
    res.end(JSON.stringify({ shelf: process.env.SHELF, visits: result.rows[0].count }))
  } catch (error) {
    console.error('request failed', req.url, error.code ?? error.message)
    res.writeHead(503).end('{"error":"database unavailable"}')
  }
}).listen(8080, '0.0.0.0', () => console.log('listening on 8080'))
