import { createServer } from 'node:http'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const note = readFileSync(process.argv[2], 'utf8').trim()
const file = '/state/count'
let count = existsSync(file) ? Number(readFileSync(file, 'utf8')) : 0

createServer((req, res) => {
  if (req.url !== '/') return res.writeHead(404).end()
  writeFileSync(file, String(++count))
  console.log('visit', count)
  res.writeHead(200, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ team: process.env.TEAM, note, count }))
}).listen(8080, '0.0.0.0', () => console.log('notice board listening on 8080'))
