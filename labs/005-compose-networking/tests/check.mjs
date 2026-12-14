import summarize from '../../../tools/report.cjs'
import { execFileSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

const [mode, selected] = process.argv.slice(2)
const cli = (...args) => execFileSync('docker', args, { encoding: 'utf8', timeout: 75000 }).trim()
const compose = (...args) => cli('compose', '-p', 'iwy005-seats', '-f', 'exercise/compose.yaml', ...args)
async function get(port, path, method = 'GET') {
  const r = await fetch(`http://127.0.0.1:${port}${path}`, { method, signal: AbortSignal.timeout(4000) })
  return { status: r.status, data: await r.json() }
}
async function wait(label, probe, seconds = 25) {
  const deadline = Date.now() + seconds * 1000
  let last
  do {
    try {
      if (await probe()) return
    } catch (error) { last = error }
    await delay(500)
  } while (Date.now() < deadline)
  throw new Error('Timed out waiting for ' + label, { cause: last })
}
if (mode === 'learn') {
  await wait('shelf readiness', async () => (await get(18515, '/ready')).status === 200)
  const before = await get(18515, '/visits')
  const added = await get(18515, '/visits', 'POST')
  const after = await get(18515, '/visits')
  if (added.status !== 200 || after.data.visits !== before.data.visits + 1 ||
      added.data.visits !== after.data.visits || after.data.shelf !== (process.env.IWY005_SHELF || 'History'))
    throw Error('The shelf should record and display a new visit')
  console.log('[PASS] Visit recorded and read back', after.data)
  process.exit(0)
}

if (selected && !['seats', 'summary', 'readiness'].includes(selected))
  throw Error('Use TEST=seats, summary or readiness')
const checks = [], failures = []
function check(name, title, pass, expectedFailure) {
  if (mode === 'ci') {
    if (!expectedFailure || pass) throw Error('Unexpected starting state for ' + title)
    console.log('[EXPECTED FAILURE]', title)
  } else {
    console.log(pass ? '[PASS]' : '[FAIL]', title)
    checks.push(name)
    if (!pass) failures.push(name)
  }
}
const api = 18505, report = 18506
for (const port of [api, report]) {
  await wait('HTTP service on ' + port, async () => (await get(port, '/live')).data.alive === true)
}
const rows = compose('exec', '-T', 'db', 'psql', '-U', 'visitor', '-d', 'venue', '-Atc', 'SELECT count(*) FROM seats')
if (rows !== '3') throw Error('Restore the local three-seat fixture before testing')
console.log('[PASS] Both HTTP processes are live and the fixture is available')

if (!selected || selected === 'seats') {
  const { status, data } = await get(api, '/seats')
  const seats = Array.isArray(data) && data.map(s => s.code + '=' + s.available).join(',')
  check('seats', 'The box office displays all three seat states', status === 200 && seats === 'A1=true,A2=false,B1=true',
    status === 503 && data.error === 'database unavailable')
}
if (!selected || selected === 'summary') {
  const { status, data } = await get(report, '/summary')
  check('summary', 'The report shows two available seats', status === 200 && data.available === 2,
    status === 503 && data.error === 'database unavailable')
}
if (!selected || selected === 'readiness') {
  const id = compose('ps', '-q', 'api')
  const health = () => JSON.parse(cli('inspect', '-f', '{{json .State.Health}}', id))
  const initialStatus = (await get(api, '/ready')).status
  console.log('Testing a short outage of the lab database. It will restart automatically.')
  let state, alive, ready
  try {
    compose('stop', 'db')
    const previous = health().Log.map(entry => entry.Start)
    await wait('three fresh API health checks', () => {
      state = health()
      return state.Log.filter(entry => !previous.includes(entry.Start)).length >= 3
    }, 45)
    alive = await get(api, '/live')
    ready = await get(api, '/ready')
  } finally {
    compose('up', '-d', '--wait', '--wait-timeout', '60', 'db')
  }
  if (initialStatus === 200) {
    await wait('API recovery', async () =>
      (await get(api, '/ready')).status === 200 && health().Status === 'healthy')
  }
  const outage = alive.status === 200 && alive.data.alive && ready.status === 503
  check('readiness', 'The API is ready before and after the outage and unhealthy during it',
    initialStatus === 200 && outage && state.Status === 'unhealthy',
    initialStatus === 503 && outage && state.Status === 'healthy')
}
if (mode !== 'ci') summarize(checks, failures, ['seats', 'summary', 'readiness'])
